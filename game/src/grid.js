// Terrain and the 6 maps. One character per tile on the 12x9 grid:
// . plain  F forest  H hill  R river  = ford/bridge  U ruins  L ember
import { BOARD } from './config.js';

export const TERRAIN = {
  '.': { name: 'Plain',   cost: 1, cover: 0,  blocksSight: false, note: 'Open ground.' },
  'F': { name: 'Forest',  cost: 2, cover: 20, blocksSight: true,  note: 'Cover −20 to be hit; blocks sight.' },
  'H': { name: 'Hill',    cost: 2, cover: 0,  blocksSight: false, note: 'High ground: +10 hit, +2 dmg, +1 range.' },
  'R': { name: 'River',   cost: 3, cover: 0,  blocksSight: false, note: 'Slow going; cross at fords.' },
  '=': { name: 'Ford',    cost: 1, cover: 0,  blocksSight: false, note: 'A crossing everyone wants.' },
  'U': { name: 'Ruins',   cost: 1, cover: 15, blocksSight: false, note: 'Broken walls: cover −15 to be hit.' },
  'L': { name: 'Ember',   cost: 1, cover: 0,  blocksSight: false, note: 'Burns for 3 if you end a turn here.' },
};

export const MAPS = [
  { name: 'Emberford Crossing', rows: [
    '....FF......',
    '..F....UU...',
    '.....RR.....',
    '.HH..RR..F..',
    '.HH..==..FF.',
    '.....RR.....',
    '..UU.RR..HH.',
    '....F....HH.',
    '......FF....',
  ]},
  { name: 'The Sunken Chapel', rows: [
    '..F..UUU..F.',
    '....U...U...',
    '.HH.U.F.U.HH',
    '....U...U...',
    '..F..UUU..F.',
    '.....LL.....',
    '.UU..LL..UU.',
    '....F....F..',
    '..HH......HH',
  ]},
  { name: 'Gallows Hill', rows: [
    '....HHHH....',
    '..F.HHHH.F..',
    '.....HH.....',
    '.FF......FF.',
    '....UUUU....',
    '..F......F..',
    '.HH..FF..HH.',
    '....F..F....',
    '............',
  ]},
  { name: 'Reedmarsh Causeway', rows: [
    'RRR..==..RRR',
    'RR...==...RR',
    'R..F.==.F..R',
    '....F==F....',
    '.UU..==..UU.',
    '....F==F....',
    'R..F.==.F..R',
    'RR...==...RR',
    'RRR..==..RRR',
  ]},
  { name: 'Ashen Caldera', rows: [
    '....LLLL....',
    '..F.L..L.F..',
    '...L.UU.L...',
    '.H.L....L.H.',
    '.H..L==L..H.',
    '.H.L....L.H.',
    '...L.UU.L...',
    '..F.L..L.F..',
    '....LLLL....',
  ]},
  { name: 'Bannerfall Field', rows: [
    '.F...HH...F.',
    '....F..F....',
    '..UU....UU..',
    '.....FF.....',
    '.HH..==..HH.',
    '.....FF.....',
    '..UU....UU..',
    '....F..F....',
    '.F...HH...F.',
  ]},
];

export const inBounds = (x, y) => x >= 0 && y >= 0 && x < BOARD.cols && y < BOARD.rows;
export const key = (x, y) => `${x},${y}`;
export const dist = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);

export function terrainAt(map, x, y) {
  if (!inBounds(x, y)) return TERRAIN['.'];
  return TERRAIN[map.rows[y][x]] || TERRAIN['.'];
}
export function terrainChar(map, x, y) {
  return inBounds(x, y) ? map.rows[y][x] : '.';
}

// Bresenham line of sight: forest between shooter and target blocks the
// shot, unless the shooter is an Archer arcing over it or stands on a hill.
export function hasLineOfSight(map, from, to, arcsOver = false) {
  if (arcsOver || terrainChar(map, from.x, from.y) === 'H') return true;
  let x = from.x, y = from.y;
  const dx = Math.abs(to.x - x), dy = Math.abs(to.y - y);
  const sx = x < to.x ? 1 : -1, sy = y < to.y ? 1 : -1;
  let err = dx - dy, guard = 0;
  while ((x !== to.x || y !== to.y) && guard++ < 40) {
    const e2 = 2 * err;
    if (e2 > -dy) { err -= dy; x += sx; }
    if (e2 < dx) { err += dx; y += sy; }
    if (x === to.x && y === to.y) break;
    if (terrainAt(map, x, y).blocksSight) return false;
  }
  return true;
}
