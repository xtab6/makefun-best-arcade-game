// JUNK ORBIT — screenshot scenes. Each one plays the real rules forward from
// a fresh world for a fixed number of steps, steered by a simple autopilot,
// so the frame is what a short game really looks like and the same seed
// always gives the same frame. The game reads ?shot=start|play|late|end
// (&seed=1) and draws the staged scene once instead of starting the loop.
//
// The autopilot tries the nine thrust choices (eight directions plus none)
// over a short horizon on cloned worlds and keeps the one that stays alive
// longest and banks the most — a hurried pilot for the end scene looks only
// a moment ahead and gets caught out once the belt speeds up.

import { STEP, PLANET } from './config.js';
import { EVENT_OVER } from './world.js';

const START_SECONDS = 5;
const PLAY_SECONDS = 26;
const LATE_SECONDS = 80;
const END_LIMIT_SECONDS = 600;
const SAMPLE = 1 / 30;

const HORIZON_PLAY = 0.7;
const HORIZON_LATE = 0.7;
const HORIZON_END = 0.25;

const CHOICES = [
  { tx: 0, ty: 0 },
  { tx: 0, ty: -1 }, { tx: 0, ty: 1 }, { tx: -1, ty: 0 }, { tx: 1, ty: 0 },
  { tx: -0.707, ty: -0.707 }, { tx: 0.707, ty: -0.707 },
  { tx: -0.707, ty: 0.707 }, { tx: 0.707, ty: 0.707 },
];

/** Nearest hazard distance for the ship (mines, drones, comets, planet). */
function hazardDistance(state) {
  const ship = state.ship;
  let best = Infinity;
  const pd = Math.hypot(PLANET.x - ship.x, PLANET.y - ship.y) - PLANET.radius;
  best = Math.min(best, pd);
  for (const m of state.mines) best = Math.min(best, Math.hypot(m.x - ship.x, m.y - ship.y) - m.r);
  for (const d of state.drones) best = Math.min(best, Math.hypot(d.x - ship.x, d.y - ship.y) - d.r);
  for (const c of state.comets) best = Math.min(best, Math.hypot(c.x - ship.x, c.y - ship.y) - c.r);
  return best;
}

/** Nearest shard distance, for chasing. */
function shardDistance(state) {
  const ship = state.ship;
  let best = Infinity;
  for (const s of state.shards) best = Math.min(best, Math.hypot(s.x - ship.x, s.y - ship.y));
  return best;
}

function cloneState(state, stepWorld) {
  void stepWorld;
  return structuredClone(state);
}

/**
 * Pick a thrust choice: simulate each one forward `horizon` seconds on a
 * clone and score it — alive beats dead, banking beats idling, and a wide
 * berth from hazards beats a near miss.
 */
function autopilot(state, stepWorld, horizon) {
  let bestChoice = CHOICES[0];
  let bestScore = -Infinity;
  for (const choice of CHOICES) {
    const sim = cloneState(state, stepWorld);
    let score = 0;
    let alive = true;
    const steps = Math.ceil(horizon / SAMPLE);
    for (let i = 0; i < steps; i++) {
      // A step is 1/60; SAMPLE is 1/30, so two steps per sample.
      let events = 0;
      events |= stepWorld(sim, choice, STEP);
      events |= stepWorld(sim, choice, STEP);
      if (events & EVENT_OVER) { alive = false; break; }
    }
    if (!alive) {
      score = -10000;
    } else {
      score = sim.score * 10 - shardDistance(sim) * 0.5 + Math.min(hazardDistance(sim), 120);
    }
    if (score > bestScore) {
      bestScore = score;
      bestChoice = choice;
    }
  }
  return bestChoice;
}

/**
 * Set `world` to the named scene (start, play, late or end; any other name is
 * start) and return the screen to draw over it.
 */
export function stageShot(name, world, stepWorld) {
  if (name !== 'play' && name !== 'late' && name !== 'end') {
    // The title drift: the belt turns behind the panel, but the run has not
    // started — no hits, no banked score, three hearts on the line.
    world.ship.invuln = 999;
    for (let i = 0; i < START_SECONDS / STEP; i++) stepWorld(world, { tx: 0, ty: 0, pulse: false });
    world.ship.invuln = 0;
    world.score = 0;
    world.collected = 0;
    world.combo = 1;
    world.lives = 3;
    world.particles = [];
    return 'title';
  }
  const seconds = name === 'play' ? PLAY_SECONDS : name === 'late' ? LATE_SECONDS : END_LIMIT_SECONDS;
  const horizon = name === 'end' ? HORIZON_END : name === 'late' ? HORIZON_LATE : HORIZON_PLAY;
  for (let i = 0; i < seconds / STEP; i++) {
    // Re-pick the thrust twice a second; the pulse fires whenever it is ready
    // and a drone is close enough to fry.
    const choice = i % 30 === 0 ? autopilot(world, stepWorld, horizon) : world._lastChoice || CHOICES[0];
    world._lastChoice = choice;
    const nearDrone = world.drones.some((d) => Math.hypot(d.x - world.ship.x, d.y - world.ship.y) < 135);
    const events = stepWorld(world, { tx: choice.tx, ty: choice.ty, pulse: nearDrone });
    if (events & EVENT_OVER) break;
  }
  delete world._lastChoice;
  if (name === 'end' && world.over) {
    // Let the death flash settle so the game-over panel reads cleanly.
    world.flash = 0.3;
    world.shake = 0;
  }
  return world.over ? 'over' : 'play';
}
