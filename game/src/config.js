// JUNK ORBIT — Salvage Run: tuning constants. One place for every number the
// world, the renderer and the screenshot autopilot agree on.
export const FIELD = { width: 1280, height: 720 };

export const PLANET = {
  x: 640,
  y: 360,
  radius: 64,
  /** Gravity constant: accel = G / d^2, capped (see world.js). */
  gravity: 2900000,
  gravityCap: 320,
  ringTilt: -0.42,
  ringInner: 92,
  ringOuter: 150,
};

export const SHIP = {
  radius: 14,
  thrust: 430,
  drag: 0.45,
  maxSpeed: 360,
  /** Seconds of mercy after a hit. */
  invuln: 2.5,
  /** Respawn orbit radius after a hit. */
  respawnOrbit: 235,
};

export const STEP = 1 / 60;

export const SHARD = {
  radius: 9,
  /** How many shards the field tries to hold: base + per-wave. */
  baseCount: 10,
  perWave: 2,
  maxCount: 26,
  /** Orbit band the shards drift on. */
  orbitMin: 165,
  orbitMax: 335,
  /** Points by tier: 0 common, 1 rare, 2 epic. */
  values: [10, 25, 50],
  /** Spawn weights by tier. */
  weights: [0.72, 0.21, 0.07],
};

export const MINE = {
  radius: 13,
  /** One more mine per wave, from this base. */
  baseCount: 2,
  drift: 26,
};

export const DRONE = {
  radius: 12,
  /** First wave with drones. */
  firstWave: 3,
  speed: 150,
  speedPerWave: 9,
  maxSpeed: 265,
  /** Score for frying one with the magnet pulse. */
  killScore: 25,
};

export const COMET = {
  radius: 10,
  firstWave: 4,
  speed: 380,
};

export const PULSE = {
  /** Shards inside this radius get yanked toward the ship. */
  pullRadius: 260,
  pullAccel: 950,
  /** Drones inside this radius get fried. */
  killRadius: 135,
  cooldown: 2.5,
  activeTime: 0.6,
};

export const COMBO = {
  max: 5,
  /** Seconds between pickups before the combo cools off. */
  window: 4,
};

export function waveTarget(wave) {
  return 18 + wave * 4;
}

export function waveBonus(wave) {
  return 50 * wave;
}
