// JUNK ORBIT — Salvage Run: the entry point. A fixed-step loop drives the
// world, the renderer draws it, and the screens (title / play / pause /
// game over) are states of one machine. With ?shot=start|play|late|end the
// game instead stages one deterministic scene and draws a single frame —
// that is how the screenshots are taken, from the game's own code.
//
// Best score lives in localStorage; a fresh browser starts at 0.

import { FIELD, STEP } from './config.js';
import { createWorld, stepWorld, resetWorld, EVENT_OVER, EVENT_WAVE, EVENT_HIT, EVENT_PICKUP } from './world.js';
import { render } from './render.js';
import { createInput, thrustVector, wasPressed, clearPressed } from './input.js';
import { stageShot } from './shots.js';
import {
  unlockAudio, toggleMute, sfxPickup, sfxHit, sfxPulse, sfxWave, sfxClick,
} from './audio.js';

const BEST_KEY = 'junk-orbit-best';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') || '1') >>> 0 || 1;
const shotName = params.get('shot');

let best = 0;
try {
  best = Number(localStorage.getItem(BEST_KEY) || '0') || 0;
} catch {
  best = 0;
}

const world = createWorld(seed);
const input = createInput(canvas);

let screen = 'title';
let accumulator = 0;
let lastTime = 0;
let frames = 0;

function saveBest() {
  if (world.score > best) {
    best = world.score;
    try {
      localStorage.setItem(BEST_KEY, String(best));
    } catch {
      // A browser that refuses storage still shows the score.
    }
  }
}

function announce(text) {
  if (statusEl) statusEl.textContent = text;
}

/** One fixed step, with sound and announcements on the events it returns. */
function step(inputVec) {
  const events = stepWorld(world, inputVec);
  if (events & EVENT_PICKUP) sfxPickup(world.combo);
  if (events & EVENT_HIT) {
    sfxHit();
    announce(`Hit! ${world.lives} lives left.`);
  }
  if (events & EVENT_WAVE) {
    sfxWave();
    announce(`Wave ${world.wave} — ${world.target} salvage to clear.`);
  }
  if (events & EVENT_OVER) {
    saveBest();
    screen = 'over';
    announce(`Game over. Final score ${world.score}.`);
  }
  return events;
}

function frame(now) {
  requestAnimationFrame(frame);
  if (lastTime === 0) lastTime = now;
  let dt = (now - lastTime) / 1000;
  lastTime = now;
  if (dt > 0.25) dt = 0.25;

  if (wasPressed(input, 'mute')) toggleMute();

  if (screen === 'title') {
    if (wasPressed(input, 'start')) {
      unlockAudio();
      sfxClick();
      screen = 'play';
      clearPressed(input);
      announce(`Wave 1 — collect ${world.target} salvage.`);
    }
    // The title drifts: the belt keeps turning behind the panel.
    stepWorld(world, { tx: 0, ty: 0, pulse: false });
    render(ctx, world, 'title', best);
    return;
  }

  if (screen === 'over') {
    if (wasPressed(input, 'restart') || wasPressed(input, 'start')) {
      resetWorld(world);
      screen = 'play';
      clearPressed(input);
      announce(`Wave 1 — collect ${world.target} salvage.`);
    }
    render(ctx, world, 'over', best);
    return;
  }

  if (screen === 'pause') {
    if (wasPressed(input, 'pause') || wasPressed(input, 'start')) {
      screen = 'play';
      clearPressed(input);
    }
    render(ctx, world, 'pause', best);
    return;
  }

  // Play.
  if (wasPressed(input, 'pause')) {
    screen = 'pause';
    clearPressed(input);
    render(ctx, world, 'pause', best);
    return;
  }
  const vec = thrustVector(input, world.ship.x, world.ship.y);
  const pulse = wasPressed(input, 'pulse');
  if (pulse && world.pulse.cool <= 0) sfxPulse();
  accumulator += dt;
  // The pulse is edge-triggered: only the first sub-step of the frame fires it.
  let pulseLeft = pulse;
  while (accumulator >= STEP) {
    step({ tx: vec.tx, ty: vec.ty, pulse: pulseLeft });
    pulseLeft = false;
    accumulator -= STEP;
    frames++;
    if (screen !== 'play') break;
  }
  render(ctx, world, 'play', best);
}

// --- screenshot mode: stage one scene, draw one frame, stop. ---
if (shotName) {
  screen = stageShot(shotName, world, stepWorld);
  if (screen === 'over') saveBest();
  render(ctx, world, screen, best);
  document.title = `JUNK ORBIT — shot ${shotName}`;
  window.__shotDone = true;
} else {
  requestAnimationFrame(frame);
}

// Exposed for playtests: the world, the screen, and a way to drive it.
window.__game = {
  world,
  get screen() { return screen; },
  get best() { return best; },
  start() {
    if (screen === 'title') {
      unlockAudio();
      screen = 'play';
    }
  },
  stepN(n, vec = { tx: 0, ty: 0, pulse: false }) {
    for (let i = 0; i < n; i++) {
      step(vec);
      if (screen !== 'play') break;
    }
    render(ctx, world, screen, best);
    return { score: world.score, lives: world.lives, wave: world.wave, over: world.over };
  },
};
