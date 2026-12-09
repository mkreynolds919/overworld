import { describe, expect, it } from "vitest";
import { PROGRESSION, midiToFreq, nextMelodyNote, pitchClass, scaleNotes, seeded } from "./theory";

describe("theory", () => {
  it("converts MIDI to frequency (A4 = 440 Hz, octaves double)", () => {
    expect(midiToFreq(69)).toBe(440);
    expect(midiToFreq(81)).toBeCloseTo(880);
  });

  it("D Dorian is the white keys from D", () => {
    expect(scaleNotes(62, 74)).toEqual([62, 64, 65, 67, 69, 71, 72, 74]);
  });

  it("every chord stays inside the scale", () => {
    const scale = new Set(scaleNotes(0, 127));
    for (const chord of PROGRESSION) {
      for (const note of [chord.bass, ...chord.pad]) expect(scale.has(note)).toBe(true);
    }
  });

  it("the melody stays in range and in the scale", () => {
    const scale = scaleNotes(67, 88);
    const rng = seeded(1);
    let note = 74;
    for (let i = 0; i < 500; i++) {
      note = nextMelodyNote(note, scale, PROGRESSION[Math.floor(i / 16) % 4], i % 8 === 0, rng);
      expect(scale).toContain(note);
    }
  });

  it("lands on a chord tone on strong beats", () => {
    const scale = scaleNotes(67, 88);
    const rng = seeded(2);
    for (const chord of PROGRESSION) {
      const tones = new Set([chord.bass, ...chord.pad].map(pitchClass));
      for (let i = 0; i < 50; i++) {
        expect(tones.has(pitchClass(nextMelodyNote(76, scale, chord, true, rng)))).toBe(true);
      }
    }
  });

  it("is repeatable with the same seed", () => {
    const a = seeded(7);
    const b = seeded(7);
    expect([a(), a(), a()]).toEqual([b(), b(), b()]);
  });
});
