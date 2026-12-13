// Enemy AI: utility scoring over every reachable tile and every legal
// action. It focuses the wounded, flanks for backstabs and cover denial,
// takes high ground and forest, protects its Cleric, and retreats to heal
// when low. The telegraphed intent icon is the same plan, shown honestly.
import { ABILITIES, abilityReady } from './abilities.js';
import { CLASSES } from './classes.js';
import { canTarget, isFlank, previewStrike } from './combat.js';
import { dist, terrainChar } from './grid.js';
import { reachableTiles, unitAt } from './pathfinding.js';

function tileScore(state, unit, x, y) {
  const ch = terrainChar(state.map, x, y);
  let score = 0;
  if (ch === 'F') score += 6;            // cover
  if (ch === 'U') score += 4;
  if (ch === 'H') score += 7;            // high ground
  if (ch === 'L') score -= 40;            // never end on embers
  if (ch === 'R') score -= 6;
  // Stay near allies, especially the Cleric it protects.
  const cleric = state.units.find((u) => u.hp > 0 && u.side === unit.side && u.cls === 'cleric' && u.id !== unit.id);
  if (cleric && unit.cls === 'warden') score -= dist({ x, y }, cleric) * 3;
  return score;
}

function expectedDamage(state, attacker, target, ability = null) {
  const p = previewStrike(state, attacker, target, ability);
  const avg = (p.dmgMin + p.dmgMax) / 2;
  let value = avg * (p.hit / 100) * (1 + (p.crit / 100) * 0.6);
  if (avg >= target.hp) value += 30;                       // secure the kill
  value += (1 - target.hp / target.maxHp) * 18;            // focus the wounded
  if (target.cls === 'cleric') value += 10;                // kill the healer
  if (isFlank(attacker, target)) value += 6;               // flank bonus
  if (p.counter) value -= 5;
  return value;
}

// Plan one enemy activation: where to move, then what to do there.
// The unit's position is temporarily moved while scoring attacks, then
// restored — the plan is pure until main.js executes it.
export function planActivation(state, unit) {
  const foes = state.units.filter((u) => u.hp > 0 && u.side !== unit.side && u.status.stealth === 0);
  const allies = state.units.filter((u) => u.hp > 0 && u.side === unit.side);
  const home = { x: unit.x, y: unit.y };
  const spots = [{ x: unit.x, y: unit.y }, ...reachableTiles(state, unit).values()];
  let best = { score: -Infinity, moveTo: home, action: { type: 'wait' } };

  const myCleric = allies.find((u) => u.cls === 'cleric' && u.id !== unit.id);
  // Retreat only makes sense with a healer to retreat to; otherwise a
  // wounded unit fights on rather than kiting forever.
  const lowHp = unit.hp / unit.maxHp < 0.35 && !!myCleric;

  for (const spot of spots) {
    unit.x = spot.x; unit.y = spot.y;
    let base = tileScore(state, unit, spot.x, spot.y);
    // Retreat to heal: when badly hurt, distance from foes and closeness
    // to our Cleric outweigh almost any attack.
    if (lowHp && unit.cls !== 'cleric') {
      const nearestFoe = Math.min(...foes.map((f) => dist(spot, f)), 99);
      base += nearestFoe * 7;
      if (myCleric) base -= dist(spot, myCleric) * 5;
    }
    const consider = (score, action) => {
      if (score > best.score) best = { score, moveTo: { x: spot.x, y: spot.y }, action };
    };
    consider(base - 4, { type: 'wait' });
    // Basic attack and damaging abilities.
    for (const foe of foes) {
      if (canTarget(state, unit, foe)) {
        consider(base + expectedDamage(state, unit, foe) * 4.5, { type: 'attack', targetId: foe.id });
      }
      for (const ability of ABILITIES[unit.cls]) {
        if (ability.kind !== 'damage' || !abilityReady(unit, ability)) continue;
        if (canTarget(state, unit, foe, ability)) {
          consider(base + expectedDamage(state, unit, foe, ability) * 4.5 + 6,
            { type: 'ability', abilityId: ability.id, targetId: foe.id });
        }
      }
    }
    // Support abilities: heal the most wounded ally in reach, shield,
    // taunt the nearest foe, vanish when hurt.
    for (const ability of ABILITIES[unit.cls]) {
      if (!abilityReady(unit, ability)) continue;
      if (ability.kind === 'heal' || ability.kind === 'shield') {
        for (const ally of allies) {
          const d = dist(spot, ally);
          if (d < ability.range[0] || d > ability.range[1]) continue;
          const need = ability.kind === 'heal' ? (ally.maxHp - ally.hp) : (ally.hp < ally.maxHp * 0.6 ? 8 : 0);
          if (need > 2) consider(base + need * 3.2, { type: 'ability', abilityId: ability.id, targetId: ally.id });
        }
      } else if (ability.kind === 'taunt') {
        for (const foe of foes) {
          const d = dist(spot, foe);
          if (d >= ability.range[0] && d <= ability.range[1] && foe.status.taunt === 0) {
            consider(base + 34, { type: 'ability', abilityId: ability.id, targetId: foe.id });
          }
        }
      } else if (ability.kind === 'self' && lowHp) {
        consider(base + 38, { type: 'ability', abilityId: ability.id, targetId: unit.id });
      }
    }
    // Advance toward the nearest foe when nothing is in reach yet.
    if (foes.length) {
      const nearest = Math.min(...foes.map((f) => dist(spot, f)));
      const range = CLASSES[unit.cls].range[1];
      if (nearest > range) consider(base + (20 - nearest) * 2.2, { type: 'wait' });
    }
  }
  unit.x = home.x; unit.y = home.y;
  return best;
}

// The intent icon over each enemy: what its current plan would do.
export function refreshIntents(state) {
  for (const unit of state.units) {
    if (unit.side !== 'enemy' || unit.hp <= 0) continue;
    if (unit.hp / unit.maxHp < 0.35 && unit.cls !== 'cleric') { unit.intent = 'retreat'; continue; }
    const plan = planActivation(state, unit);
    if (plan.action.type === 'attack') unit.intent = CLASSES[unit.cls].range[1] > 1 ? 'bow' : 'sword';
    else if (plan.action.type === 'ability') {
      const a = ABILITIES[unit.cls].find((x) => x.id === plan.action.abilityId);
      unit.intent = a && (a.kind === 'heal' || a.kind === 'shield') ? 'heal' : 'sword';
    } else unit.intent = 'move';
  }
}

export { unitAt };
