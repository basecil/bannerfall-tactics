// Layout, palette and tuning constants for Bannerfall Tactics.
// The logical stage is 1280x720; main.js letterboxes it into the window.
export const W = 1280, H = 720;
export const BOARD = { x: 24, y: 84, tile: 68, cols: 12, rows: 9 };
export const PANEL = { x: 856, y: 84, w: 400, h: 612 };
export const TOPBAR = { h: 68 };

export const COLORS = {
  ink: '#17202e', paper: '#f3e9d2', parchment: '#e8d9b8', slate: '#1c2736',
  slate2: '#263448', gold: '#e0a83c', goldBright: '#ffd97a',
  player: '#2e7fd9', playerDark: '#17508f', enemy: '#d94f3d', enemyDark: '#8f2b1d',
  move: 'rgba(64,156,255,0.26)', moveEdge: '#7cc0ff',
  range: 'rgba(255,84,64,0.20)', rangeEdge: '#ff8a76',
  heal: 'rgba(88,214,141,0.40)', cursor: '#ffe9a8',
  text: '#f3e9d2', dim: '#b9c4d4', faint: '#7e8da3',
  good: '#58d68d', bad: '#ff7a66', warn: '#ffc857',
};

export const FONT = {
  title: '700 54px Georgia, "Times New Roman", serif',
  h1: '700 30px Georgia, serif',
  h2: '700 20px Georgia, serif',
  body: '16px "Segoe UI", system-ui, sans-serif',
  small: '13px "Segoe UI", system-ui, sans-serif',
  tiny: '11px "Segoe UI", system-ui, sans-serif',
  bold: '700 15px "Segoe UI", system-ui, sans-serif',
  num: '700 13px "Segoe UI", system-ui, sans-serif',
};

export const DIFFICULTIES = [
  { id: 'story', name: 'Story', enemyHp: 0.85, enemyDmg: 0.8, note: 'Foes are softer; learn the rules.' },
  { id: 'banner', name: 'Banner', enemyHp: 1, enemyDmg: 1, note: 'The intended fight.' },
  { id: 'iron', name: 'Iron', enemyHp: 1.18, enemyDmg: 1.15, note: 'Foes hit hard and hold ground.' },
];

// Combat tuning, named so the preview panel and the resolver agree.
export const RULES = {
  baseHit: 85, forestCover: 20, ruinsCover: 15, highGroundHit: 10,
  highGroundDmg: 2, flankHit: 10, flankDmg: 2, backstabCrit: 45,
  baseCrit: 8, critMult: 1.6, counterMult: 0.6, lavaBurn: 3,
  shatterBonus: 6, chargeBonus: 4, tauntBonus: 3,
};
