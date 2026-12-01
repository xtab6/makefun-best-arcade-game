// JUNK ORBIT — the renderer: every pixel the game shows, drawn from the world
// state alone. Animation phases read state.time, never the wall clock, so a
// staged screenshot frame is the same every run. HUD: wave top-left, score
// top-centre, lives top-right; the wave banner and the game-over screen are
// part of the canvas, so the screenshots carry them.

import { FIELD, PLANET, SHIP, PULSE, COMBO } from './config.js';
import { SHARD_COLORS } from './world.js';

const TAU = Math.PI * 2;

/** Draw the whole frame for `screen` ('title' | 'play' | 'pause' | 'over'). */
export function render(ctx, state, screen, best) {
  ctx.save();
  if (state.shake > 0.2) {
    // Deterministic jitter from state.time, never Math.random: a staged
    // screenshot frame must be the same on every run.
    const jx = Math.sin(state.time * 127.1) * state.shake * 0.5;
    const jy = Math.cos(state.time * 149.7) * state.shake * 0.5;
    ctx.translate(jx, jy);
  }
  drawSpace(ctx, state);
  drawPlanet(ctx, state);
  drawShards(ctx, state);
  drawMines(ctx, state);
  drawDrones(ctx, state);
  drawComets(ctx, state);
  if (screen !== 'title') drawShip(ctx, state);
  drawParticles(ctx, state);
  drawRings(ctx, state);
  ctx.restore();

  drawHud(ctx, state, screen);
  if (screen === 'title') drawTitle(ctx, state, best);
  else if (screen === 'pause') drawPause(ctx);
  else if (screen === 'over') drawGameOver(ctx, state, best);
  else if (state.banner.t > 0) drawBanner(ctx, state);

  if (state.flash > 0) {
    ctx.fillStyle = `rgba(255, 40, 20, ${0.28 * state.flash})`;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  }
}

function drawSpace(ctx, state) {
  const g = ctx.createLinearGradient(0, 0, 0, FIELD.height);
  g.addColorStop(0, '#050914');
  g.addColorStop(0.55, '#0a1030');
  g.addColorStop(1, '#12082a');
  ctx.fillStyle = g;
  ctx.fillRect(-20, -20, FIELD.width + 40, FIELD.height + 40);
  for (const n of state.nebula) {
    const rg = ctx.createRadialGradient(n.x, n.y, 0, n.x, n.y, n.r);
    rg.addColorStop(0, n.color + '55');
    rg.addColorStop(1, n.color + '00');
    ctx.fillStyle = rg;
    ctx.beginPath();
    ctx.arc(n.x, n.y, n.r, 0, TAU);
    ctx.fill();
  }
  const px = (state.ship.x - FIELD.width / 2) * 0.02;
  const py = (state.ship.y - FIELD.height / 2) * 0.02;
  for (const s of state.stars) {
    const par = (s.layer + 1) * 0.35;
    const tw = 0.55 + 0.45 * Math.sin(state.time * 2 + s.tw);
    ctx.globalAlpha = tw * (0.35 + s.layer * 0.25);
    ctx.fillStyle = s.layer === 2 ? '#cfe8ff' : '#ffffff';
    ctx.fillRect(s.x - px * par, s.y - py * par, s.size, s.size);
  }
  ctx.globalAlpha = 1;
}

function drawPlanet(ctx, state) {
  const { x, y, radius } = PLANET;
  // Atmosphere glow.
  const glow = ctx.createRadialGradient(x, y, radius * 0.8, x, y, radius * 2.1);
  glow.addColorStop(0, 'rgba(90, 160, 255, 0.28)');
  glow.addColorStop(1, 'rgba(90, 160, 255, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(x, y, radius * 2.1, 0, TAU);
  ctx.fill();
  // Ring, tilted, drawn behind the planet's near half.
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(PLANET.ringTilt);
  ctx.strokeStyle = 'rgba(190, 210, 255, 0.35)';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.ellipse(0, 0, PLANET.ringOuter, PLANET.ringOuter * 0.24, 0, Math.PI * 0.08, Math.PI * 0.92);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(190, 210, 255, 0.5)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.ellipse(0, 0, PLANET.ringInner + 14, (PLANET.ringInner + 14) * 0.24, 0, Math.PI * 0.08, Math.PI * 0.92);
  ctx.stroke();
  ctx.restore();
  // Body.
  const body = ctx.createRadialGradient(x - radius * 0.35, y - radius * 0.4, radius * 0.1, x, y, radius);
  body.addColorStop(0, '#7db8ff');
  body.addColorStop(0.5, '#2c5ea8');
  body.addColorStop(1, '#0e2a55');
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, TAU);
  ctx.fill();
  // Craters.
  ctx.fillStyle = 'rgba(10, 30, 60, 0.5)';
  for (const c of state.craters) {
    ctx.beginPath();
    ctx.arc(x + c.x, y + c.y, c.r, 0, TAU);
    ctx.fill();
  }
  // Ring front half.
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(PLANET.ringTilt);
  ctx.strokeStyle = 'rgba(210, 225, 255, 0.55)';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.ellipse(0, 0, PLANET.ringOuter, PLANET.ringOuter * 0.24, 0, Math.PI * 1.08, Math.PI * 1.92);
  ctx.stroke();
  ctx.restore();
  // Orbit guide rings where the salvage drifts.
  ctx.strokeStyle = 'rgba(120, 180, 255, 0.10)';
  ctx.lineWidth = 1;
  for (const r of [175, 250, 325]) {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TAU);
    ctx.stroke();
  }
}

function drawShards(ctx, state) {
  for (const s of state.shards) {
    const color = SHARD_COLORS[s.tier];
    ctx.save();
    ctx.translate(s.x, s.y);
    ctx.rotate(s.spin);
    ctx.shadowColor = color;
    ctx.shadowBlur = 12;
    ctx.fillStyle = color;
    const r = s.r;
    ctx.beginPath();
    ctx.moveTo(0, -r);
    ctx.lineTo(r * 0.7, 0);
    ctx.lineTo(0, r);
    ctx.lineTo(-r * 0.7, 0);
    ctx.closePath();
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.beginPath();
    ctx.moveTo(0, -r * 0.45);
    ctx.lineTo(r * 0.3, 0);
    ctx.lineTo(0, r * 0.45);
    ctx.lineTo(-r * 0.3, 0);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
}

function drawMines(ctx, state) {
  for (const m of state.mines) {
    const pulse = 1 + 0.18 * Math.sin(m.pulse);
    ctx.save();
    ctx.translate(m.x, m.y);
    ctx.shadowColor = '#ff2e1f';
    ctx.shadowBlur = 14;
    ctx.fillStyle = '#a3120a';
    ctx.beginPath();
    ctx.arc(0, 0, m.r * pulse, 0, TAU);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = '#ff6a55';
    ctx.lineWidth = 2;
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TAU + m.pulse * 0.15;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * m.r * 0.7, Math.sin(a) * m.r * 0.7);
      ctx.lineTo(Math.cos(a) * (m.r + 7) * pulse, Math.sin(a) * (m.r + 7) * pulse);
      ctx.stroke();
    }
    ctx.fillStyle = '#ffd23e';
    ctx.beginPath();
    ctx.arc(0, 0, 3.5, 0, TAU);
    ctx.fill();
    ctx.restore();
  }
}

function drawDrones(ctx, state) {
  for (const d of state.drones) {
    const a = Math.atan2(state.ship.y - d.y, state.ship.x - d.x);
    ctx.save();
    ctx.translate(d.x, d.y);
    ctx.rotate(a);
    ctx.shadowColor = '#ff5ce1';
    ctx.shadowBlur = 12;
    ctx.fillStyle = '#5c1048';
    ctx.strokeStyle = '#ff5ce1';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(16, 0);
    ctx.lineTo(-10, -11);
    ctx.lineTo(-5, 0);
    ctx.lineTo(-10, 11);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#ff5ce1';
    ctx.beginPath();
    ctx.arc(4, 0, 3.5, 0, TAU);
    ctx.fill();
    ctx.restore();
  }
}

function drawComets(ctx, state) {
  for (const c of state.comets) {
    for (let i = 0; i < c.trail.length; i++) {
      const t = c.trail[i];
      const f = (i + 1) / c.trail.length;
      ctx.globalAlpha = f * 0.5;
      ctx.fillStyle = '#9fd8ff';
      ctx.beginPath();
      ctx.arc(t.x, t.y, c.r * f * 0.9, 0, TAU);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.shadowColor = '#bfe6ff';
    ctx.shadowBlur = 16;
    ctx.fillStyle = '#eaf7ff';
    ctx.beginPath();
    ctx.arc(c.x, c.y, c.r, 0, TAU);
    ctx.fill();
    ctx.shadowBlur = 0;
  }
}

function drawShip(ctx, state) {
  const ship = state.ship;
  if (ship.invuln > 0 && Math.floor(state.time * 12) % 2 === 0) return; // mercy blink
  ctx.save();
  ctx.translate(ship.x, ship.y);
  ctx.rotate(ship.angle);
  if (ship.thrusting) {
    const fl = 14 + 6 * Math.sin(state.time * 40);
    const fg = ctx.createLinearGradient(-12, 0, -12 - fl, 0);
    fg.addColorStop(0, '#ffd23e');
    fg.addColorStop(1, 'rgba(255, 90, 40, 0)');
    ctx.fillStyle = fg;
    ctx.beginPath();
    ctx.moveTo(-12, -5);
    ctx.lineTo(-12 - fl, 0);
    ctx.lineTo(-12, 5);
    ctx.closePath();
    ctx.fill();
  }
  ctx.shadowColor = '#37e6ff';
  ctx.shadowBlur = 14;
  const hull = ctx.createLinearGradient(-16, 0, 18, 0);
  hull.addColorStop(0, '#1c4d6e');
  hull.addColorStop(0.6, '#37b6d8');
  hull.addColorStop(1, '#aef4ff');
  ctx.fillStyle = hull;
  ctx.beginPath();
  ctx.moveTo(18, 0);
  ctx.lineTo(-10, -11);
  ctx.lineTo(-16, -5);
  ctx.lineTo(-16, 5);
  ctx.lineTo(-10, 11);
  ctx.closePath();
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#06222e';
  ctx.beginPath();
  ctx.arc(4, 0, 4.5, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#d8fbff';
  ctx.beginPath();
  ctx.arc(5, -1, 2, 0, TAU);
  ctx.fill();
  // Magnet claws.
  ctx.strokeStyle = '#ffd23e';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(8, -9);
  ctx.lineTo(14, -14);
  ctx.moveTo(8, 9);
  ctx.lineTo(14, 14);
  ctx.stroke();
  ctx.restore();
  // Pulse cooldown ring around the ship.
  if (state.pulse.cool > 0) {
    const f = 1 - state.pulse.cool / PULSE.cooldown;
    ctx.strokeStyle = 'rgba(255, 210, 62, 0.7)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(ship.x, ship.y, SHIP.radius + 9, -Math.PI / 2, -Math.PI / 2 + f * TAU);
    ctx.stroke();
  }
}

function drawParticles(ctx, state) {
  for (const p of state.particles) {
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size, 0, TAU);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawRings(ctx, state) {
  for (const r of state.rings) {
    const f = 1 - r.life / r.maxLife;
    ctx.globalAlpha = (1 - f) * 0.9;
    ctx.strokeStyle = '#37e6ff';
    ctx.lineWidth = 4 * (1 - f) + 1;
    ctx.beginPath();
    ctx.arc(r.x, r.y, r.r, 0, TAU);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

function drawHud(ctx, state, screen) {
  ctx.save();
  ctx.textBaseline = 'top';
  // Wave, top-left.
  ctx.fillStyle = '#9fd8ff';
  ctx.font = '700 22px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(`WAVE ${state.wave}`, 24, 18);
  ctx.fillStyle = 'rgba(160, 200, 255, 0.75)';
  ctx.font = '500 14px "Segoe UI", system-ui, sans-serif';
  ctx.fillText(`${state.collected} / ${state.target} salvage`, 24, 46);
  // Score, top-centre.
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 34px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(String(state.score).padStart(6, '0'), FIELD.width / 2, 12);
  // Combo under the score.
  if (state.combo > 1) {
    ctx.fillStyle = '#ffd23e';
    ctx.font = '800 18px "Segoe UI", system-ui, sans-serif';
    ctx.fillText(`COMBO x${state.combo}`, FIELD.width / 2, 50);
    ctx.fillStyle = 'rgba(255, 210, 62, 0.35)';
    ctx.fillRect(FIELD.width / 2 - 50, 72, 100, 4);
    ctx.fillStyle = '#ffd23e';
    ctx.fillRect(FIELD.width / 2 - 50, 72, 100 * (state.comboTimer / COMBO.window), 4);
  }
  // Lives, top-right hearts.
  ctx.textAlign = 'right';
  for (let i = 0; i < 3; i++) {
    const x = FIELD.width - 30 - i * 34;
    const y = 30;
    ctx.fillStyle = i < state.lives ? '#ff5c6e' : 'rgba(255, 92, 110, 0.22)';
    ctx.beginPath();
    ctx.moveTo(x, y + 8);
    ctx.bezierCurveTo(x - 11, y - 2, x - 6, y - 12, x, y - 5);
    ctx.bezierCurveTo(x + 6, y - 12, x + 11, y - 2, x, y + 8);
    ctx.fill();
  }
  ctx.fillStyle = 'rgba(160, 200, 255, 0.75)';
  ctx.font = '500 14px "Segoe UI", system-ui, sans-serif';
  ctx.fillText('LIVES', FIELD.width - 24, 52);
  // Pulse hint, bottom-left.
  if (screen === 'play') {
    ctx.textAlign = 'left';
    ctx.fillStyle = state.pulse.cool <= 0 ? '#37e6ff' : 'rgba(120, 180, 220, 0.55)';
    ctx.font = '600 14px "Segoe UI", system-ui, sans-serif';
    ctx.fillText(
      state.pulse.cool <= 0 ? 'SPACE / CLICK — magnet pulse ready' : 'magnet pulse recharging…',
      24, FIELD.height - 28,
    );
  }
  ctx.restore();
}

function drawBanner(ctx, state) {
  const a = Math.min(1, state.banner.t);
  ctx.save();
  ctx.globalAlpha = Math.min(1, a * 2);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 54px "Segoe UI", system-ui, sans-serif';
  ctx.shadowColor = '#37e6ff';
  ctx.shadowBlur = 24;
  ctx.fillText(state.banner.text, FIELD.width / 2, FIELD.height / 2 - 90);
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#cfe8ff';
  ctx.font = '500 20px "Segoe UI", system-ui, sans-serif';
  ctx.fillText(state.banner.sub, FIELD.width / 2, FIELD.height / 2 - 48);
  ctx.restore();
}

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = 'rgba(4, 10, 26, 0.72)';
  ctx.strokeStyle = 'rgba(120, 200, 255, 0.35)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 14);
  ctx.fill();
  ctx.stroke();
}

function drawTitle(ctx, state, best) {
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  panel(ctx, FIELD.width / 2 - 380, 130, 760, 420);
  ctx.fillStyle = '#37e6ff';
  ctx.font = '800 76px "Segoe UI", system-ui, sans-serif';
  ctx.shadowColor = '#37e6ff';
  ctx.shadowBlur = 30;
  ctx.fillText('JUNK ORBIT', FIELD.width / 2, 205);
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#ffd23e';
  ctx.font = '700 30px "Segoe UI", system-ui, sans-serif';
  ctx.fillText('— SALVAGE RUN —', FIELD.width / 2, 262);
  ctx.fillStyle = '#d8ecff';
  ctx.font = '500 19px "Segoe UI", system-ui, sans-serif';
  ctx.fillText('Ride the gravity well. Bank the salvage. Dodge the red.', FIELD.width / 2, 316);
  ctx.fillText('WASD / arrows to thrust · SPACE or click to fire the magnet pulse', FIELD.width / 2, 348);
  ctx.fillText('P pause · M mute · R restart', FIELD.width / 2, 380);
  ctx.fillStyle = '#9fd8ff';
  ctx.font = '600 20px "Segoe UI", system-ui, sans-serif';
  ctx.fillText(best > 0 ? `BEST ${String(best).padStart(6, '0')}` : 'No salvage banked yet — the belt is yours', FIELD.width / 2, 430);
  const blink = 0.6 + 0.4 * Math.sin(state.time * 4);
  ctx.globalAlpha = blink;
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 26px "Segoe UI", system-ui, sans-serif';
  ctx.fillText('PRESS ENTER OR CLICK TO LAUNCH', FIELD.width / 2, 500);
  ctx.restore();
}

function drawPause(ctx) {
  ctx.save();
  ctx.fillStyle = 'rgba(4, 10, 26, 0.6)';
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 54px "Segoe UI", system-ui, sans-serif';
  ctx.fillText('PAUSED', FIELD.width / 2, FIELD.height / 2 - 20);
  ctx.fillStyle = '#cfe8ff';
  ctx.font = '500 20px "Segoe UI", system-ui, sans-serif';
  ctx.fillText('Press P to keep flying', FIELD.width / 2, FIELD.height / 2 + 30);
  ctx.restore();
}

function drawGameOver(ctx, state, best) {
  ctx.save();
  ctx.fillStyle = 'rgba(10, 4, 14, 0.62)';
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  panel(ctx, FIELD.width / 2 - 360, 150, 720, 400);
  ctx.fillStyle = '#ff5c6e';
  ctx.font = '800 64px "Segoe UI", system-ui, sans-serif';
  ctx.shadowColor = '#ff2e1f';
  ctx.shadowBlur = 24;
  ctx.fillText('GAME OVER', FIELD.width / 2, 215);
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 44px "Segoe UI", system-ui, sans-serif';
  ctx.fillText(`FINAL SCORE  ${String(state.score).padStart(6, '0')}`, FIELD.width / 2, 295);
  ctx.fillStyle = '#ffd23e';
  ctx.font = '700 22px "Segoe UI", system-ui, sans-serif';
  ctx.fillText(
    state.score >= best && state.score > 0 ? 'NEW BEST — the belt remembers you' : `BEST  ${String(best).padStart(6, '0')}`,
    FIELD.width / 2, 348,
  );
  ctx.fillStyle = '#cfe8ff';
  ctx.font = '500 20px "Segoe UI", system-ui, sans-serif';
  ctx.fillText(
    `reached wave ${state.wave} · ${state.stats.pickups} shards banked · ${state.stats.dronesFried} drones fried`,
    FIELD.width / 2, 392,
  );
  const blink = 0.6 + 0.4 * Math.sin(state.time * 4);
  ctx.globalAlpha = blink;
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 24px "Segoe UI", system-ui, sans-serif';
  ctx.fillText('PRESS R TO FLY AGAIN', FIELD.width / 2, 490);
  ctx.restore();
}
