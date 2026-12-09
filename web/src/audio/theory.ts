/**
 * The music theory behind the ambience, as pure functions so it can be tested without
 * audio. Everything is in MIDI note numbers (60 = middle C, +1 = one semitone).
 *
 * The piece is in D Dorian: a minor scale with a raised sixth (B natural), which keeps
 * it calm but hopeful, without the darker notes of a plain minor key. It's all the
 * white keys from D to D.
 */

export const D = 62;
export const DORIAN_STEPS = [0, 2, 3, 5, 7, 9, 10] as const; // D E F G A B C

export function midiToFreq(midi: number): number {
  return 440 * 2 ** ((midi - 69) / 12);
}

export const pitchClass = (midi: number) => ((midi % 12) + 12) % 12;

/** Every note of D Dorian between low and high (inclusive), ascending. */
export function scaleNotes(low: number, high: number, root = D): number[] {
  const classes = new Set(DORIAN_STEPS.map((s) => pitchClass(root + s)));
  const notes: number[] = [];
  for (let m = low; m <= high; m++) if (classes.has(pitchClass(m))) notes.push(m);
  return notes;
}

export interface Chord {
  name: string;
  bass: number;
  pad: number[];
}

/**
 * Two bars each: i - IV - v - IV. The major IV chord (G, with its B natural) is the sound
 * that makes Dorian Dorian. Sparse three-note voicings share notes with their neighbors,
 * so the harmony drifts, like a piano playing a few notes at a time.
 */
export const PROGRESSION: readonly Chord[] = [
  { name: "Dm9", bass: 38, pad: [65, 69, 76] }, // D: F A E
  { name: "G13", bass: 43, pad: [65, 71, 76] }, // G: F B E
  { name: "Am7", bass: 45, pad: [64, 67, 72] }, // A: E G C
  { name: "G6/9", bass: 43, pad: [64, 69, 71] }, // G: E A B
];

/** Chance of a melody note on each eighth of a bar: sparse, with weight on beats 1 and 3. */
export const PULSE = [0.7, 0.08, 0.28, 0.1, 0.45, 0.08, 0.22, 0.12] as const;

export type Rng = () => number;

/**
 * The melody walks the scale mostly by step, with some wide leaps (fourths and fifths)
 * for an open, pastoral sound. It continues from the nearest scale note to the last one,
 * and on a chord's first beat it settles on a chord tone, so melody and harmony agree.
 */
export function nextMelodyNote(prev: number, scale: readonly number[], chord: Chord, strong: boolean, rng: Rng): number {
  let i = 0;
  for (let k = 1; k < scale.length; k++) {
    if (Math.abs(scale[k] - prev) < Math.abs(scale[i] - prev)) i = k;
  }

  const moves = [-1, -1, 1, 1, -2, 2, 3, -3, 4, -4];
  let j = i + moves[Math.floor(rng() * moves.length)];
  if (j < 0) j = -j; // bounce off the edges of the range
  if (j >= scale.length) j = 2 * (scale.length - 1) - j;

  if (strong) {
    const tones = new Set([chord.bass, ...chord.pad].map(pitchClass));
    for (let d = 0; d < scale.length; d++) {
      const hit = [j - d, j + d].find((k) => k >= 0 && k < scale.length && tones.has(pitchClass(scale[k])));
      if (hit !== undefined) {
        j = hit;
        break;
      }
    }
  }
  return scale[j];
}

/** Small seeded generator (mulberry32), so a rendered preview or a test is repeatable. */
export function seeded(seed: number): Rng {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
