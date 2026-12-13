// Deterministic screenshot states (?shot=cover|map|unit|victory&seed=N).
// Each stages a real battle through the real rules — overlays, preview,
// intents and statuses are the game's own, arranged mid-fight.
import { refreshIntents } from './ai.js';
import { log, startBattle } from './state.js';

function stageBattle(state, seed) {
  startBattle(state, 4, { seed }); // Seize the Standard, Bannerfall Field
  const byClass = (side, cls) => state.units.find((u) => u.side === side && u.cls === cls);
  const place = (unit, x, y, hp) => { if (unit) { unit.x = x; unit.y = y; if (hp) unit.hp = hp; } };
  // Mid-battle cluster around the standard, both banners bloodied.
  place(byClass('player', 'lancer'), 4, 5, 26);
  place(byClass('player', 'rogue'), 5, 2, 19);
  place(byClass('player', 'archer'), 3, 3, 21);
  place(byClass('player', 'cleric'), 2, 5, 24);
  place(byClass('player', 'blade'), 5, 4, 27);
  place(byClass('player', 'frost'), 3, 6, 18);
  place(byClass('enemy', 'warden'), 7, 4, 34);
  place(byClass('enemy', 'blade'), 6, 3, 22);
  place(byClass('enemy', 'archer'), 8, 2, 17);
  place(byClass('enemy', 'pyre'), 7, 6, 15);
  place(byClass('enemy', 'cleric'), 9, 5, 20);
  place(byClass('enemy', 'rogue'), 6, 6, 13);
  const lancer = byClass('player', 'lancer');
  if (lancer) lancer.status.shield = 10;
  const enemyBlade = byClass('enemy', 'blade');
  if (enemyBlade) enemyBlade.status.slow = 1;
  const enemyRogue = byClass('enemy', 'rogue');
  if (enemyRogue) enemyRogue.status.burn = 1;
  const warden = byClass('enemy', 'warden');
  if (warden) warden.status.taunt = 1;
  state.round = 3;
  // The Archer acts now, unmoved, previewing a shot at the enemy Blade:
  // blue move overlay, red range overlay and the preview panel all live.
  const archer = byClass('player', 'archer');
  state.queue = [archer.id, ...state.queue.filter((id) => id !== archer.id)];
  state.turnIdx = 0;
  archer.moved = false; archer.acted = false; archer.movePts = 5;
  state.selectedId = archer.id;
  state.cursor = { x: archer.x, y: archer.y };
  state.preview = { targetId: enemyBlade.id, abilityId: null };
  state.log = [
    'Seize the Standard — round 3.',
    'Fenna’s Frostbolt slows the enemy Blade.',
    'Garrick shields the Lancer — charge primed.',
    'Enemy Rogue is burning. Archer to act.',
  ];
  refreshIntents(state);
  return archer;
}

export function stageShot(state, name, seed) {
  if (name === 'cover') {
    stageBattle(state, seed);
  } else if (name === 'map') {
    state.screen = 'map';
    state.progress.unlocked = 7;
    state.progress.stars = { 0: 3, 1: 3, 2: 2, 3: 3, 4: 2, 5: 1 };
    state.progress.levels = { blade: 3, lancer: 3, archer: 4, pyre: 2, frost: 3, cleric: 3, rogue: 2, warden: 3 };
  } else if (name === 'unit') {
    const archer = stageBattle(state, seed);
    state.preview = null;
    state.detailUnitId = archer.id;
  } else if (name === 'victory') {
    const archer = stageBattle(state, seed);
    state.preview = null;
    for (const u of state.units) {
      if (u.side === 'player') { u.dmgDealt = 12 + ((u.id * 7) % 26); u.kills = u.id % 3; }
    }
    archer.dmgDealt = 41; archer.kills = 3;
    state.result = { victory: true, reason: 'The standard is seized!', stars: 3, casualties: 0, rounds: 5, mvpId: archer.id };
    state.screen = 'victory';
    log(state, 'Victory.');
  }
}
