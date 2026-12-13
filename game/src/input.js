// Input: mouse and keyboard over the button registry and the grid.
// Click blue to move, red to open the damage preview, Confirm to strike.
// Clicking any other unit opens its detail card.
import { ABILITIES, abilityReady } from './abilities.js';
import { refreshIntents } from './ai.js';
import { sfx, setSound } from './audio.js';
import { BOARD } from './config.js';
import { canTarget, resolveStrike, resolveSupport } from './combat.js';
import { dist } from './grid.js';
import { reachableTiles, unitAt } from './pathfinding.js';
import { dailySeed } from './rng.js';
import { activeUnit, addFx, checkEnd, endActivation, log, saveProgress, startBattle, unitById } from './state.js';

export function tileFromPoint(x, y) {
  const tx = Math.floor((x - BOARD.x) / BOARD.tile);
  const ty = Math.floor((y - BOARD.y) / BOARD.tile);
  return tx >= 0 && ty >= 0 && tx < BOARD.cols && ty < BOARD.rows ? { x: tx, y: ty } : null;
}

function afterAction(state, result) {
  if (result) {
    log(state, result.lines);
    addFx(state, result.events);
    if (result.events.some((e) => e.type === 'death')) sfx.death();
    else if (result.events.some((e) => e.type === 'heal')) sfx.heal();
    else if (result.events.some((e) => e.type === 'miss')) sfx.miss();
    else if (result.lines.some((l) => l.includes('CRITICAL'))) sfx.crit();
    else sfx.strike();
  }
  state.preview = null; state.aim = null;
  if (checkEnd(state)) {
    if (state.result?.victory) sfx.victory(); else sfx.defeat();
    return;
  }
  refreshIntents(state);
  const active = activeUnit(state);
  if (active && active.side === 'player' && active.moved && active.acted) {
    state.endAt = performance.now() + 750;
  }
}

export function confirmPreview(state) {
  const active = activeUnit(state);
  if (!state.preview || !active) return;
  const target = unitById(state, state.preview.targetId);
  const ability = state.preview.abilityId
    ? ABILITIES[active.cls].find((a) => a.id === state.preview.abilityId) : null;
  if (!target) { state.preview = null; return; }
  const result = ability && ability.kind !== 'damage'
    ? resolveSupport(state, active, ability, target)
    : resolveStrike(state, active, target, ability);
  afterAction(state, result);
}

function handleTile(state, tile) {
  if (state.screen !== 'battle' || state.result || state.detailUnitId || state.detailClass) return;
  const active = activeUnit(state);
  if (!active || active.side !== 'player' || state.preview) return;
  const clicked = unitAt(state.units, tile.x, tile.y);

  if (state.aim && !active.acted) {
    const ability = ABILITIES[active.cls].find((a) => a.id === state.aim);
    if (ability && clicked) {
      const support = ability.kind === 'heal' || ability.kind === 'shield';
      const legal = support
        ? clicked.side === 'player' && dist(active, clicked) <= ability.range[1]
        : ability.kind === 'taunt'
          ? clicked.side === 'enemy' && dist(active, clicked) >= ability.range[0] && dist(active, clicked) <= ability.range[1]
          : clicked.side === 'enemy' && canTarget(state, active, clicked, ability);
      if (legal) {
        state.preview = { targetId: clicked.id, abilityId: ability.id };
        sfx.select();
        return;
      }
    }
    state.aim = null;
    return;
  }

  // Strike a foe in range → damage preview first, never instant.
  if (clicked && clicked.side === 'enemy' && !active.acted && canTarget(state, active, clicked)) {
    state.preview = { targetId: clicked.id, abilityId: null };
    sfx.select();
    return;
  }
  // Move on a blue tile.
  if (!active.moved && !clicked) {
    const reachable = reachableTiles(state, active);
    if (reachable.has(`${tile.x},${tile.y}`)) {
      active.x = tile.x; active.y = tile.y; active.moved = true;
      log(state, `${active.name} moves to ${String.fromCharCode(65 + tile.x)}${tile.y + 1}.`);
      sfx.move();
      if (checkEnd(state)) { if (state.result?.victory) sfx.victory(); return; }
      refreshIntents(state);
      if (active.acted) state.endAt = performance.now() + 500;
      return;
    }
  }
  // Anything else with a unit on it: inspect the unit.
  if (clicked && clicked.id !== active.id) {
    state.detailUnitId = clicked.id;
    sfx.select();
  }
}

export function handleClick(state, x, y) {
  const btn = [...state.buttons].reverse()
    .find((b) => !b.disabled && x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h);
  if (btn) { handleButton(state, btn.id); return; }
  const tile = tileFromPoint(x, y);
  if (tile) handleTile(state, tile);
}

export function handleButton(state, id) {
  const [verb, arg] = id.split(/:(.*)/s).filter(Boolean).length ? [id.split(':')[0], id.slice(id.indexOf(':') + 1)] : [id, ''];
  switch (verb) {
    case 'to-map': state.screen = 'map'; state.detailClass = null; state.detailUnitId = null; sfx.select(); break;
    case 'to-title': state.screen = 'title'; sfx.select(); break;
    case 'mission': startBattle(state, Number(arg)); refreshIntents(state); sfx.select(); break;
    case 'skirmish': startBattle(state, state.rng.int(0, 8), { mode: 'skirmish' }); refreshIntents(state); break;
    case 'daily': startBattle(state, dailySeed() % 9, { mode: 'daily', seed: dailySeed() }); refreshIntents(state); break;
    case 'next-mission': startBattle(state, Math.min(8, state.missionIdx + 1)); refreshIntents(state); break;
    case 'retry': startBattle(state, state.missionIdx, { mode: state.mode }); refreshIntents(state); break;
    case 'difficulty':
      state.progress.difficulty = (state.progress.difficulty + 1) % 3;
      saveProgress(state.progress); sfx.select(); break;
    case 'permadeath':
      state.progress.permadeath = !state.progress.permadeath;
      saveProgress(state.progress); sfx.select(); break;
    case 'sound':
      state.progress.sound = !state.progress.sound;
      setSound(state.progress.sound); saveProgress(state.progress); sfx.select(); break;
    case 'detail-class': state.detailClass = arg; sfx.select(); break;
    case 'close-detail': state.detailClass = null; state.detailUnitId = null; sfx.select(); break;
    case 'ability': {
      const active = activeUnit(state);
      if (!active || active.side !== 'player' || active.acted) break;
      const ability = ABILITIES[active.cls].find((a) => a.id === arg);
      if (!ability || !abilityReady(active, ability)) break;
      if (ability.kind === 'self') {
        state.preview = { targetId: active.id, abilityId: ability.id };
      } else {
        state.aim = state.aim === ability.id ? null : ability.id;
      }
      sfx.select();
      break;
    }
    case 'confirm': confirmPreview(state); break;
    case 'cancel-preview': state.preview = null; state.aim = null; sfx.select(); break;
    case 'end-turn': {
      const active = activeUnit(state);
      if (active && active.side === 'player' && !state.preview) {
        log(state, `${active.name} ends the activation.`);
        endActivation(state);
        refreshIntents(state);
      }
      break;
    }
    default: break;
  }
}

export function handleKey(state, keyName) {
  if (keyName === 'Escape') {
    if (state.detailUnitId || state.detailClass) { state.detailUnitId = null; state.detailClass = null; }
    else if (state.preview || state.aim) { state.preview = null; state.aim = null; }
    return;
  }
  if (state.screen !== 'battle') return;
  const active = activeUnit(state);
  if (keyName === 'Enter') {
    if (state.preview) confirmPreview(state);
    else handleTile(state, state.cursor);
    return;
  }
  if (!active || active.side !== 'player') return;
  if (keyName === 'e' || keyName === 'E') handleButton(state, 'end-turn');
  else if (keyName === 'm' || keyName === 'M') handleButton(state, 'to-map');
  else if (keyName === '1' || keyName === '2') {
    const ability = ABILITIES[active.cls][Number(keyName) - 1];
    if (ability) handleButton(state, `ability:${ability.id}`);
  } else if (keyName.startsWith('Arrow')) {
    const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[keyName];
    state.cursor = {
      x: Math.max(0, Math.min(BOARD.cols - 1, state.cursor.x + d[0])),
      y: Math.max(0, Math.min(BOARD.rows - 1, state.cursor.y + d[1])),
    };
    state.hover = null;
  }
}
