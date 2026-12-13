// Movement: Dijkstra over terrain costs. Occupied tiles block, and
// stepping beside an enemy Warden costs extra — the zone of control that
// makes a Warden a wall you must go around, not through.
import { BOARD } from './config.js';
import { inBounds, key, terrainAt } from './grid.js';

export function unitAt(units, x, y) {
  return units.find((u) => u.hp > 0 && u.x === x && u.y === y) || null;
}

export function reachableTiles(state, unit) {
  const budget = Math.max(1, unit.movePts);
  const best = new Map([[key(unit.x, unit.y), { x: unit.x, y: unit.y, cost: 0, from: null }]]);
  const frontier = [{ x: unit.x, y: unit.y, cost: 0 }];
  const wardens = state.units.filter((u) => u.hp > 0 && u.side !== unit.side && u.cls === 'warden');
  while (frontier.length) {
    frontier.sort((a, b) => a.cost - b.cost);
    const cur = frontier.shift();
    if (cur.cost > (best.get(key(cur.x, cur.y))?.cost ?? Infinity)) continue;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const x = cur.x + dx, y = cur.y + dy;
      if (!inBounds(x, y)) continue;
      const occ = unitAt(state.units, x, y);
      if (occ && occ.id !== unit.id) continue;
      let cost = cur.cost + terrainAt(state.map, x, y).cost;
      if (wardens.some((w) => Math.abs(w.x - x) + Math.abs(w.y - y) === 1)) cost += 2;
      if (cost > budget) continue;
      const prev = best.get(key(x, y));
      if (!prev || cost < prev.cost) {
        best.set(key(x, y), { x, y, cost, from: key(cur.x, cur.y) });
        frontier.push({ x, y, cost });
      }
    }
  }
  best.delete(key(unit.x, unit.y));
  return best;
}

export function pathTo(reachable, unit, x, y) {
  const path = [];
  let node = reachable.get(key(x, y));
  if (!node) return path;
  while (node) {
    path.unshift({ x: node.x, y: node.y });
    node = node.from ? reachable.get(node.from) || (node.from === key(unit.x, unit.y) ? null : null) : null;
  }
  return path;
}

// Every tile a unit could strike from where it stands (before moving),
// used for the red range overlay. Range grows by 1 on a hill for ranged
// classes — the high-ground rule the preview panel also quotes.
export function attackTiles(state, unit, range) {
  const tiles = [];
  for (let y = 0; y < BOARD.rows; y++) {
    for (let x = 0; x < BOARD.cols; x++) {
      const d = Math.abs(x - unit.x) + Math.abs(y - unit.y);
      if (d >= range[0] && d <= range[1]) tiles.push({ x, y });
    }
  }
  return tiles;
}
