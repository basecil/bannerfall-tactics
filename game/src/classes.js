// The 8 unit classes: stats, silhouettes and the combo each one enables.
// `glyph` is drawn on the unit token; `shape` picks its silhouette so the
// classes stay distinct at contact-sheet size, not just by colour.
export const CLASSES = {
  blade:  { name: 'Blade',       glyph: '⚔', shape: 'sword',  color: '#4da3ff', hp: 34, move: 5, speed: 7,  dmg: [8, 12], range: [1, 1], armor: 2,
            role: 'Melee duellist', combo: 'Finishes what Frost slows.' },
  lancer: { name: 'Lancer',      glyph: '♞', shape: 'lance',  color: '#ffb84d', hp: 32, move: 6, speed: 8,  dmg: [7, 11], range: [1, 2], armor: 1,
            role: 'Reach 2, charges', combo: 'Shielded by a Cleric, charges +4.' },
  archer: { name: 'Archer',      glyph: '➶', shape: 'bow',    color: '#7ddb6a', hp: 24, move: 5, speed: 9,  dmg: [7, 11], range: [2, 4], armor: 0,
            role: 'Range 2–4, arcs over cover', combo: 'High ground stretches range +1.' },
  pyre:   { name: 'Pyre Mage',   glyph: '♨', shape: 'flame',  color: '#ff7a4d', hp: 22, move: 4, speed: 6,  dmg: [8, 13], range: [1, 3], armor: 0,
            role: 'Splash fire, burns', combo: 'Shatters Frost-slowed foes +6.' },
  frost:  { name: 'Frost Adept', glyph: '❄', shape: 'shard',  color: '#6adbe8', hp: 23, move: 4, speed: 6,  dmg: [5, 9],  range: [1, 3], armor: 0,
            role: 'Slows and freezes', combo: 'Sets up Pyre shatter and Rogue crits.' },
  cleric: { name: 'Cleric',      glyph: '✚', shape: 'cross',  color: '#ffe98a', hp: 26, move: 5, speed: 5,  dmg: [4, 7],  range: [1, 2], armor: 1,
            role: 'Heals and shields', combo: 'Shield enables the Lancer charge.' },
  rogue:  { name: 'Rogue',       glyph: '†', shape: 'dagger', color: '#c792ff', hp: 25, move: 7, speed: 11, dmg: [7, 11], range: [1, 1], armor: 0,
            role: 'Backstab crit, stealth', combo: 'Crits behind Warden-taunted foes.' },
  warden: { name: 'Warden',      glyph: '⛨', shape: 'shield', color: '#d9b36a', hp: 42, move: 4, speed: 4,  dmg: [6, 9],  range: [1, 1], armor: 3,
            role: 'Taunt, zone of control', combo: 'Taunt feeds Rogue backstabs.' },
};
export const CLASS_IDS = Object.keys(CLASSES);

const NAMES = {
  player: ['Aldric', 'Bryn', 'Cato', 'Dessa', 'Emric', 'Fenna', 'Garrick', 'Hilde', 'Ivo', 'Junia', 'Kael', 'Lysa'],
  enemy: ['Varg', 'Mirela', 'Ostin', 'Petra', 'Rurik', 'Sable', 'Torvald', 'Ursa', 'Vex', 'Wrenna', 'Yorik', 'Zasha'],
};
export function unitName(side, index) {
  const pool = NAMES[side];
  return pool[index % pool.length];
}
