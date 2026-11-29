// Seeded random numbers for Tumbleworks: one tiny generator so staged
// screenshot scenes and level layouts play back exactly the same way
// from the same seed, while live play just seeds from the clock.
/** Mulberry32: a small, fast, deterministic PRNG. */
export function makeRng(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Pick a value in [min, max) from a seeded rng. */
export function range(rng, min, max) {
  return min + rng() * (max - min);
}

/** Pick one item from an array with a seeded rng. */
export function pick(rng, items) {
  return items[Math.floor(rng() * items.length) % items.length];
}
