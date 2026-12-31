import { useEffect, useRef } from "react";
import { useReduceMotionSetting } from "../motion/motion";
import { GITHUB_URL, IGDB_URL, IISU_URL, LINKEDIN_URL } from "./links";
import "./AboutDialog.css";

interface Props {
  open: boolean;
  onClose: () => void;
}

/**
 * The About page, as a modal dialog over the app: centered on wide screens, a sheet
 * from the bottom on phones. A native <dialog> opened with showModal() keeps keyboard
 * focus inside it, makes the page behind it inert, and closes on Escape.
 */
export function AboutDialog({ open, onClose }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const [reduceMotion, setReduceMotion] = useReduceMotionSetting();

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      className="about"
      aria-labelledby="about-title"
      onCancel={(e) => {
        e.preventDefault(); // Escape: close through the route, so the URL follows
        onClose();
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose(); // a click on the dimmed backdrop
      }}
    >
      <div className="about-body">
        <header className="about-header">
          <h2 id="about-title">About Overworld</h2>
          <button type="button" className="about-close" onClick={onClose} aria-label="Close">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" aria-hidden="true">
              <line x1="6" y1="6" x2="18" y2="18" />
              <line x1="18" y1="6" x2="6" y2="18" />
            </svg>
          </button>
        </header>

        <p className="about-lead">
          Overworld is the ultimate game discovery app. Explore new games from those you already love, either
          through an endless, sprawling web, or focused game recommendations.
        </p>

        <section>
          <h3>How it works</h3>
          <p>
            Edges on the web are created by a combination of scores relating to game series, developer, and tags (ex.
            genres and themes). Games share an edge if they have a high enough score from any combination of those
            three areas, and you can filter which of them decide the web, like only searching for connections within
            a game&rsquo;s developer.
          </p>
          <p>
            Game recommendations located in the game cards are calculated with a Personalized PageRank algorithm that
            sees what games those direct neighbors lead into most often, presenting relevant finds that might not
            already be obvious!
          </p>
        </section>

        <section>
          <h3>The music</h3>
          <p>
            Turn on the music and you&rsquo;ll hear original ambient piano that&rsquo;s generated live in your
            browser. A small program picks each note as it plays, following chords in D Dorian, so the music never
            plays out exactly the same way twice. Its mood is inspired by the music of the Nintendo Wii and its
            channels.
          </p>
        </section>

        <section>
          <h3>Accessibility</h3>
          <label className="about-toggle">
            <span>
              <strong>Reduce motion</strong>
              <small>Calms animations across the site and stops the welcome row from drifting.</small>
            </span>
            <input
              type="checkbox"
              role="switch"
              checked={reduceMotion}
              onChange={(e) => setReduceMotion(e.target.checked)}
            />
          </label>
          <p className="about-note">Overworld also follows your device&rsquo;s reduce-motion setting automatically.</p>
        </section>

        <section>
          <h3>Privacy</h3>
          <p>
            No accounts, cookies, ads, or tracking. Your theme, music, and motion settings are saved only in your
            browser. The server keeps basic request logs (like which games were looked up) for 14 days to help fix
            problems.
          </p>
        </section>

        <section>
          <h3>Credits</h3>
          <p>
            Game data and cover art come from{" "}
            <a href={IGDB_URL} target="_blank" rel="noreferrer">
              IGDB.com
            </a>
            . Covers are shown only to identify each game. Overworld isn&rsquo;t affiliated with IGDB or any game
            publisher; game titles and artwork belong to their owners.
          </p>
          <p>
            Visual inspiration from{" "}
            <a href={IISU_URL} target="_blank" rel="noreferrer">
              iiSU
            </a>
            , the visuals-first emulation frontend by the iiSU Network team.
          </p>
        </section>

        <section>
          <h3>Made by</h3>
          <p>
            This site was made by me,{" "}
            <a href={LINKEDIN_URL} target="_blank" rel="noreferrer">
              Matthew Reynolds
            </a>
            , and the whole thing is open source on{" "}
            <a href={GITHUB_URL} target="_blank" rel="noreferrer">
              GitHub
            </a>
            . The backend and infrastructure are by me, and the front end is my own creative vision, built with AI
            assistance.
          </p>
        </section>
      </div>
    </dialog>
  );
}
