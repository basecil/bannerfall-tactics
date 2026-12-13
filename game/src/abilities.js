// Two cooldown abilities per class. `kind` drives targeting and the
// preview panel; effects resolve in combat.js so numbers stay honest.
export const ABILITIES = {
  blade: [
    { id: 'cleave', name: 'Cleave', cd: 3, range: [1, 1], kind: 'damage', mult: 1.3, splash: true,
      desc: 'Heavy swing; splashes foes beside the target.' },
    { id: 'rally', name: 'Rally', cd: 4, range: [0, 0], kind: 'self', heal: 8,
      desc: 'Catch your breath: heal 8 and shake off slow.' },
  ],
  lancer: [
    { id: 'charge', name: 'Banner Charge', cd: 3, range: [1, 2], kind: 'damage', mult: 1.25,
      desc: 'Charge strike. +4 damage while Cleric-shielded.' },
    { id: 'skewer', name: 'Skewer', cd: 2, range: [2, 2], kind: 'damage', mult: 1.1, pierce: true,
      desc: 'Reach-2 thrust that ignores armour.' },
  ],
  archer: [
    { id: 'aimed', name: 'Aimed Shot', cd: 2, range: [2, 5], kind: 'damage', mult: 1.2, hitBonus: 20,
      desc: 'Range 5, +20 to hit. Cover still counts.' },
    { id: 'volley', name: 'Volley', cd: 4, range: [2, 4], kind: 'damage', mult: 0.8, splash: true,
      desc: 'Arrows rain on the target and neighbours.' },
  ],
  pyre: [
    { id: 'fireball', name: 'Fireball', cd: 3, range: [1, 3], kind: 'damage', mult: 1.2, splash: true, burn: true,
      desc: 'Splash fire that leaves foes burning.' },
    { id: 'immolate', name: 'Immolate', cd: 2, range: [1, 3], kind: 'damage', mult: 1.0, burn: true,
      desc: 'Set one foe burning for 3 a turn.' },
  ],
  frost: [
    { id: 'frostbolt', name: 'Frostbolt', cd: 2, range: [1, 3], kind: 'damage', mult: 0.9, slow: true,
      desc: 'Slows the target; primes a Pyre shatter.' },
    { id: 'deepfreeze', name: 'Deep Freeze', cd: 4, range: [1, 3], kind: 'damage', mult: 0.6, freeze: true,
      desc: 'The target skips its next activation.' },
  ],
  cleric: [
    { id: 'mend', name: 'Mend', cd: 2, range: [0, 3], kind: 'heal', heal: 14,
      desc: 'Restore 14 HP to an ally.' },
    { id: 'aegis', name: 'Aegis', cd: 3, range: [0, 3], kind: 'shield', shield: 10,
      desc: 'Shield an ally for 10; enables Lancer charge.' },
  ],
  rogue: [
    { id: 'backstab', name: 'Backstab', cd: 2, range: [1, 1], kind: 'damage', mult: 1.35,
      desc: 'From behind, crit is near-certain.' },
    { id: 'vanish', name: 'Vanish', cd: 4, range: [0, 0], kind: 'self', stealth: true,
      desc: 'Stealth: foes cannot target you for a round.' },
  ],
  warden: [
    { id: 'taunt', name: 'Challenge', cd: 3, range: [1, 2], kind: 'taunt',
      desc: 'Taunt a foe: it must come for you, feeding backstabs.' },
    { id: 'bulwark', name: 'Bulwark', cd: 4, range: [0, 0], kind: 'self', shield: 12,
      desc: 'Shield yourself for 12 and hold the line.' },
  ],
};

export function abilityById(cls, id) {
  return (ABILITIES[cls] || []).find((a) => a.id === id) || null;
}
export function abilityReady(unit, ability) {
  return (unit.cd[ability.id] || 0) <= 0;
}
