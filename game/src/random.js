// Seeded randomness for JUNK ORBIT. Every draw goes through the world's own
// rng state, so a world built from one seed always plays the same way: the
// screenshots stage real games and the same seed always gives the same frame.

/** A mulberry32 generator object holding its state in `s`. */
export function makeRng(seed) {
  return { s: (seed >>> 0) || 0x9e3779b9 };
}

/** Next float in [0, 1). Mutates the generator. */
export function rngNext(rng) {
  rng.s = (rng.s + 0x6d2b79f5) >>> 0;
  let t = rng.s;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

/** Float in [min, max). */
export function rngRange(rng, min, max) {
  return min + (max - min) * rngNext(rng);
}

/** Integer in [min, max] inclusive. */
export function rngInt(rng, min, max) {
  return min + Math.floor(rngNext(rng) * (max - min + 1));
}

/** Pick one entry of `items` by its `weights` (same length, sum ~1). */
export function rngWeighted(rng, items, weights) {
  let roll = rngNext(rng);
  for (let i = 0; i < items.length; i++) {
    roll -= weights[i];
    if (roll <= 0 || i === items.length - 1) return items[i];
  }
  return items[items.length - 1];
}

/** An angle in [0, 2π). */
export function rngAngle(rng) {
  return rngNext(rng) * Math.PI * 2;
}
