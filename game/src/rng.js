// Seeded randomness for When the Mountain Calls.
// One seed string decides the whole pass: region shapes, the quest, where the
// clue stone stands, which gear waits where. Same seed, same mountain, every
// time — that is what makes a run shareable and a screenshot honest.

/** Hash a seed string (or number) into a 32-bit integer. */
export function hashSeed(seed) {
  const text = String(seed);
  let h = 2166136261 >>> 0;
  for (let i = 0; i < text.length; i += 1) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/**
 * A small deterministic generator (mulberry32). `fork(label)` derives an
 * independent stream so, say, enemy placement never shifts when worldgen
 * draws one more number than it used to.
 */
export class Rng {
  constructor(seed) {
    this.state = hashSeed(seed) || 1;
    this.seedLabel = String(seed);
  }

  next() {
    this.state = (this.state + 0x6d2b79f5) >>> 0;
    let t = this.state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  /** Integer in [low, high], both ends included. */
  int(low, high) {
    return low + Math.floor(this.next() * (high - low + 1));
  }

  chance(probability) {
    return this.next() < probability;
  }

  pick(list) {
    return list[Math.floor(this.next() * list.length)];
  }

  shuffle(list) {
    const copy = [...list];
    for (let i = copy.length - 1; i > 0; i -= 1) {
      const j = Math.floor(this.next() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  }

  fork(label) {
    return new Rng(`${this.seedLabel}::${label}`);
  }
}
