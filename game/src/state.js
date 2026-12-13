// Game state: campaign progress, battle construction, the initiative
// queue and objective checks. Rendering and input read this; combat and
// the AI mutate it through the helpers here.
import { CLASSES, unitName } from './classes.js';
import { MISSIONS } from './campaign.js';
import { DIFFICULTIES, RULES } from './config.js';
import { MAPS, terrainChar } from './grid.js';
import { makeRng } from './rng.js';

const SAVE_KEY = 'bannerfall-tactics-v1';

export function loadProgress() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (raw) return { unlocked: 1, stars: {}, levels: {}, difficulty: 1, permadeath: false, sound: true, ...JSON.parse(raw) };
  } catch { /* private mode: play unsaved */ }
  return { unlocked: 1, stars: {}, levels: {}, difficulty: 1, permadeath: false, sound: true };
}
export function saveProgress(progress) {
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(progress)); } catch { /* unsaved */ }
}

let nextId = 1;
function makeUnit(cls, side, x, y, index, level, diff) {
  const c = CLASSES[cls];
  const hpScale = side === 'enemy' ? diff.enemyHp : 1;
  const maxHp = Math.round((c.hp + (level - 1) * 3) * hpScale);
  return {
    id: nextId++, cls, side, x, y, level,
    name: unitName(side, index),
    hp: maxHp, maxHp, movePts: c.move,
    cd: {}, status: { burn: 0, slow: 0, shield: 0, stealth: 0, taunt: 0, frozen: 0 },
    moved: false, acted: false, dmgDealt: 0, kills: 0, intent: 'move', boss: false,
  };
}

// Deployment: player banner on the left columns, enemy on the right,
// spread over rows so every class starts with a lane.
function deploy(roster, side, progress, diff) {
  const cols = side === 'player' ? [1, 0, 2] : [10, 11, 9];
  const rows = [1, 3, 5, 7, 2, 6, 4, 0];
  return roster.map((cls, i) => {
    const level = side === 'player' ? (progress.levels[cls] || 1) : 1;
    return makeUnit(cls, side, cols[Math.floor(i / rows.length)] ?? cols[0], rows[i % rows.length], i, level, diff);
  });
}

export function createState() {
  const progress = loadProgress();
  return {
    screen: 'title', progress, missionIdx: 0, mode: 'campaign',
    map: MAPS[0], units: [], queue: [], turnIdx: 0, round: 1,
    selectedId: null, preview: null, aim: null, hover: null, cursor: { x: 1, y: 4 },
    log: [], fx: [], buttons: [], result: null, bannerTile: { x: 6, y: 4 },
    rng: makeRng(20261214), aiAt: 0, aiStep: 0, endAt: 0, startedAt: 0,
    objective: 'rout', objectiveRounds: 0, detailUnitId: null, shake: 0,
  };
}

export function startBattle(state, missionIdx, opts = {}) {
  const mission = MISSIONS[missionIdx];
  const diff = DIFFICULTIES[state.progress.difficulty];
  state.missionIdx = missionIdx;
  state.mode = opts.mode || 'campaign';
  state.map = MAPS[mission.map];
  state.objective = mission.objective;
  state.objectiveRounds = mission.rounds;
  state.rng = makeRng(opts.seed ?? (Date.now() % 2147483647));
  const players = deploy(mission.player, 'player', state.progress, diff);
  const enemies = deploy(mission.enemy, 'enemy', state.progress, diff);
  if (mission.objective === 'boss') {
    const boss = enemies[0];
    boss.boss = true; boss.name = 'Warlord Varg';
    boss.maxHp = Math.round(boss.maxHp * 1.9); boss.hp = boss.maxHp;
  }
  state.units = [...players, ...enemies];
  state.bannerTile = { x: 6, y: 4 };
  state.round = 1;
  state.log = [`${mission.name} — ${mission.text}`];
  state.preview = null; state.aim = null; state.result = null; state.fx = [];
  state.screen = 'battle';
  state.startedAt = performance.now();
  buildQueue(state);
  beginActivation(state);
  return state;
}

export function alive(state, side) {
  return state.units.filter((u) => u.hp > 0 && (!side || u.side === side));
}
export function unitById(state, id) {
  return state.units.find((u) => u.id === id) || null;
}
export function activeUnit(state) {
  return unitById(state, state.queue[state.turnIdx]);
}

// Initiative: speed order, player wins ties, rebuilt each round.
export function buildQueue(state) {
  state.queue = alive(state)
    .sort((a, b) => CLASSES[b.cls].speed - CLASSES[a.cls].speed || (a.side === 'player' ? -1 : 1))
    .map((u) => u.id);
  state.turnIdx = 0;
}

export function log(state, lines) {
  for (const line of [].concat(lines)) state.log.push(line);
  if (state.log.length > 40) state.log = state.log.slice(-40);
}

export function addFx(state, events) {
  const now = performance.now();
  for (const e of events) {
    if (e.unit) state.fx.push({ x: e.unit.x, y: e.unit.y, text: e.text, type: e.type, at: now });
  }
}

// Start-of-activation upkeep: cooldowns tick, burn bites, slow and
// stealth fade, a frozen unit loses the activation entirely.
export function beginActivation(state) {
  const unit = activeUnit(state);
  state.preview = null; state.aim = null; state.aiStep = 0;
  if (!unit) return;
  state.selectedId = unit.id;
  state.cursor = { x: unit.x, y: unit.y };
  unit.moved = false; unit.acted = false;
  unit.movePts = Math.max(1, CLASSES[unit.cls].move - (unit.status.slow > 0 ? 2 : 0));
  for (const id of Object.keys(unit.cd)) unit.cd[id] = Math.max(0, unit.cd[id] - 1);
  if (unit.status.burn > 0) {
    unit.hp = Math.max(0, unit.hp - RULES.lavaBurn);
    unit.status.burn -= 1;
    log(state, `${unit.name} burns for ${RULES.lavaBurn}.`);
    addFx(state, [{ type: 'damage', unit, text: `🔥−${RULES.lavaBurn}` }]);
  }
  if (unit.status.slow > 0) unit.status.slow -= 1;
  if (unit.status.stealth > 0) unit.status.stealth -= 1;
  if (unit.status.taunt > 0) unit.status.taunt -= 1;
  if (unit.hp <= 0) { log(state, `${unit.name} falls to the flames!`); return endActivation(state); }
  if (unit.status.frozen > 0) {
    unit.status.frozen = 0;
    log(state, `${unit.name} is frozen and loses the activation.`);
    addFx(state, [{ type: 'miss', unit, text: 'FROZEN' }]);
    return endActivation(state);
  }
  if (unit.side === 'enemy') state.aiAt = performance.now() + 650;
}

export function endActivation(state) {
  const unit = activeUnit(state);
  if (unit && unit.hp > 0 && terrainChar(state.map, unit.x, unit.y) === 'L') {
    unit.hp = Math.max(0, unit.hp - RULES.lavaBurn);
    log(state, `${unit.name} ends on embers and burns for ${RULES.lavaBurn}.`);
    addFx(state, [{ type: 'damage', unit, text: `🔥−${RULES.lavaBurn}` }]);
    if (unit.hp <= 0) log(state, `${unit.name} falls in the embers!`);
  }
  state.preview = null; state.aim = null;
  if (checkEnd(state)) return;
  // Advance to the next living unit in initiative order.
  for (let guard = 0; guard < 40; guard++) {
    state.turnIdx += 1;
    if (state.turnIdx >= state.queue.length) {
      state.round += 1;
      buildQueue(state);
      log(state, `— Round ${state.round} —`);
      if (checkEnd(state)) return;
    }
    const next = activeUnit(state);
    if (next && next.hp > 0) break;
  }
  beginActivation(state);
}

// Objective and defeat checks. Returns true when the battle is over.
export function checkEnd(state) {
  if (state.screen !== 'battle' || state.result) return !!state.result;
  const players = alive(state, 'player'), enemies = alive(state, 'enemy');
  let victory = null, reason = '';
  if (players.length === 0) { victory = false; reason = 'Your banner has fallen.'; }
  else if (state.objective === 'rout' && enemies.length === 0) { victory = true; reason = 'Every foe is routed.'; }
  else if (state.objective === 'boss' && !enemies.some((u) => u.boss)) { victory = true; reason = 'Warlord Varg is broken.'; }
  else if (state.objective === 'defend' && state.round > state.objectiveRounds) { victory = true; reason = `You held for ${state.objectiveRounds} rounds.`; }
  else if (state.objective === 'seize' && players.some((u) => u.x === state.bannerTile.x && u.y === state.bannerTile.y)) {
    victory = true; reason = 'The standard is seized!';
  } else if (state.objective === 'escort') {
    const cleric = players.find((u) => u.cls === 'cleric');
    if (!cleric) { victory = false; reason = 'The Cleric did not make the crossing.'; }
    else if (cleric.x >= 10) { victory = true; reason = 'The Cleric reaches the far bank.'; }
    else if (enemies.length === 0) { victory = true; reason = 'The causeway is clear.'; }
  }
  if (victory === null) return false;
  const casualties = state.units.filter((u) => u.side === 'player' && u.hp <= 0).length;
  const stars = victory ? (casualties === 0 && state.round <= 6 ? 3 : casualties <= 1 ? 2 : 1) : 0;
  const mvp = [...state.units].filter((u) => u.side === 'player')
    .sort((a, b) => b.dmgDealt - a.dmgDealt)[0] || null;
  state.result = { victory, reason, stars, casualties, rounds: state.round, mvpId: mvp?.id };
  state.screen = 'victory';
  if (victory && state.mode === 'campaign') {
    const p = state.progress;
    p.stars[state.missionIdx] = Math.max(p.stars[state.missionIdx] || 0, stars);
    p.unlocked = Math.max(p.unlocked, Math.min(MISSIONS.length, state.missionIdx + 2));
    // Survivors level up between missions (permadeath: the fallen stay down).
    for (const u of state.units.filter((x) => x.side === 'player')) {
      if (u.hp > 0) p.levels[u.cls] = Math.min(5, (p.levels[u.cls] || 1) + 1);
      else if (p.permadeath) p.levels[u.cls] = 1;
    }
    saveProgress(p);
  }
  return true;
}
