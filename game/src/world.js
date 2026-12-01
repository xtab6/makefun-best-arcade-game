// JUNK ORBIT — the world: pure state plus a fixed-step simulation. No DOM, no
// audio, no wall clock in here, so the screenshot autopilot can clone a world
// and play it forward, and the same seed always replays the same game.
//
// The field is a ring station around the planet Vesta-9. The salvage skiff
// rides the gravity well: shards drift on orbits, mines tumble through the
// belt, hunter drones wake from wave 3, comets cross from wave 4. Touch a
// shard and it banks; touch anything red and it costs a life.

import {
  FIELD, PLANET, SHIP, STEP, SHARD, MINE, DRONE, COMET, PULSE, COMBO,
  waveTarget, waveBonus,
} from './config.js';
import { makeRng, rngNext, rngRange, rngInt, rngWeighted, rngAngle } from './random.js';

export { STEP };
export const EVENT_OVER = 1;
export const EVENT_WAVE = 2;
export const EVENT_HIT = 4;
export const EVENT_PICKUP = 8;

export const SHARD_COLORS = ['#37e6ff', '#ffd23e', '#ff5ce1'];
const TAU = Math.PI * 2;

/** A fresh world for `seed`. Everything the sim needs lives in the state. */
export function createWorld(seed) {
  const rng = makeRng(seed);
  const state = {
    seed,
    rng,
    time: 0,
    wave: 1,
    score: 0,
    combo: 1,
    comboTimer: 0,
    lives: 3,
    collected: 0,
    target: waveTarget(1),
    over: false,
    ship: { x: 640, y: 120, vx: 120, vy: 0, angle: 0, invuln: 0, thrusting: false },
    shards: [],
    mines: [],
    drones: [],
    comets: [],
    particles: [],
    rings: [],
    shake: 0,
    flash: 0,
    banner: { text: '', sub: '', t: 0 },
    pulse: { cool: 0, active: 0 },
    spawn: { shard: 0, mine: 0, drone: 0, comet: 0 },
    stats: { pickups: 0, dronesFried: 0, hits: 0 },
    stars: [],
    nebula: [],
    craters: [],
  };
  // Fixed sky: three parallax star layers and four nebula blobs, all seeded.
  for (let layer = 0; layer < 3; layer++) {
    const count = [90, 60, 36][layer];
    for (let i = 0; i < count; i++) {
      state.stars.push({
        x: rngNext(rng) * FIELD.width,
        y: rngNext(rng) * FIELD.height,
        layer,
        size: rngRange(rng, 0.6, 1.8 + layer * 0.5),
        tw: rngRange(rng, 0, TAU),
      });
    }
  }
  const nebulaColors = ['#1d3a6e', '#4b2166', '#0d4a4a', '#5c2a1e'];
  for (let i = 0; i < 4; i++) {
    state.nebula.push({
      x: rngRange(rng, 80, FIELD.width - 80),
      y: rngRange(rng, 60, FIELD.height - 60),
      r: rngRange(rng, 180, 320),
      color: nebulaColors[i % nebulaColors.length],
    });
  }
  for (let i = 0; i < 9; i++) {
    const a = rngAngle(rng);
    const d = rngRange(rng, 8, PLANET.radius - 12);
    state.craters.push({
      x: Math.cos(a) * d,
      y: Math.sin(a) * d,
      r: rngRange(rng, 4, 11),
    });
  }
  for (let i = 0; i < SHARD.baseCount + SHARD.perWave; i++) spawnShard(state, true);
  for (let i = 0; i < MINE.baseCount + 1; i++) spawnMine(state, true);
  state.banner = { text: 'WAVE 1', sub: 'collect the salvage — mind the mines', t: 3 };
  return state;
}

/** Orbital speed for a circular orbit at radius r. */
function orbitSpeed(r) {
  return Math.sqrt(PLANET.gravity / r);
}

function spawnShard(state, anywhere) {
  const rng = state.rng;
  const radius = rngRange(rng, SHARD.orbitMin, SHARD.orbitMax);
  const angle = rngAngle(rng);
  const x = PLANET.x + Math.cos(angle) * radius;
  const y = PLANET.y + Math.sin(angle) * radius;
  const speed = orbitSpeed(radius) * rngRange(rng, 0.92, 1.08);
  const tier = rngWeighted(rng, [0, 1, 2], SHARD.weights);
  state.shards.push({
    x, y,
    vx: -Math.sin(angle) * speed,
    vy: Math.cos(angle) * speed,
    tier,
    r: SHARD.radius + tier * 2,
    spin: rngAngle(rng),
    spinSpeed: rngRange(rng, -1.6, 1.6),
  });
  void anywhere;
}

function spawnMine(state, anywhere) {
  const rng = state.rng;
  const radius = rngRange(rng, SHARD.orbitMin + 20, SHARD.orbitMax + 40);
  const angle = rngAngle(rng);
  const x = PLANET.x + Math.cos(angle) * radius;
  const y = PLANET.y + Math.sin(angle) * radius;
  const speed = orbitSpeed(radius) * rngRange(rng, 0.6, 0.9);
  state.mines.push({
    x, y,
    vx: -Math.sin(angle) * speed + rngRange(rng, -MINE.drift, MINE.drift),
    vy: Math.cos(angle) * speed + rngRange(rng, -MINE.drift, MINE.drift),
    r: MINE.radius,
    pulse: rngAngle(rng),
  });
  void anywhere;
}

function spawnDrone(state) {
  const rng = state.rng;
  const edge = rngInt(rng, 0, 3);
  let x, y;
  if (edge === 0) { x = rngRange(rng, 0, FIELD.width); y = -20; }
  else if (edge === 1) { x = rngRange(rng, 0, FIELD.width); y = FIELD.height + 20; }
  else if (edge === 2) { x = -20; y = rngRange(rng, 0, FIELD.height); }
  else { x = FIELD.width + 20; y = rngRange(rng, 0, FIELD.height); }
  state.drones.push({ x, y, vx: 0, vy: 0, r: DRONE.radius, cool: rngRange(rng, 0, 1) });
}

function spawnComet(state) {
  const rng = state.rng;
  const angle = rngAngle(rng);
  const x = PLANET.x + Math.cos(angle) * (FIELD.width * 0.62);
  const y = PLANET.y + Math.sin(angle) * (FIELD.width * 0.62);
  const toward = Math.atan2(PLANET.y - y, PLANET.x - x) + rngRange(rng, -0.35, 0.35);
  state.comets.push({
    x, y,
    vx: Math.cos(toward) * COMET.speed,
    vy: Math.sin(toward) * COMET.speed,
    r: COMET.radius,
    trail: [],
  });
}

function burst(state, x, y, color, count, speed) {
  for (let i = 0; i < count; i++) {
    const a = rngAngle(state.rng);
    const s = rngRange(state.rng, speed * 0.3, speed);
    state.particles.push({
      x, y,
      vx: Math.cos(a) * s,
      vy: Math.sin(a) * s,
      life: rngRange(state.rng, 0.35, 0.8),
      maxLife: 0.8,
      size: rngRange(state.rng, 1.5, 3.5),
      color,
    });
  }
}

function applyGravity(body, dt) {
  const dx = PLANET.x - body.x;
  const dy = PLANET.y - body.y;
  const d2 = dx * dx + dy * dy;
  const d = Math.sqrt(d2) || 1;
  const a = Math.min(PLANET.gravity / d2, PLANET.gravityCap);
  body.vx += (dx / d) * a * dt;
  body.vy += (dy / d) * a * dt;
}

function bounceWalls(body, r, damp) {
  if (body.x < r) { body.x = r; body.vx = Math.abs(body.vx) * damp; }
  if (body.x > FIELD.width - r) { body.x = FIELD.width - r; body.vx = -Math.abs(body.vx) * damp; }
  if (body.y < r) { body.y = r; body.vy = Math.abs(body.vy) * damp; }
  if (body.y > FIELD.height - r) { body.y = FIELD.height - r; body.vy = -Math.abs(body.vy) * damp; }
}

function respawnShip(state) {
  const rng = state.rng;
  const angle = rngAngle(rng);
  const r = SHIP.respawnOrbit;
  const x = PLANET.x + Math.cos(angle) * r;
  const y = PLANET.y + Math.sin(angle) * r;
  const speed = orbitSpeed(r);
  state.ship.x = x;
  state.ship.y = y;
  state.ship.vx = -Math.sin(angle) * speed;
  state.ship.vy = Math.cos(angle) * speed;
  state.ship.invuln = SHIP.invuln;
}

function damageShip(state) {
  const ship = state.ship;
  if (ship.invuln > 0 || state.over) return 0;
  state.lives -= 1;
  state.stats.hits += 1;
  state.combo = 1;
  state.comboTimer = 0;
  state.shake = 16;
  state.flash = 1;
  burst(state, ship.x, ship.y, '#ff5340', 26, 260);
  burst(state, ship.x, ship.y, '#ffd23e', 14, 180);
  if (state.lives <= 0) {
    state.over = true;
    return EVENT_OVER | EVENT_HIT;
  }
  respawnShip(state);
  return EVENT_HIT;
}

/**
 * One fixed step. `input` is { tx, ty, pulse } — thrust vector components in
 * [-1, 1] and a magnet-pulse request. Returns an event bitmask.
 */
export function stepWorld(state, input, dt = STEP) {
  if (state.over) return 0;
  let events = 0;
  const rng = state.rng;
  const ship = state.ship;
  state.time += dt;

  // --- ship ---
  const mag = Math.hypot(input.tx, input.ty);
  ship.thrusting = mag > 0.15;
  if (ship.thrusting) {
    const nx = input.tx / (mag || 1);
    const ny = input.ty / (mag || 1);
    ship.vx += nx * SHIP.thrust * dt;
    ship.vy += ny * SHIP.thrust * dt;
    const want = Math.atan2(ship.vy, ship.vx);
    let diff = want - ship.angle;
    while (diff > Math.PI) diff -= TAU;
    while (diff < -Math.PI) diff += TAU;
    ship.angle += diff * Math.min(1, dt * 10);
    if (rngNext(rng) < 0.6) {
      state.particles.push({
        x: ship.x - Math.cos(ship.angle) * 16 + rngRange(rng, -3, 3),
        y: ship.y - Math.sin(ship.angle) * 16 + rngRange(rng, -3, 3),
        vx: -Math.cos(ship.angle) * 60 + rngRange(rng, -15, 15),
        vy: -Math.sin(ship.angle) * 60 + rngRange(rng, -15, 15),
        life: 0.3, maxLife: 0.3, size: rngRange(rng, 1.5, 3), color: '#ff9a3d',
      });
    }
  }
  applyGravity(ship, dt);
  const drag = Math.exp(-SHIP.drag * dt);
  ship.vx *= drag;
  ship.vy *= drag;
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > SHIP.maxSpeed) {
    ship.vx = (ship.vx / speed) * SHIP.maxSpeed;
    ship.vy = (ship.vy / speed) * SHIP.maxSpeed;
  }
  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;
  bounceWalls(ship, SHIP.radius, 0.6);
  if (ship.invuln > 0) ship.invuln -= dt;

  // Planet crash: the one unforgiving rock in the belt.
  const pdx = PLANET.x - ship.x;
  const pdy = PLANET.y - ship.y;
  const pd = Math.hypot(pdx, pdy);
  if (pd < PLANET.radius + SHIP.radius) {
    events |= damageShip(state);
    if (state.over) return events;
  }

  // --- magnet pulse ---
  if (input.pulse && state.pulse.cool <= 0) {
    state.pulse.cool = PULSE.cooldown;
    state.pulse.active = PULSE.activeTime;
    state.rings.push({ x: ship.x, y: ship.y, r: 20, life: PULSE.activeTime, maxLife: PULSE.activeTime });
  }
  if (state.pulse.cool > 0) state.pulse.cool -= dt;
  if (state.pulse.active > 0) {
    state.pulse.active -= dt;
    for (const shard of state.shards) {
      const dx = ship.x - shard.x;
      const dy = ship.y - shard.y;
      const d = Math.hypot(dx, dy) || 1;
      if (d < PULSE.pullRadius) {
        shard.vx += (dx / d) * PULSE.pullAccel * dt;
        shard.vy += (dy / d) * PULSE.pullAccel * dt;
      }
    }
    for (let i = state.drones.length - 1; i >= 0; i--) {
      const drone = state.drones[i];
      if (Math.hypot(drone.x - ship.x, drone.y - ship.y) < PULSE.killRadius) {
        burst(state, drone.x, drone.y, '#ff5ce1', 18, 220);
        state.drones.splice(i, 1);
        state.score += DRONE.killScore * state.combo;
        state.stats.dronesFried += 1;
      }
    }
  }

  // --- shards ---
  for (let i = state.shards.length - 1; i >= 0; i--) {
    const shard = state.shards[i];
    applyGravity(shard, dt);
    shard.x += shard.vx * dt;
    shard.y += shard.vy * dt;
    shard.spin += shard.spinSpeed * dt;
    const d = Math.hypot(shard.x - ship.x, shard.y - ship.y);
    if (d < SHIP.radius + shard.r + 2) {
      const value = SHARD.values[shard.tier] * state.combo;
      state.score += value;
      state.collected += 1;
      state.stats.pickups += 1;
      state.combo = Math.min(COMBO.max, state.combo + 1);
      state.comboTimer = COMBO.window;
      burst(state, shard.x, shard.y, SHARD_COLORS[shard.tier], 10, 160);
      state.shards.splice(i, 1);
      events |= EVENT_PICKUP;
      continue;
    }
    if (shard.x < -80 || shard.x > FIELD.width + 80 || shard.y < -80 || shard.y > FIELD.height + 80) {
      state.shards.splice(i, 1);
    }
  }

  // --- mines ---
  for (const mine of state.mines) {
    applyGravity(mine, dt);
    mine.x += mine.vx * dt;
    mine.y += mine.vy * dt;
    mine.pulse += dt * 3;
    bounceWalls(mine, mine.r, 0.8);
    if (Math.hypot(mine.x - ship.x, mine.y - ship.y) < SHIP.radius + mine.r - 2) {
      events |= damageShip(state);
      if (state.over) return events;
      mine.x = -9999; // spent mine drifts out with the blast
      mine.y = -9999;
    }
  }
  state.mines = state.mines.filter((m) => m.x > -100);

  // --- drones ---
  for (let i = state.drones.length - 1; i >= 0; i--) {
    const drone = state.drones[i];
    const dx = ship.x - drone.x;
    const dy = ship.y - drone.y;
    const d = Math.hypot(dx, dy) || 1;
    const want = Math.min(DRONE.speed + state.wave * DRONE.speedPerWave, DRONE.maxSpeed);
    drone.vx += (dx / d) * want * 1.6 * dt;
    drone.vy += (dy / d) * want * 1.6 * dt;
    const ds = Math.hypot(drone.vx, drone.vy);
    if (ds > want) { drone.vx = (drone.vx / ds) * want; drone.vy = (drone.vy / ds) * want; }
    drone.x += drone.vx * dt;
    drone.y += drone.vy * dt;
    if (Math.hypot(drone.x - ship.x, drone.y - ship.y) < SHIP.radius + drone.r - 2) {
      events |= damageShip(state);
      if (state.over) return events;
      state.drones.splice(i, 1);
    }
  }

  // --- comets ---
  for (let i = state.comets.length - 1; i >= 0; i--) {
    const comet = state.comets[i];
    comet.x += comet.vx * dt;
    comet.y += comet.vy * dt;
    comet.trail.push({ x: comet.x, y: comet.y });
    if (comet.trail.length > 14) comet.trail.shift();
    if (Math.hypot(comet.x - ship.x, comet.y - ship.y) < SHIP.radius + comet.r - 2) {
      events |= damageShip(state);
      if (state.over) return events;
      state.comets.splice(i, 1);
      continue;
    }
    if (comet.x < -120 || comet.x > FIELD.width + 120 || comet.y < -120 || comet.y > FIELD.height + 120) {
      state.comets.splice(i, 1);
    }
  }

  // --- spawns ---
  const wantShards = Math.min(SHARD.baseCount + state.wave * SHARD.perWave, SHARD.maxCount);
  state.spawn.shard -= dt;
  if (state.shards.length < wantShards && state.spawn.shard <= 0) {
    spawnShard(state, false);
    state.spawn.shard = 0.5;
  }
  const wantMines = Math.min(MINE.baseCount + state.wave, 10);
  state.spawn.mine -= dt;
  if (state.mines.length < wantMines && state.spawn.mine <= 0) {
    spawnMine(state, false);
    state.spawn.mine = Math.max(6 - state.wave * 0.4, 2.5);
  }
  if (state.wave >= DRONE.firstWave) {
    const wantDrones = Math.min(state.wave - DRONE.firstWave + 1, 4);
    state.spawn.drone -= dt;
    if (state.drones.length < wantDrones && state.spawn.drone <= 0) {
      spawnDrone(state);
      state.spawn.drone = 7;
    }
  }
  if (state.wave >= COMET.firstWave) {
    state.spawn.comet -= dt;
    if (state.comets.length < 2 && state.spawn.comet <= 0) {
      spawnComet(state);
      state.spawn.comet = 9;
    }
  }

  // --- wave clear ---
  if (state.collected >= state.target) {
    state.wave += 1;
    state.score += waveBonus(state.wave);
    state.collected = 0;
    state.target = waveTarget(state.wave);
    state.banner = {
      text: `WAVE ${state.wave}`,
      sub: state.wave === DRONE.firstWave
        ? 'hunter drones online — fry them with your pulse'
        : state.wave === COMET.firstWave
          ? 'comets crossing the belt — keep moving'
          : 'the belt thickens — keep salvaging',
      t: 2.6,
    };
    for (let i = 0; i < 6; i++) spawnShard(state, false);
    events |= EVENT_WAVE;
  }

  // --- timers, particles, rings ---
  if (state.comboTimer > 0) {
    state.comboTimer -= dt;
    if (state.comboTimer <= 0) state.combo = 1;
  }
  if (state.banner.t > 0) state.banner.t -= dt;
  if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 34);
  if (state.flash > 0) state.flash = Math.max(0, state.flash - dt * 1.8);
  for (let i = state.particles.length - 1; i >= 0; i--) {
    const p = state.particles[i];
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vx *= 0.98;
    p.vy *= 0.98;
    p.life -= dt;
    if (p.life <= 0) state.particles.splice(i, 1);
  }
  for (let i = state.rings.length - 1; i >= 0; i--) {
    const r = state.rings[i];
    r.life -= dt;
    r.r += dt * 420;
    if (r.life <= 0) state.rings.splice(i, 1);
  }
  return events;
}

/** Reset a world to a fresh run of the same seed (restart after game over). */
export function resetWorld(state) {
  const fresh = createWorld(state.seed);
  for (const key of Object.keys(fresh)) state[key] = fresh[key];
}
