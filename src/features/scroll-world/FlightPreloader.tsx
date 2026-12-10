"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import { useTranslations } from "next-intl";
import { PICK_FLIGHT_SCRIPT, pickFlight } from "./flight";

/*
  The loading screen: the sky the flight starts in, and a boarding readout. A small plane
  taxis along the runway line as the assets load, the status flips from BOARDING to CLEARED, then the overlay lifts.
  The hero intro in ScrollWorld.tsx waits for the element with the id hnf-preloader to start fading.
*/

// loading: bar follows real progress. complete: bar is full. leaving: overlay fades out.
type Stage = "loading" | "complete" | "leaving" | "done";

// Even on a cached visit the bar takes this long to fill, so it never just flashes.
const MIN_FILL_MS = 1200;
// Give up waiting after this; a stuck image must not lock the page.
const MAX_WAIT_MS = 8000;
const COMPLETE_MS = 300;
const FADE_MS = 500;

/*
  Progress = finished assets / total assets. The assets are every image the page loads up front
  (lazy images below the fold are skipped: they only load on scroll, so they would never finish)
  plus the web fonts as one item. The window load event marks everything as finished.
*/
function trackAssets(onProgress: (fraction: number) => void) {
  const images = Array.from(document.images).filter(
    (img) => img.loading !== "lazy" && !img.closest("#hnf-preloader"),
  );
  const total = images.length + 1;
  let finished = 0;
  const done = () => onProgress(Math.min(1, ++finished / total));

  images.forEach((img) => {
    if (img.complete) return done();
    img.addEventListener("load", done, { once: true });
    img.addEventListener("error", done, { once: true });
  });
  document.fonts.ready.then(done);

  const finishAll = () => onProgress(1);
  if (document.readyState === "complete") finishAll();
  else window.addEventListener("load", finishAll, { once: true });

  return () => window.removeEventListener("load", finishAll);
}

/*
  Lives for the whole browser tab: coming back to the home page from a case study does not replay the loader.
  A real reload resets it, so the loader still shows on a fresh visit.
*/
let hasPlayed = false;

// The loading sequence: tracks assets, locks scrolling and steps through the stages.
function usePreloader() {
  const [stage, setStage] = useState<Stage>(() => (hasPlayed ? "done" : "loading"));
  const [progress, setProgress] = useState(0);
  const skip = useRef(hasPlayed);

  useEffect(() => {
    if (skip.current) return;
    const root = document.documentElement;
    root.style.overflow = "hidden";

    const start = performance.now();
    let real = 0;
    let raf = 0;
    const timers: ReturnType<typeof setTimeout>[] = [];

    const stopTracking = trackAssets((fraction) => {
      real = Math.max(real, fraction);
    });

    const tick = () => {
      const elapsed = performance.now() - start;
      if (elapsed >= MAX_WAIT_MS) real = 1;
      // The bar never runs ahead of real progress, and never ahead of the minimum fill time.
      const shown = Math.min(real, elapsed / MIN_FILL_MS);
      setProgress(shown);

      if (shown < 1) {
        raf = requestAnimationFrame(tick);
        return;
      }
      setStage("complete");
      timers.push(
        setTimeout(() => setStage("leaving"), COMPLETE_MS),
        setTimeout(() => {
          setStage("done");
          hasPlayed = true;
          root.style.overflow = "";
        }, COMPLETE_MS + FADE_MS),
      );
    };
    raf = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(raf);
      timers.forEach(clearTimeout);
      stopTracking();
      root.style.overflow = "";
    };
  }, []);

  return { stage, progress, fadeMs: FADE_MS };
}

const STATUS = { loading: "BOARDING", cleared: "CLEARED " } as const;

export function FlightPreloader() {
  const t = useTranslations("preloader");
  const { stage, progress, fadeMs } = usePreloader();
  const ref = useRef<HTMLDivElement>(null);
  const status = stage === "loading" ? STATUS.loading : STATUS.cleared;

  // Mounted on the client (after a page switch) the inline script does not run, so pick the flight here instead.
  useEffect(() => {
    const el = ref.current;
    if (el && !el.dataset.flight) el.dataset.flight = pickFlight();
  }, []);

  // Changed letters flip over, like the flight switch in the bar.
  const prev = useRef<string>(STATUS.loading);
  useEffect(() => {
    const old = prev.current;
    prev.current = status;
    if (old === status || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    ref.current?.querySelectorAll<HTMLElement>(".sw-pl-st i").forEach((c, i) => {
      if (old[i] === status[i]) return;
      c.animate(
        [
          { transform: "rotateX(90deg)", opacity: 0.2 },
          { transform: "rotateX(0)", opacity: 1 },
        ],
        { duration: 240, delay: i * 26, easing: "cubic-bezier(.3,.7,.3,1)", fill: "backwards" },
      );
    });
  }, [status]);

  if (stage === "done") return null;
  const pct = Math.round(progress * 100);

  return (
    <div
      ref={ref}
      id="hnf-preloader"
      className="sw-pl"
      data-stage={stage}
      role="progressbar"
      aria-label={t("label")}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={pct}
      style={{ opacity: stage === "leaving" ? 0 : 1, transitionDuration: `${fadeMs}ms` }}
      suppressHydrationWarning
    >
      <script dangerouslySetInnerHTML={{ __html: PICK_FLIGHT_SCRIPT }} />
      <noscript>
        <style>{`#hnf-preloader{display:none}`}</style>
      </noscript>

      <div className="sw-pl-in sw-mono" aria-hidden="true">
        <div className="sw-pl-row">
          <span className="sw-pl-dep">
            <span className="d">DEP 07:40 DAY</span>
            <span className="n">DEP 19:20 NIGHT</span>
          </span>
          <span className="sw-pl-st">
            {[...status].map((ch, i) => (
              <i key={i}>{ch}</i>
            ))}
          </span>
        </div>
        <div className="sw-pl-rw" style={{ "--p": progress } as CSSProperties}>
          <svg className="sw-pl-plane" viewBox="0 0 24 24" width="26" height="26">
            <path d="M21.5 12c0-.8-.7-1.3-1.5-1.3h-5.2L10 3H7.8l2.6 7.7H5.6L3.8 8.4H2l1 3.6-1 3.6h1.8l1.8-2.3h4.8L7.8 21H10l4.8-7.7H20c.8 0 1.5-.5 1.5-1.3Z" />
          </svg>
        </div>
        <div className="sw-pl-row sw-pl-ft">
          <span>HNF</span>
          <span>LOAD {String(pct).padStart(3, "0")}%</span>
        </div>
      </div>
    </div>
  );
}
