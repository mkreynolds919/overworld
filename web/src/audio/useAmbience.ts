import { useCallback, useEffect, useRef, useState } from "react";
import { Ambience } from "./ambience";

/** How far ahead of the audio clock notes are scheduled, and how often we top up. */
const LOOKAHEAD = 0.3;
const TICK_MS = 100;

interface Engine {
  ctx: AudioContext;
  ambience: Ambience;
  timer: number;
}

/**
 * Background music, off until the user turns it on (browsers only allow audio to start
 * from a user gesture, and surprise sound is unwelcome anyway). Pauses with the tab.
 */
export function useAmbience() {
  const [playing, setPlaying] = useState(false);
  const engine = useRef<Engine | null>(null);

  const start = useCallback(() => {
    if (engine.current || typeof AudioContext === "undefined") return;
    const ctx = new AudioContext();
    const ambience = new Ambience(ctx);
    ambience.start();
    // A plain timer is imprecise, so it never plays notes itself: it only schedules the
    // next few hundred milliseconds of notes on the sample-accurate audio clock.
    const tick = () => ambience.scheduleUntil(ctx.currentTime + LOOKAHEAD);
    tick();
    engine.current = { ctx, ambience, timer: window.setInterval(tick, TICK_MS) };
    setPlaying(true);
  }, []);

  const stop = useCallback(() => {
    const current = engine.current;
    if (!current) return;
    engine.current = null;
    current.ambience.fadeOut(1.2);
    window.setTimeout(() => {
      window.clearInterval(current.timer);
      void current.ctx.close();
    }, 1300);
    setPlaying(false);
  }, []);

  // Pause with the tab rather than playing to nobody.
  useEffect(() => {
    const onVisibility = () => {
      const current = engine.current;
      if (!current) return;
      void (document.hidden ? current.ctx.suspend() : current.ctx.resume());
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => document.removeEventListener("visibilitychange", onVisibility);
  }, []);

  // Leaving the page: stop the timer and release the audio device.
  useEffect(
    () => () => {
      const current = engine.current;
      if (!current) return;
      window.clearInterval(current.timer);
      void current.ctx.close();
      engine.current = null;
    },
    [],
  );

  return { playing, toggle: playing ? stop : start };
}
