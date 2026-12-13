// Damage preview and resolution — the heart of the game. The preview the
// player confirms is computed by the same function the resolver rolls
// against, and every modifier is named so a miss always explains itself:
// "Missed — forest cover turned the arrow."
import { CLASSES } from './classes.js';
import { RULES } from './config.js';
import { dist, hasLineOfSight, terrainAt, terrainChar } from './grid.js';

export function effectiveRange(state, unit, ability = null) {
  const base = ability ? ability.range : CLASSES[unit.cls].range;
  const hillBonus = terrainChar(state.map, unit.x, unit.y) === 'H' && base[1] > 1 ? 1 : 0;
  return [base[0], base[1] + hillBonus];
}

export function canTarget(state, attacker, target, ability = null) {
  if (!target || target.hp <= 0) return false;
  const range = effectiveRange(state, attacker, ability);
  const d = dist(attacker, target);
  if (d < range[0] || d > range[1]) return false;
  if (target.status.stealth > 0 && attacker.side !== target.side) return false;
  const arcs = attacker.cls === 'archer';
  return hasLineOfSight(state.map, attacker, target, arcs);
}

// Is the attacker behind the target relative to the target's own banner?
// Player units face right, enemy units face left; striking from the rear
// half is a flank, and for a Rogue it is a backstab.
export function isFlank(attacker, target) {
  return target.side === 'enemy' ? attacker.x > target.x : attacker.x < target.x;
}

export function previewStrike(state, attacker, target, ability = null) {
  const cls = CLASSES[attacker.cls];
  const notes = [];
  let hit = RULES.baseHit + (ability?.hitBonus || 0);
  const cover = terrainAt(state.map, target.x, target.y).cover;
  if (cover > 0) {
    hit -= cover;
    notes.push(`${terrainAt(state.map, target.x, target.y).name} cover −${cover} to hit`);
  }
  let dmgBonus = 0;
  if (terrainChar(state.map, attacker.x, attacker.y) === 'H') {
    hit += RULES.highGroundHit; dmgBonus += RULES.highGroundDmg;
    notes.push(`High ground +${RULES.highGroundHit} hit, +${RULES.highGroundDmg} dmg`);
  }
  const flank = isFlank(attacker, target);
  if (flank) {
    hit += RULES.flankHit; dmgBonus += RULES.flankDmg;
    notes.push(`Flank +${RULES.flankHit} hit, +${RULES.flankDmg} dmg`);
  }
  let crit = RULES.baseCrit;
  if (attacker.cls === 'rogue' && flank) {
    crit += RULES.backstabCrit;
    notes.push('Backstab: crit surges');
  }
  if (target.status.taunt > 0 && attacker.cls === 'rogue') {
    crit += 25; dmgBonus += RULES.tauntBonus;
    notes.push(`Taunted foe, eyes on the Warden: +${RULES.tauntBonus} dmg`);
  }
  if (attacker.cls === 'pyre' && target.status.slow > 0) {
    dmgBonus += RULES.shatterBonus;
    notes.push(`SHATTER — frost cracks under fire: +${RULES.shatterBonus} dmg`);
  }
  if (ability?.id === 'charge' && attacker.status.shield > 0) {
    dmgBonus += RULES.chargeBonus;
    notes.push(`Shielded charge: +${RULES.chargeBonus} dmg`);
  }
  const mult = ability?.mult || 1;
  const armor = ability?.pierce ? 0 : CLASSES[target.cls].armor;
  if (armor > 0) notes.push(`Armour −${armor} dmg`);
  const dmgMin = Math.max(1, Math.round(cls.dmg[0] * mult) + dmgBonus - armor);
  const dmgMax = Math.max(dmgMin, Math.round(cls.dmg[1] * mult) + dmgBonus - armor);
  const counter = target.hp > 0 && !ability && canTarget(state, target, attacker);
  if (counter) notes.push(`⚠ ${target.name} can counterattack`);
  if (ability?.splash) notes.push('Splash hits neighbours for half');
  if (ability?.burn) notes.push('Leaves the target burning (3/turn)');
  if (ability?.slow) notes.push('Slows the target (−2 move)');
  if (ability?.freeze) notes.push('Freezes: target skips next activation');
  return {
    hit: Math.max(5, Math.min(100, hit)), crit: Math.min(95, crit),
    dmgMin, dmgMax, counter, notes, flank,
    lethal: dmgMin >= target.hp + (target.status.shield || 0),
  };
}

function applyDamage(state, source, target, amount, events) {
  let left = amount;
  if (target.status.shield > 0) {
    const absorbed = Math.min(target.status.shield, left);
    target.status.shield -= absorbed; left -= absorbed;
    if (absorbed > 0) events.push({ type: 'shield', unit: target, text: `shield −${absorbed}` });
  }
  target.hp = Math.max(0, target.hp - left);
  if (source) { source.dmgDealt += amount; }
  events.push({ type: 'damage', unit: target, amount, text: `−${amount}` });
  if (target.hp <= 0) {
    if (source) source.kills += 1;
    events.push({ type: 'death', unit: target, text: `${target.name} falls!` });
  }
  return left;
}

// Resolve one confirmed strike (basic attack or damaging ability).
// Returns log lines + fx events; mutates units, cooldowns and stats.
export function resolveStrike(state, attacker, target, ability = null) {
  const rng = state.rng;
  const p = previewStrike(state, attacker, target, ability);
  const lines = [], events = [];
  const label = ability ? ability.name : CLASSES[attacker.cls].name + ' strike';
  if (!rng.chance(p.hit)) {
    const why = terrainAt(state.map, target.x, target.y).cover > 0
      ? `${terrainAt(state.map, target.x, target.y).name.toLowerCase()} cover turned it`
      : 'the blow went wide';
    lines.push(`${attacker.name}’s ${label} missed ${target.name} — ${why}.`);
    events.push({ type: 'miss', unit: target, text: 'MISS' });
  } else {
    const crit = rng.chance(p.crit);
    let dmg = rng.int(p.dmgMin, p.dmgMax);
    if (crit) dmg = Math.round(dmg * RULES.critMult);
    lines.push(`${attacker.name}’s ${label} hits ${target.name} for ${dmg}${crit ? ' — CRITICAL!' : ''}.`);
    applyDamage(state, attacker, target, dmg, events);
    if (ability?.splash) {
      for (const other of state.units) {
        if (other.hp > 0 && other.side !== attacker.side && other.id !== target.id && dist(other, target) === 1) {
          lines.push(`Splash catches ${other.name} for ${Math.ceil(dmg / 2)}.`);
          applyDamage(state, attacker, other, Math.ceil(dmg / 2), events);
        }
      }
    }
    if (target.hp > 0) {
      if (ability?.burn) { target.status.burn = 2; lines.push(`${target.name} is burning.`); }
      if (ability?.slow) { target.status.slow = 2; lines.push(`${target.name} is slowed.`); }
      if (ability?.freeze) { target.status.frozen = 1; lines.push(`${target.name} is frozen solid.`); }
    }
  }
  if (ability) attacker.cd[ability.id] = ability.cd;
  attacker.acted = true;
  // Counterattack: only against a basic strike, at reduced strength.
  if (p.counter && target.hp > 0 && attacker.hp > 0) {
    const cp = previewStrike(state, target, attacker);
    if (rng.chance(cp.hit)) {
      const dmg = Math.max(1, Math.round(rng.int(cp.dmgMin, cp.dmgMax) * RULES.counterMult));
      lines.push(`${target.name} counters for ${dmg}.`);
      applyDamage(state, target, attacker, dmg, events);
    } else {
      lines.push(`${target.name}’s counterattack misses.`);
      events.push({ type: 'miss', unit: attacker, text: 'MISS' });
    }
  }
  return { lines, events };
}

// Non-damaging abilities: heal, shield, taunt, self-buffs.
export function resolveSupport(state, unit, ability, target) {
  const lines = [], events = [];
  const who = target || unit;
  if (ability.kind === 'heal') {
    const healed = Math.min(ability.heal, who.maxHp - who.hp);
    who.hp += healed;
    lines.push(`${unit.name} mends ${who.name} for ${healed}.`);
    events.push({ type: 'heal', unit: who, text: `+${healed}` });
  } else if (ability.kind === 'shield') {
    who.status.shield = Math.max(who.status.shield, ability.shield);
    lines.push(`${unit.name} shields ${who.name} (${ability.shield}).`);
    events.push({ type: 'shield', unit: who, text: `⛨${ability.shield}` });
  } else if (ability.kind === 'taunt') {
    who.status.taunt = 2;
    lines.push(`${unit.name} challenges ${who.name} — eyes on the Warden!`);
    events.push({ type: 'taunt', unit: who, text: 'TAUNTED' });
  } else if (ability.kind === 'self') {
    if (ability.heal) {
      const healed = Math.min(ability.heal, unit.maxHp - unit.hp);
      unit.hp += healed; unit.status.slow = 0;
      lines.push(`${unit.name} rallies, recovering ${healed}.`);
      events.push({ type: 'heal', unit, text: `+${healed}` });
    }
    if (ability.stealth) {
      unit.status.stealth = 2;
      lines.push(`${unit.name} vanishes into the banner-shadow.`);
      events.push({ type: 'stealth', unit, text: 'STEALTH' });
    }
    if (ability.shield) {
      unit.status.shield = Math.max(unit.status.shield, ability.shield);
      lines.push(`${unit.name} raises the bulwark (${ability.shield}).`);
      events.push({ type: 'shield', unit, text: `⛨${ability.shield}` });
    }
  }
  unit.cd[ability.id] = ability.cd;
  unit.acted = true;
  return { lines, events };
}
