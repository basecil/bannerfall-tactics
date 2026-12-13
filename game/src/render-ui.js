// UI rendering: the initiative bar, the side panel with the damage
// preview, and the title / campaign-map / unit-detail / victory screens.
// Buttons register themselves in state.buttons each frame for input.js.
import { ABILITIES } from './abilities.js';
import { MAP_NODES, MISSIONS, OBJECTIVE_LABEL } from './campaign.js';
import { CLASSES, CLASS_IDS } from './classes.js';
import { COLORS, DIFFICULTIES, FONT, H, PANEL, W } from './config.js';
import { previewStrike } from './combat.js';
import { MAPS, terrainAt } from './grid.js';
import { drawUnitToken } from './render-board.js';
import { activeUnit, alive, unitById } from './state.js';

export function button(ctx, state, x, y, w, h, id, label, opts = {}) {
  state.buttons.push({ x, y, w, h, id, disabled: !!opts.disabled, data: opts.data });
  ctx.fillStyle = opts.disabled ? '#334155' : opts.primary ? COLORS.gold : COLORS.slate2;
  ctx.strokeStyle = opts.primary ? COLORS.goldBright : '#46586e';
  ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 8); ctx.fill(); ctx.stroke();
  ctx.fillStyle = opts.disabled ? COLORS.faint : opts.primary ? '#2a1d05' : COLORS.text;
  ctx.font = opts.font || FONT.bold; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(label, x + w / 2, y + h / 2 + 1);
  ctx.textBaseline = 'alphabetic';
}

function panelBox(ctx, x, y, w, h, fill = 'rgba(24,34,50,0.96)') {
  ctx.fillStyle = fill;
  ctx.strokeStyle = '#46586e'; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 12); ctx.fill(); ctx.stroke();
}

function wrap(ctx, text, x, y, maxW, lineH, font = FONT.small, color = COLORS.text) {
  ctx.font = font; ctx.fillStyle = color; ctx.textAlign = 'left';
  const words = text.split(' ');
  let line = '', yy = y;
  for (const word of words) {
    if (ctx.measureText(line + word).width > maxW && line) { ctx.fillText(line, x, yy); line = ''; yy += lineH; }
    line += word + ' ';
  }
  if (line) ctx.fillText(line, x, yy);
  return yy + lineH;
}

// Initiative bar: every living unit in acting order, active one lit,
// spent ones dimmed — turn order readable in every screenshot.
export function drawInitiative(ctx, state) {
  ctx.fillStyle = '#10151f'; ctx.fillRect(0, 0, W, 68);
  ctx.fillStyle = COLORS.gold; ctx.font = FONT.h2; ctx.textAlign = 'left';
  ctx.fillText('⚑ BANNERFALL', 24, 30);
  ctx.fillStyle = COLORS.dim; ctx.font = FONT.small;
  ctx.fillText(`Round ${state.round} · ${MISSIONS[state.missionIdx].name}`, 24, 52);
  const order = state.queue.map((id) => unitById(state, id)).filter((u) => u && u.hp > 0);
  const startX = 330, step = Math.min(56, 900 / Math.max(1, order.length));
  ctx.font = FONT.tiny; ctx.fillStyle = COLORS.faint; ctx.textAlign = 'left';
  ctx.fillText('INITIATIVE →', startX, 13);
  order.forEach((unit, i) => {
    const cx = startX + 34 + i * step, cy = 42;
    const isActive = state.queue[state.turnIdx] === unit.id;
    const spent = state.queue.indexOf(unit.id) < state.turnIdx;
    ctx.globalAlpha = spent ? 0.38 : 1;
    if (isActive) {
      ctx.fillStyle = 'rgba(255,217,122,0.22)';
      ctx.beginPath(); ctx.roundRect(cx - 25, 17, 50, 48, 9); ctx.fill();
      ctx.strokeStyle = COLORS.goldBright; ctx.lineWidth = 2; ctx.stroke();
    }
    drawUnitToken(ctx, unit, cx, cy - 4, 15, { hp: false, intent: false });
    ctx.fillStyle = COLORS.text; ctx.font = FONT.tiny; ctx.textAlign = 'center';
    ctx.fillText(`${unit.hp}`, cx, 63);
    ctx.globalAlpha = 1;
  });
}

function unitCard(ctx, state, unit, x, y, w) {
  const cls = CLASSES[unit.cls];
  drawUnitToken(ctx, unit, x + 30, y + 30, 24, { hp: false });
  ctx.textAlign = 'left';
  ctx.fillStyle = COLORS.text; ctx.font = FONT.h2;
  ctx.fillText(`${unit.name}${unit.boss ? ' ♛' : ''}`, x + 66, y + 24);
  ctx.fillStyle = unit.side === 'player' ? '#8fc3ff' : '#ffab9c'; ctx.font = FONT.bold;
  ctx.fillText(`${cls.name} · Lv ${unit.level} · ${cls.role}`, x + 66, y + 45);
  ctx.fillStyle = COLORS.dim; ctx.font = FONT.small;
  const status = [
    unit.status.shield > 0 ? `⛨ shield ${unit.status.shield}` : '',
    unit.status.burn > 0 ? '🔥 burning' : '', unit.status.slow > 0 ? '❄ slowed' : '',
    unit.status.stealth > 0 ? '👁 stealthed' : '', unit.status.taunt > 0 ? '◎ taunted' : '',
  ].filter(Boolean).join('  ');
  ctx.fillText(`HP ${unit.hp}/${unit.maxHp} · Move ${unit.movePts} · Dmg ${cls.dmg[0]}–${cls.dmg[1]} · Range ${cls.range[0]}–${cls.range[1]}${status ? ' · ' + status : ''}`, x + 66, y + 64);
  return y + 76;
}

export function drawSidePanel(ctx, state) {
  const { x, y, w } = PANEL;
  panelBox(ctx, x, y, w, PANEL.h);
  const mission = MISSIONS[state.missionIdx];
  ctx.textAlign = 'left';
  ctx.fillStyle = COLORS.goldBright; ctx.font = FONT.bold;
  const obj = state.objective === 'defend'
    ? `Objective: hold ${state.objectiveRounds} rounds (round ${state.round})`
    : `Objective: ${OBJECTIVE_LABEL[state.objective]}`;
  ctx.fillText(obj, x + 16, y + 26);
  ctx.fillStyle = COLORS.dim; ctx.font = FONT.small;
  ctx.fillText(`${state.map.name} · ${alive(state, 'player').length} yours vs ${alive(state, 'enemy').length} foes`, x + 16, y + 46);

  const active = activeUnit(state);
  let cy = y + 58;
  if (active) {
    cy = unitCard(ctx, state, active, x + 14, cy, w - 28);
    ctx.fillStyle = active.side === 'player' ? COLORS.good : COLORS.bad; ctx.font = FONT.bold;
    ctx.fillText(active.side === 'player'
      ? (state.aim ? 'Choose a target for the ability…' : active.moved ? 'Strike a foe in red, or end the turn.' : 'Move on blue, then strike on red.')
      : `Enemy ${active.name} is acting… intent ${active.intent}`, x + 16, cy + 4);
    cy += 16;
    // Ability buttons (player activations only).
    if (active.side === 'player' && !active.acted) {
      ABILITIES[active.cls].forEach((ability, i) => {
        const cd = active.cd[ability.id] || 0;
        const aiming = state.aim === ability.id;
        button(ctx, state, x + 16 + i * 186, cy, 178, 40, `ability:${ability.id}`,
          `${i + 1} ${ability.name}${cd > 0 ? ` (cd ${cd})` : ''}`,
          { disabled: cd > 0, primary: aiming, font: FONT.small });
      });
      cy += 48;
      const aimAbility = ABILITIES[active.cls].find((a) => a.id === state.aim);
      if (aimAbility) cy = wrap(ctx, aimAbility.desc, x + 16, cy + 4, w - 32, 16, FONT.small, COLORS.warn);
    }
  }

  // Damage preview — the decision panel.
  if (state.preview && active) {
    const target = unitById(state, state.preview.targetId);
    const ability = state.preview.abilityId
      ? ABILITIES[active.cls].find((a) => a.id === state.preview.abilityId) : null;
    if (target) {
      panelBox(ctx, x + 12, cy, w - 24, 196, 'rgba(58,38,24,0.97)');
      ctx.strokeStyle = COLORS.gold; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.roundRect(x + 12, cy, w - 24, 196, 12); ctx.stroke();
      ctx.fillStyle = COLORS.goldBright; ctx.font = FONT.h2; ctx.textAlign = 'left';
      ctx.fillText(ability ? ability.name : 'Damage preview', x + 28, cy + 30);
      ctx.fillStyle = COLORS.text; ctx.font = FONT.bold;
      ctx.fillText(`${active.name} → ${target.name} (${CLASSES[target.cls].name}, HP ${target.hp})`, x + 28, cy + 54);
      let ly = cy + 80;
      if (ability && (ability.kind === 'heal' || ability.kind === 'shield')) {
        ctx.font = FONT.h1; ctx.fillStyle = COLORS.good;
        ctx.fillText(ability.kind === 'heal' ? `Heal ${ability.heal} HP` : `Shield ${ability.shield}`, x + 28, ly + 8);
        ly += 34;
        ly = wrap(ctx, ability.desc, x + 28, ly, w - 56, 17, FONT.small, COLORS.dim);
      } else if (ability && ability.kind === 'taunt') {
        ly = wrap(ctx, ability.desc, x + 28, ly, w - 56, 17, FONT.small, COLORS.dim);
      } else {
        const p = previewStrike(state, active, target, ability);
        ctx.font = '700 26px "Segoe UI", sans-serif';
        ctx.fillStyle = p.hit >= 75 ? COLORS.good : p.hit >= 55 ? COLORS.warn : COLORS.bad;
        ctx.fillText(`${p.hit}% hit`, x + 28, ly + 6);
        ctx.fillStyle = COLORS.text;
        ctx.fillText(`${p.dmgMin}–${p.dmgMax} dmg`, x + 150, ly + 6);
        ctx.fillStyle = COLORS.warn;
        ctx.fillText(`${p.crit}% crit`, x + 272, ly + 6);
        ly += 30;
        if (p.lethal) { ctx.fillStyle = COLORS.bad; ctx.font = FONT.bold; ctx.fillText('☠ LETHAL — this can finish them', x + 28, ly); ly += 20; }
        for (const note of p.notes.slice(0, 3)) {
          ctx.fillStyle = note.startsWith('⚠') ? COLORS.bad : COLORS.dim; ctx.font = FONT.small;
          ctx.fillText('• ' + note, x + 28, ly); ly += 18;
        }
      }
      button(ctx, state, x + 28, cy + 146, 170, 38, 'confirm', '✓ Confirm strike', { primary: true });
      button(ctx, state, x + 212, cy + 146, 150, 38, 'cancel-preview', 'Esc · Back');
      cy += 206;
    }
  } else {
    // Hovered / selected unit + terrain readout.
    const hoverUnit = state.hover
      ? state.units.find((u) => u.hp > 0 && u.x === state.hover.x && u.y === state.hover.y) : null;
    const shown = hoverUnit || (active && active.side === 'enemy' ? active : null);
    if (shown && shown.id !== active?.id) {
      cy = unitCard(ctx, state, shown, x + 14, cy, w - 28);
      cy = wrap(ctx, CLASSES[shown.cls].combo, x + 16, cy + 2, w - 32, 16, FONT.small, COLORS.dim);
    }
    if (state.hover) {
      const t = terrainAt(state.map, state.hover.x, state.hover.y);
      ctx.fillStyle = COLORS.dim; ctx.font = FONT.small; ctx.textAlign = 'left';
      ctx.fillText(`Terrain: ${t.name} — ${t.note}`, x + 16, cy + 8);
      cy += 24;
    }
    // Terrain legend, readable at a glance.
    ctx.font = FONT.small; ctx.fillStyle = COLORS.faint;
    ctx.fillText('🌲 forest cover · ▲ hill high ground · 🌊 river slow · 🧱 ruins cover · 🔥 ember burns', x + 16, cy + 8);
    cy += 26;
  }

  // Battle log (latest lines, why-missed included).
  const logY = y + PANEL.h - 148;
  panelBox(ctx, x + 12, logY, w - 24, 92, 'rgba(16,21,31,0.9)');
  ctx.font = FONT.small; ctx.textAlign = 'left';
  state.log.slice(-5).forEach((line, i) => {
    ctx.fillStyle = i === state.log.slice(-5).length - 1 ? COLORS.text : COLORS.dim;
    const text = line.length > 52 ? line.slice(0, 51) + '…' : line;
    ctx.fillText(text, x + 24, logY + 22 + i * 17);
  });
  button(ctx, state, x + 16, y + PANEL.h - 46, 220, 36, 'end-turn', 'E · End activation',
    { disabled: !active || active.side !== 'player' || !!state.preview });
  button(ctx, state, x + 248, y + PANEL.h - 46, 136, 36, 'to-map', 'M · Map');
}

function backdrop(ctx, title, sub) {
  const grad = ctx.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, '#1c2736'); grad.addColorStop(0.6, '#24334a'); grad.addColorStop(1, '#141a24');
  ctx.fillStyle = grad; ctx.fillRect(0, 0, W, H);
  // Distant banner poles.
  for (let i = 0; i < 9; i++) {
    const x = 70 + i * 145, hgt = 120 + (i % 3) * 40;
    ctx.fillStyle = 'rgba(16,21,31,0.55)';
    ctx.fillRect(x, H - hgt - 90, 5, hgt);
    ctx.beginPath();
    ctx.moveTo(x + 5, H - hgt - 90); ctx.lineTo(x + 52, H - hgt - 74); ctx.lineTo(x + 5, H - hgt - 56);
    ctx.closePath();
    ctx.fillStyle = i % 2 ? 'rgba(217,79,61,0.5)' : 'rgba(46,127,217,0.5)';
    ctx.fill();
  }
  ctx.textAlign = 'center';
  ctx.fillStyle = COLORS.goldBright; ctx.font = FONT.title;
  ctx.fillText(title, W / 2, 108);
  ctx.fillStyle = COLORS.text; ctx.font = '20px Georgia, serif';
  ctx.fillText(sub, W / 2, 142);
}

export function drawTitle(ctx, state) {
  backdrop(ctx, '⚑ BANNERFALL TACTICS', '8 unit classes · 6 terrain maps · 9-mission campaign');
  ctx.fillStyle = COLORS.dim; ctx.font = FONT.body;
  ctx.fillText('Initiative turn order · damage-preview strikes · cover & high ground · an AI that flanks, focuses fire and retreats to heal', W / 2, 172);
  // The two banners face off.
  CLASS_IDS.forEach((cls, i) => {
    const mk = (side) => ({ id: 0, cls, side, hp: 30, maxHp: 30, status: { shield: 0, burn: 0, slow: 0, stealth: 0, taunt: 0 }, intent: 'sword', boss: false });
    drawUnitToken(ctx, mk('player'), 250 + i * 46, 232, 20, { hp: false });
    drawUnitToken(ctx, mk('enemy'), 660 + i * 46, 232, 20, { hp: false });
    ctx.fillStyle = COLORS.dim; ctx.font = FONT.tiny;
    ctx.fillText(CLASSES[cls].name.split(' ')[0], 250 + i * 46, 272);
  });
  ctx.fillStyle = COLORS.warn; ctx.font = FONT.h2;
  ctx.fillText('⚔', W / 2, 240);
  const diff = DIFFICULTIES[state.progress.difficulty];
  button(ctx, state, W / 2 - 190, 306, 380, 54, 'to-map', '⚑  Campaign — 9 missions', { primary: true, font: FONT.h2 });
  button(ctx, state, W / 2 - 190, 374, 182, 46, 'skirmish', 'Free skirmish');
  button(ctx, state, W / 2 + 8, 374, 182, 46, 'daily', 'Daily battle');
  button(ctx, state, W / 2 - 190, 434, 182, 42, 'difficulty', `Difficulty: ${diff.name}`);
  button(ctx, state, W / 2 + 8, 434, 182, 42, 'permadeath', `Permadeath: ${state.progress.permadeath ? 'ON' : 'off'}`);
  button(ctx, state, W / 2 - 90, 488, 180, 38, 'sound', `Sound: ${state.progress.sound ? 'on' : 'off'}`);
  ctx.fillStyle = COLORS.dim; ctx.font = FONT.small;
  ctx.fillText('Click blue to move, red to strike — read the damage preview, then Confirm. Keys 1/2 abilities · E end turn · arrows + Enter keyboard-only.', W / 2, 566);
  ctx.fillText('Frost → Pyre shatters · Rogue behind a taunted foe crits · Cleric shield feeds the Lancer charge. Forest cover and hills decide fights.', W / 2, 590);
}

export function drawCampaignMap(ctx, state) {
  backdrop(ctx, 'The Banner Road', '9 missions · stars for clean wins · survivors level up between battles');
  // Road
  ctx.strokeStyle = 'rgba(224,168,60,0.65)'; ctx.lineWidth = 5; ctx.setLineDash([12, 9]);
  ctx.beginPath();
  MAP_NODES.forEach((n, i) => (i === 0 ? ctx.moveTo(n.x, n.y) : ctx.lineTo(n.x, n.y)));
  ctx.stroke(); ctx.setLineDash([]);
  MISSIONS.forEach((mission, i) => {
    const n = MAP_NODES[i];
    const unlocked = i < state.progress.unlocked;
    const stars = state.progress.stars[i] || 0;
    ctx.fillStyle = unlocked ? (i === 8 ? '#8f2b1d' : COLORS.slate2) : '#2a3444';
    ctx.strokeStyle = unlocked ? COLORS.gold : '#46586e'; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(n.x, n.y, 34, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = unlocked ? COLORS.goldBright : COLORS.faint;
    ctx.font = '700 24px Georgia, serif'; ctx.textAlign = 'center';
    ctx.fillText(unlocked ? String(i + 1) : '🔒', n.x, n.y + 8);
    ctx.font = FONT.small; ctx.fillStyle = unlocked ? COLORS.text : COLORS.faint;
    ctx.fillText(mission.name.split('· ')[1] || mission.name, n.x, n.y + 56);
    ctx.fillStyle = COLORS.dim; ctx.font = FONT.tiny;
    ctx.fillText(`${MAPS[mission.map].name} · ${OBJECTIVE_LABEL[mission.objective]}`, n.x, n.y + 72);
    if (stars) {
      ctx.fillStyle = COLORS.goldBright; ctx.font = '16px sans-serif';
      ctx.fillText('★'.repeat(stars) + '☆'.repeat(3 - stars), n.x, n.y - 44);
    }
    if (unlocked) state.buttons.push({ x: n.x - 40, y: n.y - 40, w: 80, h: 80, id: `mission:${i}` });
  });
  // Roster strip
  panelBox(ctx, 140, 616, 1000, 84);
  ctx.fillStyle = COLORS.goldBright; ctx.font = FONT.bold; ctx.textAlign = 'left';
  ctx.fillText('YOUR BANNER — click a class for its card', 164, 642);
  CLASS_IDS.forEach((cls, i) => {
    const x = 210 + i * 118;
    const fake = { id: 0, cls, side: 'player', hp: CLASSES[cls].hp, maxHp: CLASSES[cls].hp,
      status: { shield: 0, burn: 0, slow: 0, stealth: 0, taunt: 0 }, intent: 'move', boss: false };
    drawUnitToken(ctx, fake, x + 18, 666, 16, { hp: false, intent: false });
    ctx.fillStyle = COLORS.text; ctx.font = FONT.small; ctx.textAlign = 'center';
    ctx.font = FONT.tiny;
    ctx.fillText(`${CLASSES[cls].name} Lv${state.progress.levels[cls] || 1}`, x + 18, 694);
    state.buttons.push({ x: x - 24, y: 646, w: 112, h: 48, id: `detail-class:${cls}` });
  });
  button(ctx, state, 24, 24, 130, 40, 'to-title', '← Title');
}

export function drawDetail(ctx, state) {
  const unit = state.detailUnitId ? unitById(state, state.detailUnitId) : null;
  const clsId = unit ? unit.cls : state.detailClass;
  if (!clsId) return;
  const cls = CLASSES[clsId];
  ctx.fillStyle = 'rgba(8,11,17,0.72)'; ctx.fillRect(0, 0, W, H);
  panelBox(ctx, W / 2 - 300, 110, 600, 500, 'rgba(28,39,54,0.98)');
  ctx.strokeStyle = COLORS.gold; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.roundRect(W / 2 - 300, 110, 600, 500, 14); ctx.stroke();
  const shown = unit || { id: 0, cls: clsId, side: 'player', name: cls.name, level: state.progress.levels[clsId] || 1,
    hp: cls.hp, maxHp: cls.hp, movePts: cls.move, cd: {},
    status: { shield: 0, burn: 0, slow: 0, stealth: 0, taunt: 0 }, intent: 'move', boss: false };
  drawUnitToken(ctx, shown, W / 2 - 210, 196, 52, { hp: false });
  ctx.textAlign = 'left';
  ctx.fillStyle = COLORS.goldBright; ctx.font = FONT.h1;
  ctx.fillText(`${shown.name} — ${cls.name}`, W / 2 - 130, 182);
  ctx.fillStyle = COLORS.text; ctx.font = FONT.body;
  ctx.fillText(`${cls.role} · Level ${shown.level}`, W / 2 - 130, 210);
  ctx.fillStyle = COLORS.dim; ctx.font = FONT.body;
  ctx.fillText(`HP ${shown.hp}/${shown.maxHp}   Move ${cls.move}   Speed ${cls.speed} (initiative)`, W / 2 - 130, 238);
  ctx.fillText(`Damage ${cls.dmg[0]}–${cls.dmg[1]}   Range ${cls.range[0]}–${cls.range[1]}   Armour ${cls.armor}`, W / 2 - 130, 264);
  let y = 316;
  ctx.fillStyle = COLORS.goldBright; ctx.font = FONT.h2;
  ctx.fillText('Abilities', W / 2 - 260, y); y += 14;
  for (const ability of ABILITIES[clsId]) {
    y += 26;
    const cd = shown.cd?.[ability.id] || 0;
    ctx.fillStyle = COLORS.text; ctx.font = FONT.bold;
    ctx.fillText(`${ability.name}  ·  cooldown ${ability.cd}${cd ? ` (ready in ${cd})` : ' · READY'}  ·  range ${ability.range[0]}–${ability.range[1]}`, W / 2 - 260, y);
    y = wrap(ctx, ability.desc, W / 2 - 260, y + 20, 520, 18, FONT.small, COLORS.dim) + 8;
  }
  y += 6;
  ctx.fillStyle = COLORS.warn; ctx.font = FONT.bold;
  ctx.fillText('Combo: ' + cls.combo, W / 2 - 260, y);
  button(ctx, state, W / 2 - 90, 536, 180, 44, 'close-detail', 'Close', { primary: true });
}

export function drawVictory(ctx, state) {
  const r = state.result;
  backdrop(ctx, r.victory ? '⚑ VICTORY' : 'The banner falls', r.reason);
  if (r.victory) {
    ctx.fillStyle = COLORS.goldBright; ctx.font = '64px sans-serif'; ctx.textAlign = 'center';
    ctx.fillText('★'.repeat(r.stars) + '☆'.repeat(3 - r.stars), W / 2, 216);
  }
  const mvp = r.mvpId ? unitById(state, r.mvpId) : null;
  if (mvp) {
    drawUnitToken(ctx, mvp, W / 2 - 260, 300, 44, { hp: false });
    ctx.textAlign = 'left';
    ctx.fillStyle = COLORS.goldBright; ctx.font = FONT.h2;
    ctx.fillText(`MVP — ${mvp.name} the ${CLASSES[mvp.cls].name}`, W / 2 - 196, 286);
    ctx.fillStyle = COLORS.text; ctx.font = FONT.body;
    ctx.fillText(`${mvp.dmgDealt} damage dealt · ${mvp.kills} kills · finished at ${mvp.hp}/${mvp.maxHp} HP`, W / 2 - 196, 314);
  }
  ctx.fillStyle = COLORS.dim; ctx.font = FONT.body; ctx.textAlign = 'center';
  ctx.fillText(`Rounds taken: ${r.rounds} · Your fallen: ${r.casualties} · ${MISSIONS[state.missionIdx].name}`, W / 2, 366);
  // Damage table
  panelBox(ctx, W / 2 - 330, 392, 660, 168);
  ctx.textAlign = 'left'; ctx.font = FONT.small;
  const rows = state.units.filter((u) => u.side === 'player').sort((a, b) => b.dmgDealt - a.dmgDealt);
  rows.forEach((u, i) => {
    const x = W / 2 - 306 + (i % 2) * 330, y = 424 + Math.floor(i / 2) * 34;
    ctx.fillStyle = u.hp > 0 ? COLORS.text : COLORS.bad;
    ctx.fillText(`${CLASSES[u.cls].glyph} ${u.name} (${CLASSES[u.cls].name})`, x, y);
    ctx.fillStyle = COLORS.dim;
    ctx.fillText(`${u.dmgDealt} dmg · ${u.kills} kills · ${u.hp > 0 ? u.hp + ' HP' : 'fallen'}`, x + 142, y);
  });
  const hasNext = r.victory && state.mode === 'campaign' && state.missionIdx < MISSIONS.length - 1;
  if (hasNext) button(ctx, state, W / 2 - 300, 592, 190, 48, 'next-mission', 'Next mission →', { primary: true });
  button(ctx, state, W / 2 - (hasNext ? 92 : 200), 592, 190, 48, 'retry', r.victory ? 'Replay' : 'Retry');
  button(ctx, state, W / 2 + (hasNext ? 116 : 8), 592, 190, 48, 'to-map', 'Campaign map');
}
