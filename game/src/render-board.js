// Board rendering: terrain you can read at thumbnail size, translucent
// move/range overlays that never hide the board, distinct unit silhouettes
// with HP bars and numbers, status icons and telegraphed enemy intents.
import { ABILITIES } from './abilities.js';
import { CLASSES } from './classes.js';
import { BOARD, COLORS, FONT } from './config.js';
import { terrainChar } from './grid.js';
import { attackTiles, reachableTiles } from './pathfinding.js';
import { activeUnit } from './state.js';
import { canTarget, effectiveRange } from './combat.js';

export const tileCenter = (x, y) => ({
  x: BOARD.x + x * BOARD.tile + BOARD.tile / 2,
  y: BOARD.y + y * BOARD.tile + BOARD.tile / 2,
});

const hash = (x, y) => ((x * 73856093) ^ (y * 19349663)) >>> 0;

function drawTerrain(ctx, state, x, y) {
  const px = BOARD.x + x * BOARD.tile, py = BOARD.y + y * BOARD.tile, t = BOARD.tile;
  const ch = terrainChar(state.map, x, y);
  const v = hash(x, y) % 3;
  const base = { '.': ['#7d9b57', '#75924f', '#86a35e'], F: ['#4d7a45', '#477040', '#54844b'],
    H: ['#a08b5a', '#98824f', '#a89466'], R: ['#3d7ea6', '#37779e', '#4488b0'],
    '=': ['#8a6f4d', '#826744', '#937856'], U: ['#8d8574', '#847c6a', '#968e7c'],
    L: ['#5a2e26', '#532a22', '#63342a'] }[ch] || ['#7d9b57'];
  ctx.fillStyle = base[v];
  ctx.fillRect(px, py, t, t);
  ctx.strokeStyle = 'rgba(20,30,20,0.25)';
  ctx.lineWidth = 1;
  ctx.strokeRect(px + 0.5, py + 0.5, t - 1, t - 1);
  const cx = px + t / 2, cy = py + t / 2;
  if (ch === 'F') {
    for (const [ox, oy, s] of [[-14, 6, 15], [12, 8, 13], [0, -10, 17]]) {
      ctx.fillStyle = '#2e5c33';
      ctx.beginPath();
      ctx.moveTo(cx + ox, cy + oy - s); ctx.lineTo(cx + ox - s * 0.62, cy + oy + s * 0.7);
      ctx.lineTo(cx + ox + s * 0.62, cy + oy + s * 0.7); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#5a4030'; ctx.fillRect(cx + ox - 2, cy + oy + s * 0.7, 4, 6);
    }
  } else if (ch === 'H') {
    ctx.fillStyle = 'rgba(120,96,52,0.85)';
    ctx.beginPath(); ctx.ellipse(cx, cy + 12, 26, 15, 0, Math.PI, 0); ctx.fill();
    ctx.fillStyle = '#c9b078';
    ctx.beginPath(); ctx.ellipse(cx, cy + 4, 17, 10, 0, Math.PI, 0); ctx.fill();
    ctx.fillStyle = '#6b5636'; ctx.font = FONT.tiny; ctx.textAlign = 'center';
    ctx.fillText('▲ HIGH', cx, py + 14);
  } else if (ch === 'R') {
    ctx.strokeStyle = 'rgba(200,235,255,0.75)'; ctx.lineWidth = 2;
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      const wy = py + 16 + i * 18, off = (hash(x, y + i) % 14) - 7;
      ctx.moveTo(px + 8 + off, wy);
      ctx.quadraticCurveTo(px + t / 2, wy - 6, px + t - 8 + off, wy);
      ctx.stroke();
    }
  } else if (ch === '=') {
    ctx.fillStyle = '#a5825c';
    for (let i = 0; i < 4; i++) ctx.fillRect(px + 4, py + 8 + i * 15, t - 8, 9);
    ctx.fillStyle = 'rgba(90,64,38,0.8)';
    ctx.fillRect(px + 8, py + 4, 5, t - 8); ctx.fillRect(px + t - 13, py + 4, 5, t - 8);
  } else if (ch === 'U') {
    ctx.fillStyle = '#b5ab94';
    ctx.fillRect(px + 8, py + 34, 22, 24); ctx.fillRect(px + 38, py + 22, 18, 36);
    ctx.fillRect(px + 14, py + 14, 14, 20);
    ctx.fillStyle = 'rgba(70,64,52,0.9)';
    ctx.fillRect(px + 12, py + 42, 6, 8); ctx.fillRect(px + 44, py + 34, 6, 8);
  } else if (ch === 'L') {
    ctx.strokeStyle = '#ff8a3d'; ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(px + 8, py + t - 12); ctx.lineTo(cx - 6, cy + 4); ctx.lineTo(cx + 10, cy - 8);
    ctx.lineTo(px + t - 10, py + 12); ctx.stroke();
    ctx.fillStyle = '#ffc857';
    ctx.beginPath(); ctx.arc(cx, cy, 5, 0, Math.PI * 2); ctx.fill();
  }
}

// One unit token: side-coloured banner disc, class glyph, HP bar + number,
// status pips, intent icon for foes, pulsing ring on the active unit.
export function drawUnitToken(ctx, unit, cx, cy, r, opts = {}) {
  const cls = CLASSES[unit.cls];
  const side = unit.side === 'player' ? COLORS.player : COLORS.enemy;
  const sideDark = unit.side === 'player' ? COLORS.playerDark : COLORS.enemyDark;
  if (opts.active) {
    ctx.strokeStyle = COLORS.goldBright; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(cx, cy, r + 5 + Math.sin(opts.now / 220) * 2, 0, Math.PI * 2); ctx.stroke();
  }
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath(); ctx.ellipse(cx, cy + r * 0.82, r * 0.85, r * 0.3, 0, 0, Math.PI * 2); ctx.fill();
  const grad = ctx.createRadialGradient(cx - r * 0.3, cy - r * 0.4, r * 0.2, cx, cy, r);
  grad.addColorStop(0, cls.color); grad.addColorStop(1, sideDark);
  ctx.fillStyle = grad;
  ctx.strokeStyle = side; ctx.lineWidth = 3;
  ctx.beginPath();
  if (cls.shape === 'shield') {
    ctx.moveTo(cx, cy - r); ctx.lineTo(cx + r * 0.85, cy - r * 0.55); ctx.lineTo(cx + r * 0.85, cy + r * 0.3);
    ctx.quadraticCurveTo(cx + r * 0.8, cy + r * 0.85, cx, cy + r);
    ctx.quadraticCurveTo(cx - r * 0.8, cy + r * 0.85, cx - r * 0.85, cy + r * 0.3);
    ctx.lineTo(cx - r * 0.85, cy - r * 0.55); ctx.closePath();
  } else if (cls.shape === 'shard' || cls.shape === 'dagger') {
    ctx.moveTo(cx, cy - r); ctx.lineTo(cx + r * 0.8, cy); ctx.lineTo(cx, cy + r); ctx.lineTo(cx - r * 0.8, cy);
    ctx.closePath();
  } else if (cls.shape === 'flame') {
    ctx.moveTo(cx, cy - r);
    ctx.quadraticCurveTo(cx + r, cy - r * 0.1, cx + r * 0.62, cy + r * 0.7);
    ctx.quadraticCurveTo(cx, cy + r * 1.05, cx - r * 0.62, cy + r * 0.7);
    ctx.quadraticCurveTo(cx - r, cy - r * 0.1, cx, cy - r);
  } else {
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
  }
  ctx.fill(); ctx.stroke();
  // Banner pennant on the side the unit faces.
  const dir = unit.side === 'player' ? 1 : -1;
  ctx.fillStyle = side;
  ctx.beginPath();
  ctx.moveTo(cx, cy - r - 2); ctx.lineTo(cx + dir * r * 0.95, cy - r + 4); ctx.lineTo(cx, cy - r + 11);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#10151f';
  ctx.font = `700 ${Math.round(r * 1.05)}px "Segoe UI", sans-serif`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(cls.glyph, cx, cy + 1);
  ctx.textBaseline = 'alphabetic';
  if (unit.boss) {
    ctx.fillStyle = COLORS.goldBright; ctx.font = '16px sans-serif';
    ctx.fillText('♛', cx, cy - r - 8);
  }
  if (opts.hp !== false) {
    const bw = r * 2, bx = cx - r, by = cy + r + 3;
    ctx.fillStyle = 'rgba(10,14,20,0.85)'; ctx.fillRect(bx - 1, by - 1, bw + 2, 9);
    const frac = Math.max(0, unit.hp / unit.maxHp);
    ctx.fillStyle = frac > 0.5 ? COLORS.good : frac > 0.25 ? COLORS.warn : COLORS.bad;
    ctx.fillRect(bx, by, bw * frac, 7);
    if (unit.status.shield > 0) {
      ctx.fillStyle = '#9fd8ff';
      ctx.fillRect(bx, by - 4, bw * Math.min(1, unit.status.shield / unit.maxHp), 3);
    }
    ctx.fillStyle = '#fff'; ctx.font = FONT.num;
    ctx.strokeStyle = 'rgba(0,0,0,0.8)'; ctx.lineWidth = 3;
    const label = `${unit.hp}/${unit.maxHp}`;
    ctx.strokeText(label, cx, by + 20); ctx.fillText(label, cx, by + 20);
  }
  // Status pips + enemy intent.
  const pips = [];
  if (unit.status.burn > 0) pips.push('🔥');
  if (unit.status.slow > 0) pips.push('❄');
  if (unit.status.stealth > 0) pips.push('👁');
  if (unit.status.taunt > 0) pips.push('◎');
  ctx.font = '13px sans-serif'; ctx.textAlign = 'left';
  pips.forEach((p, i) => ctx.fillText(p, cx - r - 2 + i * 14, cy - r + 2));
  if (unit.side === 'enemy' && opts.intent !== false) {
    const icon = { sword: '⚔', bow: '➶', heal: '✚', move: '➤', retreat: '↩' }[unit.intent] || '➤';
    ctx.fillStyle = 'rgba(20,16,12,0.85)';
    ctx.beginPath(); ctx.arc(cx + r + 2, cy - r + 2, 10, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = COLORS.warn; ctx.lineWidth = 1.5; ctx.stroke();
    ctx.fillStyle = COLORS.warn; ctx.font = '12px sans-serif'; ctx.textAlign = 'center';
    ctx.fillText(icon, cx + r + 2, cy - r + 6);
  }
}

export function drawBoard(ctx, state, now) {
  // Frame
  ctx.fillStyle = '#10151f';
  ctx.fillRect(BOARD.x - 6, BOARD.y - 6, BOARD.cols * BOARD.tile + 12, BOARD.rows * BOARD.tile + 12);
  for (let y = 0; y < BOARD.rows; y++) for (let x = 0; x < BOARD.cols; x++) drawTerrain(ctx, state, x, y);

  // Objective banner tile.
  if (state.objective === 'seize') {
    const { x: cx, y: cy } = tileCenter(state.bannerTile.x, state.bannerTile.y);
    ctx.strokeStyle = COLORS.goldBright; ctx.lineWidth = 3;
    ctx.strokeRect(cx - 30, cy - 30, 60, 60);
    ctx.fillStyle = COLORS.gold;
    ctx.fillRect(cx - 2, cy - 26, 4, 44);
    ctx.beginPath(); ctx.moveTo(cx + 2, cy - 26); ctx.lineTo(cx + 26, cy - 18); ctx.lineTo(cx + 2, cy - 10);
    ctx.closePath(); ctx.fill();
  }
  if (state.objective === 'escort') {
    ctx.fillStyle = 'rgba(255,217,122,0.25)';
    ctx.fillRect(BOARD.x + 10 * BOARD.tile, BOARD.y, 2 * BOARD.tile, BOARD.rows * BOARD.tile);
    ctx.fillStyle = COLORS.goldBright; ctx.font = FONT.bold; ctx.textAlign = 'center';
    ctx.fillText('FAR BANK →', BOARD.x + 11 * BOARD.tile, BOARD.y + 20);
  }

  const active = activeUnit(state);
  const showOverlays = active && active.side === 'player' && state.screen === 'battle' && !state.result;
  if (showOverlays) {
    if (!active.moved) {
      for (const t of reachableTiles(state, active).values()) {
        ctx.fillStyle = COLORS.move;
        ctx.fillRect(BOARD.x + t.x * BOARD.tile + 2, BOARD.y + t.y * BOARD.tile + 2, BOARD.tile - 4, BOARD.tile - 4);
        ctx.strokeStyle = COLORS.moveEdge; ctx.lineWidth = 1.5;
        ctx.strokeRect(BOARD.x + t.x * BOARD.tile + 2, BOARD.y + t.y * BOARD.tile + 2, BOARD.tile - 4, BOARD.tile - 4);
      }
    }
    if (!active.acted) {
      const ability = state.aim ? ABILITIES[active.cls].find((a) => a.id === state.aim) : null;
      const range = effectiveRange(state, active, ability);
      const support = ability && (ability.kind === 'heal' || ability.kind === 'shield');
      for (const t of attackTiles(state, active, range)) {
        ctx.fillStyle = support ? COLORS.heal : COLORS.range;
        ctx.fillRect(BOARD.x + t.x * BOARD.tile + 5, BOARD.y + t.y * BOARD.tile + 5, BOARD.tile - 10, BOARD.tile - 10);
      }
      // Ring every legal target so the choice reads instantly.
      for (const u of state.units) {
        if (u.hp <= 0) continue;
        const legal = support ? (u.side === 'player' && Math.abs(u.x - active.x) + Math.abs(u.y - active.y) <= range[1])
          : (u.side === 'enemy' && canTarget(state, active, u, ability));
        if (legal) {
          const { x: cx, y: cy } = tileCenter(u.x, u.y);
          ctx.strokeStyle = support ? COLORS.good : '#ff5a47'; ctx.lineWidth = 3;
          ctx.beginPath(); ctx.arc(cx, cy, 30, 0, Math.PI * 2); ctx.stroke();
        }
      }
    }
  }
  // Hover / keyboard cursor.
  const cursor = state.hover || state.cursor;
  if (cursor && state.screen === 'battle') {
    ctx.strokeStyle = COLORS.cursor; ctx.lineWidth = 2.5;
    ctx.strokeRect(BOARD.x + cursor.x * BOARD.tile + 1, BOARD.y + cursor.y * BOARD.tile + 1, BOARD.tile - 2, BOARD.tile - 2);
  }
  // Units, back row first.
  const units = [...state.units].filter((u) => u.hp > 0).sort((a, b) => a.y - b.y);
  for (const unit of units) {
    const { x: cx, y: cy } = tileCenter(unit.x, unit.y);
    drawUnitToken(ctx, unit, cx, cy - 4, 24, { active: active && unit.id === active.id, now });
  }
  // Preview target marker.
  if (state.preview) {
    const target = state.units.find((u) => u.id === state.preview.targetId);
    if (target) {
      const { x: cx, y: cy } = tileCenter(target.x, target.y);
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 3;
      ctx.setLineDash([6, 4]);
      ctx.beginPath(); ctx.arc(cx, cy - 4, 34, 0, Math.PI * 2); ctx.stroke();
      ctx.setLineDash([]);
    }
  }
  // Floating combat text.
  state.fx = state.fx.filter((f) => now - f.at < 1400);
  for (const f of state.fx) {
    const { x: cx, y: cy } = tileCenter(f.x, f.y);
    const age = (now - f.at) / 1400;
    ctx.globalAlpha = 1 - age;
    ctx.font = '700 20px "Segoe UI", sans-serif'; ctx.textAlign = 'center';
    ctx.fillStyle = f.type === 'heal' ? COLORS.good : f.type === 'miss' ? COLORS.dim : '#ffb3a3';
    ctx.strokeStyle = 'rgba(0,0,0,0.85)'; ctx.lineWidth = 4;
    ctx.strokeText(f.text, cx, cy - 34 - age * 34);
    ctx.fillText(f.text, cx, cy - 34 - age * 34);
    ctx.globalAlpha = 1;
  }
}
