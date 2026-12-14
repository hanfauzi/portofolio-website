"use client";

import { useCallback, useEffect, useRef, useState, type CSSProperties } from "react";
import { flushSync } from "react-dom";
import { useLocale, useTranslations } from "next-intl";
import Link from "next/link";
import type { Locale } from "@/i18n/routing";
import { useSwitchLocale } from "@/i18n/LiveLocale";
import { go } from "./ScrollWorld";
import { FLIGHT_KEY, pickFlight, type Flight } from "./flight";

/* ---------- Brand mark: the HNF logo, drawn in the page ink so it follows the dark section and the menu ---------- */

export function HnfMark({ className = "" }: { className?: string }) {
  return (
    <svg className={className} viewBox="20 44 306 168" role="img" aria-label="HNF">
      <path
        fill="currentColor"
        d="M24 48H56V208H24ZM55 110H113V140H55ZM112 48H144V208H112ZM209.38 48H241.38V208H209.38ZM240.38 48L305.38 48L322.7 78L240.38 78ZM240.38 110L289.38 110L306.7 140L240.38 140Z"
      />
      <path fill="var(--line)" d="M144 48L149 48L209.38 152.57L209.38 208L204.38 208L144 103.43Z" />
    </svg>
  );
}

/* ---------- Top bar and full-screen menu ---------- */

type MenuItem = { id: string; label: string };
type SubLink = { label: string; href: string; external?: boolean };

export function Bar({ items, sub }: { items: MenuItem[]; sub: SubLink[] }) {
  const t = useTranslations("nav");
  const [open, setOpen] = useState(false);
  const burgerRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        burgerRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  const jump = (id: string) => {
    setOpen(false);
    go(id);
  };

  return (
    <>
      <header className="sw-bar" data-open={open}>
        <button type="button" className="sw-mark" onClick={() => jump("hero")} aria-label={t("backToStart")}>
          <HnfMark />
        </button>
        <div className="sw-bar-r">
          <LangSwitch />
          <FlightSwitch />
          <button
          ref={burgerRef}
          type="button"
          className="sw-burger"
          aria-expanded={open}
          aria-controls="sw-menu"
          onClick={() => setOpen((v) => !v)}
        >
          <span className="sw-mono">{open ? t("close") : t("menu")}</span>
          <i aria-hidden="true" />
          </button>
        </div>
      </header>
      <nav id="sw-menu" className="sw-menu" data-open={open} aria-label={t("main")} inert={!open}>
        <ol>
          {items.map((it, i) => (
            <li key={it.id}>
              <a
                href={`#${it.id}`}
                onClick={(e) => {
                  e.preventDefault();
                  jump(it.id);
                }}
              >
                <span className="sw-mono">{String(i + 1).padStart(2, "0")}</span>
                <span className="sw-d">{it.label}</span>
              </a>
            </li>
          ))}
        </ol>
        <div className="sw-menu-sub sw-mono">
          {sub.map((s) => (
            <a key={s.label} href={s.href} {...(s.external ? { target: "_blank", rel: "noreferrer" } : {})}>
              {s.label}
            </a>
          ))}
        </div>
      </nav>
    </>
  );
}

/* ---------- Language ---------- */

// Each language is named in its own words, so a visitor who cannot read the current one still finds theirs.
const LANGS: { code: Locale; short: string; name: string }[] = [
  { code: "en", short: "EN", name: "English" },
  { code: "id", short: "ID", name: "Bahasa Indonesia" },
];

/**
 * EN | ID, styled like the flaps of the theme switch. Like the UNICEF CMS: a click swaps the words in place and the
 * choice is remembered (src/i18n/LiveLocale.tsx). The URL, the scroll position and the scene stay as they are.
 */
export function LangSwitch() {
  const t = useTranslations("nav");
  const locale = useLocale();
  const switchLocale = useSwitchLocale();
  return (
    <div
      className="sw-lang sw-mono"
      role="group"
      aria-label={t("language")}
      style={{ "--i": LANGS.findIndex((l) => l.code === locale) } as CSSProperties}
    >
      {LANGS.map((l) => (
        <button
          key={l.code}
          type="button"
          className={l.code === locale ? "on" : undefined}
          lang={l.code}
          title={l.name}
          aria-label={l.name}
          aria-pressed={l.code === locale}
          onClick={() => l.code !== locale && switchLocale?.(l.code)}
        >
          <span aria-hidden="true">{l.short}</span>
        </button>
      ))}
    </div>
  );
}

/* ---------- Day or night flight ---------- */

/**
 * The theme switch, drawn as a cabin window: a day sky with the sun, and a night sky that comes down over it like the
 * window shade, bringing the moon and the stars. The first visit follows the visitor's clock (night from 18:00 to
 * 06:00); a pick is remembered. The window reads the root's data-flight, which an inline script sets before the
 * first paint, so it never flashes the wrong sky.
 */
export function FlightSwitch() {
  const t = useTranslations("nav");
  const [flight, setFlight] = useState<Flight | null>(null);
  const ref = useRef<HTMLButtonElement>(null);

  // Reading the stored pick and the clock can only happen in the browser, after hydration.
  useEffect(() => setFlight(pickFlight()), []);

  useEffect(() => {
    const root = ref.current?.closest<HTMLElement>(".sw-root");
    if (root && flight) root.dataset.flight = flight;
  }, [flight]);

  return (
    <button
      ref={ref}
      type="button"
      className="sw-port"
      aria-pressed={flight === "night"}
      title={t("nightTheme")}
      onClick={() => {
        const next: Flight = flight === "night" ? "day" : "night";
        try {
          localStorage.setItem(FLIGHT_KEY, next);
        } catch {}
        setFlight(next);
      }}
    >
      <span className="sr-only">{t("nightTheme")}</span>
      <span className="sw-port-w" aria-hidden="true">
        <span className="sw-port-day">
          <i className="sw-port-sun" />
          <i className="sw-port-cloud" />
        </span>
        <span className="sw-port-night">
          <i className="sw-port-stars" />
          <i className="sw-port-moon" />
        </span>
      </span>
    </button>
  );
}

/** Hero cue: a short rule and a label, jumps to the next stop. */
export function ScrollCue({ to, label }: { to: string; label: string }) {
  return (
    <button type="button" className="sw-cue" onClick={() => go(to)}>
      <i aria-hidden="true" />
      <span className="sw-mono">{label}</span>
    </button>
  );
}

/* ---------- Copy email ---------- */

export function CopyEmail({ email, label, doneLabel }: { email: string; label: string; doneLabel: string }) {
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!copied) return;
    const t = setTimeout(() => setCopied(false), 1800);
    return () => clearTimeout(t);
  }, [copied]);
  return (
    <button
      type="button"
      className="sw-pill"
      onClick={() => {
        navigator.clipboard?.writeText(email).then(
          () => setCopied(true),
          () => (window.location.href = `mailto:${email}`),
        );
      }}
    >
      <span aria-live="polite">{copied ? doneLabel : label}</span>
    </button>
  );
}

/* ---------- Illustrations ---------- */

/**
 * Fighter jet in side view, nose to the right, drawn in the page's line blue with shading from the page ink.
 * The afterburner is the one pink accent on the page: a layered flame that flickers while the jet is on screen.
 */
export function Jet() {
  return (
    <svg viewBox="-34 0 196 48" aria-hidden="true">
      <defs>
        <linearGradient id="sw-flame-outer" x1="1" x2="0" y1="0" y2="0">
          <stop offset="0" stopColor="var(--pink)" stopOpacity="0.95" />
          <stop offset="0.55" stopColor="var(--pink)" stopOpacity="0.45" />
          <stop offset="1" stopColor="var(--pink)" stopOpacity="0" />
        </linearGradient>
        <linearGradient id="sw-flame-core" x1="1" x2="0" y1="0" y2="0">
          <stop offset="0" stopColor="#fff" />
          <stop offset="0.35" stopColor="#ffd2ea" />
          <stop offset="1" stopColor="var(--pink)" stopOpacity="0" />
        </linearGradient>
      </defs>
      <g className="sw-flame">
        <path d="M10 22.4C-2 21.6-18 23.6-33 25.8-18 28-2 30 10 29.2Z" fill="url(#sw-flame-outer)" />
        <path d="M10 23.6C2 23.4-8 24.6-16 25.8-8 27 2 28.2 10 28Z" fill="url(#sw-flame-core)" />
      </g>
      <g fill="currentColor">
        {/* Nozzle */}
        <path d="M8 21.6H16V30H8Z" opacity="0.75" />
        {/* Fuselage, with the radome tapering to a point */}
        <path d="M15 20.5 42 18.6 64 16.4C80 14.8 98 14.6 112 15.8L128 18.4C140 20.6 150 23 160 25.4 150 27.4 138 28.8 124 29.8L100 31H42L15 31Z" />
        {/* Vertical tail */}
        <path d="M20 20.6 31 2.6H38.5L46 19Z" />
        {/* Wing, swept back, and the tailplane */}
        <path d="M50 27.6 96 27.2 62 41.6H52.5Z" />
        <path d="M14 27 40 26.6 26 35.4H18.5Z" />
      </g>
      {/* Underside in shadow, intake, and the canopy catching the light */}
      <path d="M15 27.4H124C138 28.4 150 26.6 160 25.4 150 27.4 138 28.8 124 29.8L100 31H42L15 31Z" fill="var(--ink)" opacity="0.22" />
      <path d="M84 23.4 100 22.6 101 28.6H87Z" fill="var(--ink)" opacity="0.35" />
      {/* Night flight: red light on the wingtip, white strobe on the fin */}
      <circle className="sw-nav" cx="56.4" cy="40.6" r="1.7" fill="#ff5a6a" />
      <circle className="sw-strobe" cx="35" cy="3.4" r="1.5" fill="#fff" />
      {/* Canopy: a hump on the spine with tinted glass and a highlight */}
      <path d="M90 16C97 8.4 112 8 125 17.6 113 16.8 101 16.2 90 16Z" fill="currentColor" />
      <path d="M95 15.2C100.6 10.4 110.6 10.2 119 15.8 110 15.4 102 15.2 95 15.2Z" fill="var(--ink)" opacity="0.55" />
    </svg>
  );
}

/**
 * Cargo plane in side view, nose to the left (it flies right to left): high wing, two turboprops, a T-tail and the
 * rear ramp lowered. The cable hangs from the ramp; its end, at 75% of the drawing's width, is the hook the letters
 * hang from.
 */
export function CargoPlane() {
  return (
    <svg viewBox="0 0 200 100" aria-hidden="true">
      <defs>
        <radialGradient id="sw-prop-blur">
          <stop offset="0" stopColor="currentColor" stopOpacity="0.5" />
          <stop offset="0.7" stopColor="currentColor" stopOpacity="0.22" />
          <stop offset="1" stopColor="currentColor" stopOpacity="0.06" />
        </radialGradient>
      </defs>
      <g transform="matrix(-1 0 0 1 200 0)">
        <g fill="currentColor">
          {/* Fuselage with the upswept tail */}
          <path d="M196 47C196 41.6 189 37 177 36H62L22 25.5 13 28 38 49.5 60 57.5H177C189 57.5 196 52.8 196 47Z" />
          {/* T-tail */}
          <path d="M14 28 9 4.5H21L40 33Z" />
          <path d="M1 3.6H31L29 8.6H3Z" />
          {/* Lowered rear ramp */}
          <path d="M40 50.4 60 57.6 55.5 63.4 36.4 55.6Z" opacity="0.8" />
          {/* Landing-gear sponson */}
          <path d="M74 56H112C115 56 116 61 112 61.6H77C73 61 72 56 74 56Z" />
          {/* High wing and the near engine nacelle hanging under it */}
          <path d="M66 33.4H138L136 30.4H72Z" />
          <path d="M96 33H130C134.6 33 137 35.6 137 38.4 137 41.2 134.6 43.8 130 43.8H100Z" />
        </g>
        <path d="M100 35.4H130C132.6 35.4 134.4 36.4 135.2 37.6" fill="none" stroke="var(--bg)" strokeWidth="1.1" opacity="0.45" />
        <path d="M70 32.2H134" stroke="var(--bg)" strokeWidth="0.9" opacity="0.35" />
        {/* Propeller at speed: a motion-blurred disc, denser at the hub, no moving blade to flicker */}
        <ellipse cx="139.5" cy="38.4" rx="1.8" ry="14" fill="url(#sw-prop-blur)" />
        <circle cx="139.5" cy="38.4" r="2.2" fill="currentColor" />
        {/* Cockpit windows, the blue cheat line, and a shadowed belly */}
        <path className="sw-cargo-win" d="M171 40.4 183.6 40.2 188.6 44.6H173.6Z" />
        <path d="M62 47.4H176" stroke="var(--line)" strokeWidth="2" />
        <path d="M60 53.4H185C181 56.4 178 57.5 177 57.5H60Z" fill="var(--ink)" opacity="0.25" />
        {/* Cable from the ramp down to the hook */}
        <path d="M50 61V100" stroke="currentColor" strokeWidth="1.2" />
        <path d="M47 97.6C47 100.4 53 100.4 53 97.6" fill="none" stroke="currentColor" strokeWidth="1.2" />
      </g>
    </svg>
  );
}

const icon = {
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.6,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
};

export function LawBookIcon({ label }: { label: string }) {
  return (
    <svg className="sw-ms-ic" viewBox="0 0 96 76" role="img" aria-label={label} {...icon}>
      <path d="M6 14C20 8 34 8 48 15 62 8 76 8 90 14V66C76 60 62 60 48 67 34 60 20 60 6 66Z" />
      <path d="M48 15V67" />
      <text x="27" y="44" fill="currentColor" stroke="none" fontSize="20" textAnchor="middle" fontFamily="var(--display)">§</text>
      <path d="M58 28H80M58 36H80M58 44H74" />
    </svg>
  );
}

export function GradCapIcon({ label }: { label: string }) {
  return (
    <svg className="sw-ms-ic" viewBox="0 0 96 76" role="img" aria-label={label} {...icon}>
      <path d="M48 8 90 26 48 44 6 26Z" fill="var(--bg)" />
      <path d="M24 34V54C34 62 62 62 72 54V34" />
      <path d="M90 26V50" />
      <circle cx="90" cy="53" r="3" fill="currentColor" />
    </svg>
  );
}

export function LaptopIcon({ label }: { label: string }) {
  return (
    <svg className="sw-ms-ic" viewBox="0 0 96 76" role="img" aria-label={label} {...icon}>
      <rect x="16" y="8" width="64" height="42" rx="3" />
      <path d="M6 56H90L84 66H12Z" fill="var(--bg)" />
      <path d="M38 22 30 29 38 36M58 22 66 29 58 36M52 20 44 38" stroke="var(--line)" />
    </svg>
  );
}

export function BriefcaseIcon({ label }: { label: string }) {
  return (
    <svg className="sw-ms-ic" viewBox="0 0 96 76" role="img" aria-label={label} {...icon}>
      <path d="M36 18V12C36 10 37.5 8 40 8H56C58.5 8 60 10 60 12V18" />
      <rect x="10" y="18" width="76" height="48" rx="4" fill="var(--bg)" />
      <path d="M10 38H86" />
      <path d="M42 34H54V42H42Z" stroke="var(--line)" />
    </svg>
  );
}

/* ---------- Tech stack: a departures board ---------- */

export type BoardRow = { name: string; href: string; type: string };

const FLAP_W = 14;

/**
 * Tools listed like flights on a split-flap board. The engine flips each name in as the camera arrives (data-flap);
 * the real name sits in an sr-only span, so screen readers never hear the flipping letters.
 */
export function DepartureBoard({ rows }: { rows: BoardRow[] }) {
  const t = useTranslations("board");
  const half = Math.ceil(rows.length / 2);
  const cols = [rows.slice(0, half), rows.slice(half)];
  return (
    <div className="sw-board">
      {cols.map((col, ci) => (
        <div key={ci} className="sw-board-col">
          <div className="sw-board-head sw-mono" aria-hidden="true">
            <span>{t("no")}</span>
            <span>{t("tool")}</span>
            <span>{t("type")}</span>
          </div>
          <ol start={ci * half + 1}>
            {col.map((r, ri) => {
              const i = ci * half + ri;
              const text = r.name.toUpperCase().padEnd(FLAP_W).slice(0, FLAP_W);
              return (
                <li key={r.name}>
                  <a href={r.href} target="_blank" rel="noreferrer">
                    <span className="sw-mono sw-board-no" aria-hidden="true">
                      {String(i + 1).padStart(2, "0")}
                    </span>
                    <span className="sr-only">
                      {t("row", { name: r.name, type: r.type })}
                    </span>
                    <span className="sw-flaps" aria-hidden="true" data-flap={text} data-row={ri}>
                      {[...text].map((ch, k) => (
                        <i key={k}>{ch}</i>
                      ))}
                    </span>
                    <span className="sw-mono sw-board-type" aria-hidden="true">
                      {r.type}
                    </span>
                  </a>
                </li>
              );
            })}
          </ol>
        </div>
      ))}
    </div>
  );
}

/* ---------- Selected work: cards and the project view ---------- */

export type ProjectView = {
  name: string;
  tagline: string;
  year: string;
  summary: string;
  intro?: string;
  stack: string[];
  cover: { kind: "logo"; src: string; bg: string } | { kind: "image"; src: string };
  facts: { label: string; value: string }[];
  flow?: { title: string; steps: string[] };
  hardParts?: { name: string; text: string }[];
  links: { label: string; href: string }[];
  story?: string;
};

export function Cover({ cover, name, className = "" }: { cover: ProjectView["cover"]; name: string; className?: string }) {
  const t = useTranslations("project");
  if (cover.kind === "logo") {
    return (
      <span className={`sw-cover sw-cover-logo ${className}`} style={{ background: cover.bg }}>
        {/* eslint-disable-next-line @next/next/no-img-element -- small SVG mark, no optimisation needed */}
        <img src={cover.src} alt={t("logoAlt", { name })} />
      </span>
    );
  }
  return (
    <span className={`sw-cover sw-cover-img ${className}`}>
      {/* eslint-disable-next-line @next/next/no-img-element -- transformed every frame by the scroll engine */}
      <img src={cover.src} alt={t("coverAlt", { name })} />
    </span>
  );
}

export function ProjectCard({ index, total, project, side }: { index: number; total: number; project: ProjectView; side: "l" | "r" }) {
  const t = useTranslations("project");
  return (
    // A boarding pass: the cover is the ticket's face, the stub below the tear line carries the flight details.
    <button
      type="button"
      className={`sw-card sw-pass ${side}`}
      onClick={(e) => {
        const card = e.currentTarget;
        const open = () => window.dispatchEvent(new CustomEvent("sw:project", { detail: { index, card } }));
        const stub = card.querySelector<HTMLElement>(".sw-pass-body");
        if (!stub || card.dataset.torn || matchMedia("(prefers-reduced-motion: reduce)").matches) return open();
        card.dataset.torn = "1";
        // The stub rips along the perforation: the gap opens from the left while the right end still holds, then
        // it lets go and falls. Both halves are cut along the same ragged line, so they fit until they part.
        stub.style.clipPath = TEAR_STUB;
        const face = card.querySelector<HTMLElement>(".sw-card-fig");
        if (face) face.style.clipPath = TEAR_FACE;
        const anim = stub.animate(
          [
            { transform: "none", opacity: 1, easing: "cubic-bezier(.2,.7,.3,1)" },
            { transform: "rotate(-1.4deg)", opacity: 1, offset: 0.16, easing: "ease-in-out" },
            { transform: "rotate(-1deg)", opacity: 1, offset: 0.26, easing: "cubic-bezier(.5,0,.7,.4)" },
            { transform: "translateY(3px) rotate(-4.5deg)", opacity: 1, offset: 0.5, easing: "cubic-bezier(.45,0,.9,.5)" },
            { transform: "translate(-40px, 340px) rotate(-20deg)", opacity: 0 },
          ],
          { duration: 1300, fill: "forwards" },
        );
        anim.onfinish = open;
      }}
    >
      <Cover cover={project.cover} name={project.name} className="sw-card-fig" />
      <span className="sw-pass-body">
        <span className="sw-pass-row">
          <span>
            <small className="sw-mono">{t("flight")}</small>
            <b>HNF {String(index + 1).padStart(2, "0")}</b>
          </span>
          <span>
            <small className="sw-mono">{t("year")}</small>
            <b>{project.year}</b>
          </span>
          <span>
            <small className="sw-mono">{t("leg")}</small>
            <b>
              {index + 1}/{total}
            </b>
          </span>
        </span>
        <span className="sw-d sw-card-t">{project.name}</span>
        <span className="sw-card-s">{project.tagline}</span>
        <span className="sw-mono sw-open">
          {t("view")}
          <i aria-hidden="true" />
        </span>
      </span>
    </button>
  );
}

const EASE = "cubic-bezier(.7,0,.2,1)";

// The tear line: a small irregular wobble (0-3px) around the perforation, which sits in the 4px where the stub
// overlaps the face. The face keeps what is above the line and the stub what is below, so before they part the
// ticket's outline is unchanged.
const TEAR = Array.from({ length: 57 }, (_, i) => {
  const y = 1.5 + Math.sin(i * 1.7) * 0.9 + Math.sin(i * 4.3 + 1) * 0.6 + ((i * 7919) % 13) / 13 - 0.5;
  return [((i / 56) * 100).toFixed(2), Math.min(3, Math.max(0, y)).toFixed(2)] as const;
});
const TEAR_STUB = `polygon(${TEAR.map(([x, y]) => `${x}% ${y}px`).join(",")},100% 100%,0 100%)`;
const TEAR_FACE = `polygon(0 0,100% 0,${[...TEAR].reverse().map(([x, y]) => `${x}% calc(100% - 4px + ${y}px)`).join(",")})`;

export function WorkOverlay({ projects }: { projects: ProjectView[] }) {
  const t = useTranslations("project");
  const [index, setIndex] = useState(-1);
  const [shown, setShown] = useState(-1);
  const panelRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const wipeRef = useRef<HTMLDivElement>(null);
  const cardRef = useRef<HTMLElement | null>(null);
  const busy = useRef(false);
  const reduced = useRef(false);

  useEffect(() => {
    reduced.current = matchMedia("(prefers-reduced-motion: reduce)").matches;
  }, []);

  const lock = (on: boolean) => {
    document.documentElement.style.overflow = on ? "hidden" : "";
  };

  const enter = useCallback(() => {
    const panel = panelRef.current;
    if (!panel || reduced.current) return;
    panel.querySelectorAll<HTMLElement>(".sw-pv-l > *, .sw-pv-r > *").forEach((el, i) =>
      el.animate([{ opacity: 0, transform: "translateY(40px)" }, { opacity: 1, transform: "none" }], {
        duration: 900,
        delay: 120 + i * 60,
        easing: "cubic-bezier(.2,.8,.2,1)",
        fill: "backwards",
      }),
    );
  }, []);

  // Open from a card: the panel grows out of the card's rectangle.
  useEffect(() => {
    const onOpen = (e: Event) => {
      const { index: i, card } = (e as CustomEvent<{ index: number; card: HTMLElement }>).detail;
      cardRef.current = card;
      // The event can come from an animation callback, outside React's own events: render now, so the close button is
      // visible by the time it takes focus.
      flushSync(() => {
        setIndex(i);
        setShown(i);
      });
      lock(true);
      requestAnimationFrame(() => {
        const panel = panelRef.current!;
        panel.scrollTop = 0;
        closeRef.current?.focus({ preventScroll: true });
        if (reduced.current) {
          panel.style.clipPath = "inset(0)";
          return;
        }
        const r = card.getBoundingClientRect();
        const from = `inset(${Math.max(0, r.top)}px ${Math.max(0, innerWidth - r.right)}px ${Math.max(0, innerHeight - r.bottom)}px ${Math.max(0, r.left)}px)`;
        panel.animate([{ clipPath: from }, { clipPath: "inset(0px 0px 0px 0px)" }], { duration: 900, easing: EASE, fill: "forwards" });
        enter();
      });
    };
    window.addEventListener("sw:project", onOpen);
    return () => window.removeEventListener("sw:project", onOpen);
  }, [enter]);

  const close = useCallback(() => {
    const panel = panelRef.current;
    const done = () => {
      setIndex(-1);
      setShown(-1);
      lock(false);
      // Put the torn stub back on the card it came from.
      const card = cardRef.current;
      const stub = card?.querySelector<HTMLElement>(".sw-pass-body");
      stub?.getAnimations().forEach((a) => a.cancel());
      if (stub) stub.style.clipPath = "";
      const face = card?.querySelector<HTMLElement>(".sw-card-fig");
      if (face) face.style.clipPath = "";
      if (card) delete card.dataset.torn;
      cardRef.current?.focus({ preventScroll: true });
    };
    if (!panel || reduced.current) return done();
    panel.animate([{ clipPath: "inset(0px 0px 0px 0px)" }, { clipPath: "inset(50% 50% 50% 50%)" }], { duration: 700, easing: EASE, fill: "forwards" }).onfinish = done;
  }, []);

  // Next project: a dark panel wipes up, the next title rises letter by letter, then the panel wipes away.
  const next = useCallback(() => {
    if (busy.current) return;
    const to = (shown + 1) % projects.length;
    const wipe = wipeRef.current;
    if (!wipe || reduced.current) {
      setShown(to);
      setIndex(to);
      panelRef.current?.scrollTo(0, 0);
      return;
    }
    busy.current = true;
    setIndex(to);
    wipe.style.visibility = "visible";
    wipe.animate([{ clipPath: "inset(100% 0 0 0)" }, { clipPath: "inset(0% 0 0 0)" }], { duration: 650, easing: EASE, fill: "forwards" }).onfinish = () => {
      wipe.querySelectorAll<HTMLElement>(".c").forEach((c, i) =>
        c.animate([{ transform: "translateY(110%) rotate(6deg)", opacity: 0 }, { transform: "none", opacity: 1 }], {
          duration: 750,
          delay: 60 + i * 38,
          easing: "cubic-bezier(.2,.8,.2,1)",
          fill: "both",
        }),
      );
      setTimeout(() => {
        setShown(to);
        panelRef.current?.scrollTo(0, 0);
        requestAnimationFrame(enter);
        wipe.animate([{ clipPath: "inset(0 0 0% 0)" }, { clipPath: "inset(0 0 100% 0)" }], { duration: 750, easing: EASE, fill: "forwards" }).onfinish = () => {
          wipe.style.visibility = "hidden";
          busy.current = false;
        };
      }, 1250);
    };
  }, [shown, projects.length, enter]);

  useEffect(() => {
    if (index < 0) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && close();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [index, close]);

  const p = shown >= 0 ? projects[shown] : null;
  const upcoming = index >= 0 ? projects[index] : null;
  const following = shown >= 0 ? projects[(shown + 1) % projects.length] : null;

  return (
    <>
      <div ref={panelRef} className="sw-proj" data-show={shown >= 0} role="dialog" aria-modal="true" aria-label={p?.name ?? t("dialog")}>
        {p && (
          <div className="sw-pv">
            <div className="sw-pv-l">
              <span className="sw-mono">
                {String(shown + 1).padStart(2, "0")} / {String(projects.length).padStart(2, "0")}
              </span>
              <h2 className="sw-d">{p.name}</h2>
              <div>
                <span className="sw-mono">{t("overview")}</span>
                <p className="sw-pv-lead">{p.intro ?? p.summary}</p>
              </div>
              <dl className="sw-pv-dl">
                <dt>{t("year")}</dt>
                <dd>{p.year}</dd>
                {p.facts.map((f) => (
                  <Fact key={f.label} label={f.label} value={f.value} />
                ))}
                <dt>{t("stack")}</dt>
                <dd>{p.stack.join(", ")}</dd>
                {p.links.length > 0 && (
                  <>
                    <dt>{t("links")}</dt>
                    <dd className="sw-pv-links">
                      {p.links.map((l) => (
                        <a key={l.href} href={l.href} target="_blank" rel="noreferrer">
                          {l.label}
                        </a>
                      ))}
                    </dd>
                  </>
                )}
              </dl>
              {p.story && (
                <Link className="sw-pv-story" href={`/projects/${p.story}`}>
                  {t("readStory")}
                </Link>
              )}
              {following && (
                <button type="button" className="sw-pv-next" onClick={next}>
                  <span className="sw-mono">{t("next")}</span>
                  <span className="sw-d">{following.name}</span>
                </button>
              )}
            </div>
            <div className="sw-pv-r">
              <Cover cover={p.cover} name={p.name} className="sw-pv-cover" />
              {p.flow && (
                <section className="sw-pv-block">
                  <span className="sw-mono">{t("howItWorks")}</span>
                  <h3>{p.flow.title}</h3>
                  <ol>
                    {p.flow.steps.map((s) => (
                      <li key={s}>{s}</li>
                    ))}
                  </ol>
                </section>
              )}
              {p.hardParts && p.hardParts.length > 0 && (
                <section className="sw-pv-block">
                  <span className="sw-mono">{t("hardParts")}</span>
                  <div className="sw-pv-hard">
                    {p.hardParts.map((h) => (
                      <div key={h.name}>
                        <h4>{h.name}</h4>
                        <p>{h.text}</p>
                      </div>
                    ))}
                  </div>
                </section>
              )}
            </div>
          </div>
        )}
      </div>
      <button ref={closeRef} type="button" className="sw-pv-x" data-show={shown >= 0} onClick={close} aria-label={t("close")}>
        <svg viewBox="0 0 16 16" aria-hidden="true">
          <path d="M3 3 13 13M13 3 3 13" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
        </svg>
      </button>
      <div ref={wipeRef} className="sw-wipe" aria-hidden="true">
        <div className="sw-w-in">
          <span className="sw-mono">
            {t("next")} | {String(index + 1).padStart(2, "0")} / {String(projects.length).padStart(2, "0")}
          </span>
          <p className="sw-d">
            {[...(upcoming?.name ?? "")].map((ch, i) => (
              <span key={i} className="c" style={{ "--i": i } as CSSProperties}>
                {ch === " " ? " " : ch}
              </span>
            ))}
          </p>
        </div>
      </div>
    </>
  );
}

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <>
      <dt>{label}</dt>
      <dd>{value}</dd>
    </>
  );
}
