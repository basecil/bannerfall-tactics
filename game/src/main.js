// Bannerfall Tactics — main loop. Canvas at a logical 1280x720,
// letterboxed; enemy activations step on a timer so the player watches
// the AI move, strike, heal or retreat before initiative passes on.
import { ABILITIES } from './abilities.js';
import { planActivation, refreshIntents } from './ai.js';
import { setSound, sfx } from './audio.js';
import { H, W } from './config.js';
import { resolveStrike, resolveSupport } from './combat.js';
import { handleClick, handleKey, tileFromPoint } from './input.js';
import { drawBoard } from './render-board.js';
import { drawCampaignMap, drawDetail, drawInitiative, drawSidePanel, drawTitle, drawVictory } from './render-ui.js';
import { stageShot } from './shots.js';
import { activeUnit, addFx, checkEnd, createState, endActivation, log, unitById } from './state.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const status = document.getElementById('status');
const state = createState();
setSound(state.progress.sound);

const params = new URLSearchParams(location.search);
const shot = params.get('shot');
if (shot) stageShot(state, shot, Number(params.get('seed')) || 20261214);

// Letterbox transform: logical stage centred, input mapped back through it.
let view = { scale: 1, ox: 0, oy: 0 };
function resize() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.round(innerWidth * dpr);
  canvas.height = Math.round(innerHeight * dpr);
  view.scale = Math.min(canvas.width / W, canvas.height / H);
  view.ox = (canvas.width - W * view.scale) / 2;
  view.oy = (canvas.height - H * view.scale) / 2;
}
addEventListener('resize', resize);
resize();

function toStage(event) {
  const rect = canvas.getBoundingClientRect();
  const px = (event.clientX - rect.left) * (canvas.width / rect.width);
  const py = (event.clientY - rect.top) * (canvas.height / rect.height);
  return { x: (px - view.ox) / view.scale, y: (py - view.oy) / view.scale };
}
canvas.addEventListener('pointermove', (e) => {
  const p = toStage(e);
  state.hover = tileFromPoint(p.x, p.y);
});
canvas.addEventListener('pointerdown', (e) => {
  const p = toStage(e);
  handleClick(state, p.x, p.y);
});
addEventListener('keydown', (e) => {
  if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', ' '].includes(e.key)) e.preventDefault();
  handleKey(state, e.key);
});

// One enemy activation, in two visible beats: move, then act.
function stepAI(now) {
  const unit = activeUnit(state);
  if (!unit || unit.side !== 'enemy' || state.screen !== 'battle' || state.result) return;
  if (now < state.aiAt) return;
  if (state.aiStep === 0) {
    const plan = planActivation(state, unit);
    state.aiPlan = plan;
    if (plan.moveTo.x !== unit.x || plan.moveTo.y !== unit.y) {
      unit.x = plan.moveTo.x; unit.y = plan.moveTo.y; unit.moved = true;
      log(state, `${unit.name} ${unit.intent === 'retreat' ? 'retreats' : 'advances'} to ${String.fromCharCode(65 + unit.x)}${unit.y + 1}.`);
      sfx.move();
    }
    state.aiStep = 1;
    state.aiAt = now + 620;
    if (checkEnd(state)) return;
    return;
  }
  const plan = state.aiPlan || { action: { type: 'wait' } };
  const target = plan.action.targetId ? unitById(state, plan.action.targetId) : null;
  let result = null;
  if (plan.action.type === 'attack' && target && target.hp > 0) {
    result = resolveStrike(state, unit, target);
  } else if (plan.action.type === 'ability' && target && target.hp > 0) {
    const ability = ABILITIES[unit.cls].find((a) => a.id === plan.action.abilityId);
    if (ability) {
      result = ability.kind === 'damage'
        ? resolveStrike(state, unit, target, ability)
        : resolveSupport(state, unit, ability, target);
    }
  }
  if (result) {
    log(state, result.lines);
    addFx(state, result.events);
    if (result.events.some((e) => e.type === 'death')) sfx.death();
    else if (result.events.some((e) => e.type === 'heal')) sfx.heal();
    else if (result.events.some((e) => e.type === 'miss')) sfx.miss();
    else sfx.strike();
  } else {
    log(state, `${unit.name} holds position.`);
  }
  state.aiStep = 0;
  endActivation(state);
  refreshIntents(state);
  if (state.result) { if (state.result.victory) sfx.victory(); else sfx.defeat(); }
}

function frame(now) {
  stepAI(now);
  if (state.endAt && now >= state.endAt && state.screen === 'battle' && !state.result) {
    state.endAt = 0;
    const active = activeUnit(state);
    if (active && active.side === 'player') { endActivation(state); refreshIntents(state); }
  }
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#0d1119';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.setTransform(view.scale, 0, 0, view.scale, view.ox, view.oy);
  state.buttons = [];
  if (state.screen === 'title') drawTitle(ctx, state);
  else if (state.screen === 'map') drawCampaignMap(ctx, state);
  else if (state.screen === 'victory') drawVictory(ctx, state);
  else {
    ctx.fillStyle = '#141a24'; ctx.fillRect(0, 0, W, H);
    drawInitiative(ctx, state);
    drawBoard(ctx, state, now);
    drawSidePanel(ctx, state);
    const active = activeUnit(state);
    if (active) {
      status.textContent = `Round ${state.round}. ${active.name} the ${active.cls} to act. ${state.log[state.log.length - 1] || ''}`;
    }
  }
  if (state.detailUnitId || state.detailClass) drawDetail(ctx, state);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// Play-test hook (also handy for curious judges in devtools).
window.__bannerfall = { state };
