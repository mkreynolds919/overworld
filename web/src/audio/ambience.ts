import { PROGRESSION, PULSE, midiToFreq, nextMelodyNote, scaleNotes, type Rng } from "./theory";

const BPM = 80;
const EIGHTH = 60 / BPM / 2; // seconds per eighth note
const STEPS_PER_CHORD = 16; // two bars of eighths
const MELODY_SCALE = scaleNotes(67, 88); // G4 to E6: the middle-upper piano register

/** A burst of decaying stereo noise: convolving with it sounds like a soft, open space. */
function makeImpulse(ctx: BaseAudioContext, seconds: number, rng: Rng): AudioBuffer {
  const length = Math.floor(ctx.sampleRate * seconds);
  const buffer = ctx.createBuffer(2, length, ctx.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const data = buffer.getChannelData(ch);
    for (let i = 0; i < length; i++) data[i] = (rng() * 2 - 1) * (1 - i / length) ** 3.5;
  }
  return buffer;
}

/**
 * Generative ambience in D Dorian: sparse, soft piano
 * phrases with plenty of silence, occasional rolled chords, a faint pad underneath, and
 * a wide reverb. The aim is the feel of open-world field music: quiet, airy, unhurried.
 *
 * Notes are scheduled slightly ahead on the audio clock (sample-accurate), while a
 * plain timer decides when to schedule more: the "lookahead scheduler" pattern. It
 * works with a live AudioContext or an OfflineAudioContext (for rendering a preview).
 */
export class Ambience {
  private readonly ctx: BaseAudioContext;
  private readonly rng: Rng;
  private readonly master: GainNode;
  private readonly dry: GainNode;
  private readonly reverb: ConvolverNode;
  private readonly echo: DelayNode;
  private step = 0;
  private nextTime = 0;
  private melody = 74;
  private resting = false;

  constructor(ctx: BaseAudioContext, rng: Rng = Math.random) {
    this.ctx = ctx;
    this.rng = rng;

    this.master = ctx.createGain();
    this.master.gain.value = 0;
    this.master.connect(ctx.destination);

    this.dry = ctx.createGain();
    this.dry.gain.value = 0.7;
    this.dry.connect(this.master);

    this.reverb = ctx.createConvolver();
    this.reverb.buffer = makeImpulse(ctx, 4.5, rng);
    const wet = ctx.createGain();
    wet.gain.value = 0.55;
    this.reverb.connect(wet).connect(this.master);

    // A faint, darkening echo: enough to feel like open air, not a canyon.
    this.echo = ctx.createDelay(2);
    this.echo.delayTime.value = EIGHTH * 3;
    const feedback = ctx.createGain();
    feedback.gain.value = 0.2;
    const tone = ctx.createBiquadFilter();
    tone.type = "lowpass";
    tone.frequency.value = 2200;
    const echoOut = ctx.createGain();
    echoOut.gain.value = 0.16;
    this.echo.connect(tone).connect(feedback).connect(this.echo);
    tone.connect(echoOut);
    echoOut.connect(this.master);
    echoOut.connect(this.reverb);
  }

  /** Fades in and starts the music at `at` seconds on the audio clock. */
  start(at = this.ctx.currentTime, volume = 0.6): void {
    this.nextTime = at + 0.05;
    this.master.gain.setValueAtTime(0, at);
    this.master.gain.linearRampToValueAtTime(volume, at + 3);
  }

  /** Fades out over `seconds`; the caller stops or closes the context afterwards. */
  fadeOut(seconds = 1.2): void {
    const now = this.ctx.currentTime;
    this.master.gain.cancelScheduledValues(now);
    this.master.gain.setValueAtTime(this.master.gain.value, now);
    this.master.gain.linearRampToValueAtTime(0, now + seconds);
  }

  /** Schedules every eighth-note step that starts before `until` (audio-clock seconds). */
  scheduleUntil(until: number): void {
    while (this.nextTime < until) {
      this.playStep(this.step, this.nextTime);
      this.step += 1;
      this.nextTime += EIGHTH;
    }
  }

  /** A few milliseconds of random timing, so it feels played rather than sequenced. */
  private humanize(t: number): number {
    return t + (this.rng() - 0.5) * 0.03;
  }

  private playStep(step: number, t: number): void {
    const chord = PROGRESSION[Math.floor(step / STEPS_PER_CHORD) % PROGRESSION.length];
    const scale = MELODY_SCALE;
    const inChord = step % STEPS_PER_CHORD;
    const inBar = step % 8;

    if (inChord === 0) {
      const length = STEPS_PER_CHORD * EIGHTH;
      this.pad(chord.pad, t, length);
      this.piano(chord.bass, t, 0.55, 5);
      // Often the chord itself is played, rolled upward like a hand across the keys.
      if (this.rng() < 0.55) {
        chord.pad.forEach((note, i) => this.piano(note, t + 0.08 + i * 0.07, 0.38, 3.5));
      }
      // Leave the first beat of a chord to the chord; the melody answers after it.
      this.resting = this.rng() < 0.3;
      return;
    }

    // Long silences are part of the style: some bars stay empty.
    if (inBar === 0) this.resting = this.rng() < 0.35;
    if (this.resting || this.rng() > PULSE[inBar]) return;

    const strong = inBar === 0 || inBar === 4;
    this.melody = nextMelodyNote(this.melody, scale, chord, strong, this.rng);
    const velocity = (strong ? 0.85 : 0.6) * (0.8 + this.rng() * 0.2);
    const when = this.humanize(t);
    this.piano(this.melody, when, velocity, 3);

    // Sometimes a second note sounds with it, a fourth to a sixth below: an open interval.
    if (this.rng() < 0.15) {
      const i = scale.indexOf(this.melody);
      if (i >= 3) this.piano(scale[i - 3], when + 0.01, velocity * 0.6, 3);
    }
  }

  /**
   * A soft piano-like tone: a few harmonics, each fading faster the higher it is, so the
   * note starts bright and mellows as it rings, through a gentle lowpass.
   */
  private piano(midi: number, t: number, velocity: number, decay: number): void {
    const f = midiToFreq(midi);
    const out = this.ctx.createGain();
    out.gain.value = 0.34 * velocity;

    const filter = this.ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = Math.min(5000, f * 6);

    const pan = this.ctx.createStereoPanner();
    pan.pan.value = Math.max(-0.6, Math.min(0.6, (midi - 70) / 30)); // low left, high right, like a piano
    out.connect(filter).connect(pan);
    pan.connect(this.dry);
    pan.connect(this.reverb);
    pan.connect(this.echo);

    for (const [ratio, level, fade] of [[1, 1, 1], [2, 0.35, 0.55], [3, 0.12, 0.35], [4.02, 0.05, 0.2]] as const) {
      const osc = this.ctx.createOscillator();
      osc.frequency.value = f * ratio;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(level, t + 0.006);
      g.gain.exponentialRampToValueAtTime(0.0001, t + decay * fade);
      osc.connect(g).connect(out);
      osc.start(t);
      osc.stop(t + decay * fade + 0.05);
    }
  }

  /** A faint sustained chord underneath, swelling in slowly, so silence never feels empty. */
  private pad(notes: readonly number[], t: number, length: number): void {
    const out = this.ctx.createGain();
    out.gain.setValueAtTime(0, t);
    out.gain.linearRampToValueAtTime(1, t + 3);
    out.gain.setValueAtTime(1, t + length - 0.5);
    out.gain.linearRampToValueAtTime(0, t + length + 3); // overlaps the next chord

    const filter = this.ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = 900;
    out.connect(filter);
    filter.connect(this.dry);
    filter.connect(this.reverb);

    for (const midi of notes) {
      for (const cents of [-6, 6]) {
        const osc = this.ctx.createOscillator();
        osc.type = "triangle";
        osc.frequency.value = midiToFreq(midi - 12); // an octave down, under the piano
        osc.detune.value = cents;
        const g = this.ctx.createGain();
        g.gain.value = 0.02;
        osc.connect(g).connect(out);
        osc.start(t);
        osc.stop(t + length + 3.1);
      }
    }
  }
}
