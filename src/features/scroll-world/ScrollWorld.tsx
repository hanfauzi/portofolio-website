"use client";

/*
  Scroll-driven "camera flight". Native scroll moves a camera forward along Z; every <El> sits at a depth inside
  its <Station> and is projected to the screen each frame. A canvas draws the camera's path as one line through
  every station. With prefers-reduced-motion the stations render as an ordinary stacked page.

  CSS variables the engine writes on every visible <El>, all 0 to 1 unless noted:
    --k       how far the element still has to travel (1 = far away, 0 = resting)
    --arrive  how far the camera has come toward it
    --leave   how far the camera has gone past it
    --dp      eased "passed it" progress, for things that fly off
    --sp      spread while passing, overshoots past 1
  On every <Station>: --hold, progress through the rest stop.
*/

import { Fragment, useEffect, useRef, useState, type CSSProperties, type ElementType, type ReactNode } from "react";
import "./scroll-world.css";
import { paintCloud } from "./clouds";
import { FlightPreloader } from "./FlightPreloader";
import { PICK_FLIGHT_SCRIPT } from "./flight";

/** Fly the camera to a station by id. Works from anywhere on the page. */
export const go = (id: string) => window.dispatchEvent(new CustomEvent<string>("sw:go", { detail: id }));

type StationProps = {
  id?: string;
  label: string;
  /** Distance from the previous station, in focal lengths. 2.2 or more makes the line swing out and adds a rail tick. */
  gap?: number;
  /** How long the camera rests here, in viewport heights. */
  hold?: number;
  /** 0 to 1: how much the arrival eases in. */
  ease?: number;
  /** Where the line passes through, "x,y" as fractions of the viewport from its centre. */
  anchor?: string;
  mobileAnchor?: string;
  className?: string;
  children?: ReactNode;
};

export function Station({ id, label, gap = 3, hold = 0.6, ease = 1, anchor = "0,0", mobileAnchor, className = "", children }: StationProps) {
  return (
    <section
      id={id}
      className={`sw-st ${className}`}
      aria-label={label}
      data-label={label}
      data-gap={gap}
      data-hold={hold}
      data-ease={ease}
      data-a={anchor}
      data-ma={mobileAnchor}
    >
      {children}
    </section>
  );
}

type ElProps = {
  /** Resting position, "x,y" as fractions of the viewport from its centre. */
  p?: string;
  mobileP?: string;
  /** Extra depth behind the station, in focal lengths. Negative is closer. */
  z?: number;
  /** Offset it drifts in from while approaching, "x,y" in viewport fractions. */
  drift?: string;
  /** Degrees of rotateY while approaching. */
  tilt?: number;
  /** True perspective: deeper elements stay smaller instead of resting at full size. */
  abs?: boolean;
  className?: string;
  style?: CSSProperties;
  ariaHidden?: boolean;
  children: ReactNode;
};

export function El({ p = "0,0", mobileP, z = 0, drift = "0,0", tilt = 0, abs, className = "", style, ariaHidden, children }: ElProps) {
  return (
    <div
      className={`sw-el ${className}`}
      style={style}
      aria-hidden={ariaHidden || undefined}
      data-p={p}
      data-mp={mobileP}
      data-z={z}
      data-f={drift}
      data-r={tilt}
      data-abs={abs ? "1" : undefined}
    >
      {children}
    </div>
  );
}

/** Text split into words (.w) and letters (.c, each with --i) so letters can move one by one. */
export function Split({ text, as: Tag = "span", className = "", children }: { text: string; as?: ElementType; className?: string; children?: ReactNode }) {
  let i = 0;
  return (
    <Tag className={`split ${className}`}>
      <span className="sr-only">{text}</span>
      {children}
      {text.split(" ").map((word, wi) => (
        <Fragment key={wi}>
          {wi > 0 && " "}
          <span className="w" aria-hidden="true" style={{ "--wi": wi } as CSSProperties}>
            {[...word].map((ch, ci) => (
              <span key={ci} className="c" style={{ "--i": i++ } as CSSProperties}>
                {ch}
              </span>
            ))}
          </span>
        </Fragment>
      ))}
    </Tag>
  );
}

const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);
const smoother = (t: number) => {
  t = clamp(t, 0, 1);
  return t * t * t * (t * (t * 6 - 15) + 10);
};
const num = (v: string | undefined, d: number) => {
  const n = parseFloat(v ?? "");
  return Number.isNaN(n) ? d : n;
};
const vec = (v: string | undefined): [number, number] => {
  const [a, b] = (v || "0,0").split(",");
  return [num(a, 0), num(b, 0)];
};

// A low-poly airliner flown at the head of the flight path, in model space: r to the right, u up, f forward (the
// nose at f = 1). Triangles are [r, u, f] corners; ScrollWorld points it along the path in 3D and shades each face.
type V3 = [number, number, number];
const PLANE_TRIS: V3[][] = (() => {
  const tris: V3[][] = [];
  // Fuselage: hexagonal rings, tapering to the nose and to an upswept tail.
  const rings: [number, number, number][] = [[0.78, 0.1, 0], [0.4, 0.115, 0], [-0.55, 0.11, 0.01], [-0.86, 0.05, 0.06]];
  const ring = ([f, rad, lift]: [number, number, number]) =>
    Array.from({ length: 6 }, (_, i): V3 => [Math.cos((i / 6) * Math.PI * 2) * rad, Math.sin((i / 6) * Math.PI * 2) * rad + lift, f]);
  const R = rings.map(ring);
  for (let k = 0; k < R.length - 1; k++)
    for (let i = 0; i < 6; i++) {
      const j = (i + 1) % 6;
      tris.push([R[k][i], R[k][j], R[k + 1][j]], [R[k][i], R[k + 1][j], R[k + 1][i]]);
    }
  const nose: V3 = [0, -0.01, 1], tail: V3 = [0, 0.08, -1];
  for (let i = 0; i < 6; i++) {
    const j = (i + 1) % 6;
    tris.push([nose, R[0][i], R[0][j]], [tail, R[3][j], R[3][i]]);
  }
  // Swept wings with a little dihedral, tailplane, and fin.
  for (const side of [-1, 1]) {
    tris.push([[0.08 * side, -0.02, 0.26], [0.08 * side, -0.02, -0.12], [1 * side, 0.07, -0.36]], [[0.08 * side, -0.02, 0.26], [1 * side, 0.07, -0.36], [1 * side, 0.07, -0.22]]);
    tris.push([[0.05 * side, 0.04, -0.7], [0.05 * side, 0.04, -0.9], [0.38 * side, 0.07, -0.98]], [[0.05 * side, 0.04, -0.7], [0.38 * side, 0.07, -0.98], [0.38 * side, 0.07, -0.88]]);
  }
  tris.push([[0, 0.1, -0.6], [0, 0.1, -0.95], [0, 0.44, -1.02]], [[0, 0.1, -0.6], [0, 0.44, -1.02], [0, 0.44, -0.9]]);
  return tris;
})();
const norm3 = (v: V3): V3 => {
  const l = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
};
const cross3 = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const sub3 = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
// World light: from above and a little in front. Screen y points down, so "above" is negative y.
const LIGHT = norm3([-0.35, -0.85, -0.4]);
function rgbOf(color: string): [number, number, number] {
  const m = color.match(/\d+(\.\d+)?/g);
  if (color.startsWith("rgb") && m) return [+m[0], +m[1], +m[2]];
  const h = color.replace("#", "");
  const n = parseInt(h.length === 3 ? h.replace(/./g, "$&$&") : h, 16) || 0x296cd8;
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

// The sky over the flight, keyed to how far along it the camera is (0 at take-off, 1 on landing). The day flight goes
// from a pale morning through a bright noon to a warm afternoon; the night flight leaves at dusk, with an orange glow
// low on the horizon, and flies on through blue hour into deep night. Colours are RGB; the rest are 0-1 amounts.
// The stacked (reduced-motion) page uses the fixed day and night palettes in scroll-world.css instead.
type Sky = Record<string, number[]>;
const SKY_KEYS = ["bg", "ink", "muted", "hair", "line", "paper", "sky-top", "sky-mid", "horizon", "warm", "clouds", "cloud-dim", "stars"];
const sky = (bg: number[], ink: number[], muted: number[], hair: number[], line: number[], paper: number[], top: number[], mid: number[], horizon: number[], warm: number, clouds: number, dim: number, stars: number): Sky =>
  Object.fromEntries(SKY_KEYS.map((k, i) => [k, [bg, ink, muted, hair, line, paper, top, mid, horizon, [warm], [clouds], [dim], [stars]][i]]));
const DAY: [number, Sky][] = [
  [0, sky([244, 248, 252], [15, 23, 42], [71, 85, 105], [203, 213, 225], [41, 108, 216], [255, 255, 255], [196, 221, 244], [226, 237, 248], [244, 248, 252], 0, 1, 0, 0)],
  [0.5, sky([248, 250, 252], [15, 23, 42], [71, 85, 105], [203, 213, 225], [41, 108, 216], [255, 255, 255], [158, 203, 242], [214, 232, 250], [248, 250, 252], 0, 1, 0, 0)],
  [0.8, sky([250, 246, 239], [20, 23, 38], [86, 82, 98], [222, 214, 204], [41, 102, 206], [255, 253, 249], [232, 204, 166], [246, 228, 206], [250, 240, 226], 0.5, 1, 0, 0)],
  [1, sky([252, 241, 228], [28, 22, 30], [104, 82, 76], [234, 210, 186], [38, 92, 196], [255, 250, 243], [242, 172, 116], [250, 210, 170], [252, 230, 204], 1, 1, 0, 0)],
];
const NIGHT: [number, Sky][] = [
  [0, sky([48, 39, 68], [244, 238, 246], [204, 190, 212], [82, 68, 104], [150, 186, 252], [64, 52, 88], [66, 60, 112], [122, 82, 112], [236, 132, 80], 1, 0.55, 0.4, 0)],
  [0.35, sky([22, 36, 76], [230, 236, 245], [164, 176, 204], [44, 58, 100], [110, 162, 240], [32, 48, 92], [16, 28, 66], [30, 50, 100], [70, 82, 140], 0.15, 0, 0.6, 0.55)],
  [1, sky([7, 12, 26], [230, 236, 245], [140, 154, 180], [30, 40, 62], [110, 162, 240], [18, 28, 50], [3, 7, 17], [8, 14, 30], [14, 22, 44], 0, 0, 0.6, 1)],
];
function skyAt(stops: [number, Sky][], t: number): Sky {
  let i = 1;
  while (i < stops.length - 1 && t > stops[i][0]) i++;
  const [t0, a] = stops[i - 1], [t1, b] = stops[i];
  const u = Math.min(1, Math.max(0, (t - t0) / (t1 - t0)));
  const e = u * u * (3 - 2 * u);
  return Object.fromEntries(SKY_KEYS.map((k) => [k, lerp3(a[k], b[k], e)]));
}
const lerp3 = (a: number[], b: number[], t: number) => a.map((v, i) => v + (b[i] - v) * t);

type StationData = {
  sec: HTMLElement;
  id: string;
  label: string;
  z: number;
  gap: number;
  hold: number;
  ease: number;
  ax: number;
  ay: number;
  sHold: number;
  holdPx: number;
};

type JetData = { plane: HTMLElement; trail: HTMLElement | null; title: HTMLElement; chars: [HTMLElement, number, number][] };
type DropData = {
  wrap: HTMLElement;
  title: HTMLElement;
  plane: HTMLElement;
  chars: HTMLElement[];
  home: [number, number][];
  fs: number;
  last: number;
};

/** One name on the departures board: its letter tiles, the final text and its row (rows further down flip later). */
type FlapRow = { tiles: HTMLElement[]; text: string; row: number; last: string };

type ElData = {
  el: HTMLElement;
  st: StationData;
  x: number;
  y: number;
  zo: number;
  z: number;
  fx: number;
  fy: number;
  r: number;
  abs: boolean;
  vis: boolean;
  jet: JetData | null;
  drop: DropData | null;
  flaps: FlapRow[] | null;
  pose: HTMLElement | null;
};
type Key = { s: number; zc: number; ease: number };
type Pt = { z: number; x: number; y: number };
/** A point on the flight path, with L the distance flown from the start (for the contrail's dashes). */
type PathPt = Pt & { L: number };
type Tick = { top: number };

function offsetIn(el: HTMLElement, root: HTMLElement) {
  let x = 0, y = 0;
  let n: HTMLElement | null = el;
  while (n && n !== root) {
    x += n.offsetLeft;
    y += n.offsetTop;
    n = n.offsetParent as HTMLElement | null;
  }
  return [x, y];
}

function measureJet(j: JetData) {
  const w = j.title.offsetWidth || 1;
  j.chars = Array.from(j.title.querySelectorAll<HTMLElement>(".c")).map((c) => {
    const [x] = offsetIn(c, j.title);
    return [c, (x / w) * 100, (c.offsetWidth / w) * 100];
  });
}

/** The jet crosses the top of the title, filling each outlined letter as it passes, then climbs away. */
function updateJet(j: JetData, arrive: number, climb: number) {
  const left = arrive * 96 + climb * 40;
  const lift = -1.4 * climb - 2.6 * climb * climb;
  j.plane.style.left = `${left.toFixed(2)}%`;
  j.plane.style.transform = `translate(-50%, ${lift.toFixed(3)}em) rotate(${(-climb * 24).toFixed(1)}deg)`;
  j.plane.style.visibility = arrive > 0.001 ? "inherit" : "hidden";
  if (j.trail) {
    j.trail.style.width = `${Math.min(left, 100).toFixed(2)}%`;
    j.trail.style.opacity = (1 - smoother(climb * 1.4)).toFixed(3);
  }
  const reach = Math.min(left, 100);
  for (const [c, l, w] of j.chars) c.style.setProperty("--cf", `${(clamp((reach - l) / w, 0, 1) * 100).toFixed(1)}%`);
}

function measureDrop(d: DropData) {
  d.fs = parseFloat(getComputedStyle(d.title).fontSize) || 100;
  d.home = d.chars.map((c) => {
    const [x, y] = offsetIn(c, d.wrap);
    return [x + c.offsetWidth / 2, y + c.offsetHeight / 2];
  });
  d.last = -1;
}

/*
  Contact title: a cargo plane flies in from the right with every letter hanging below it on a cable, in reading
  order from the top. Passing over each letter's place it releases the bottom one, which tumbles down, lands with a
  small squash and settles. a runs 0 to 1 through the contact stop.
*/
function updateDrop(d: DropData, a: number) {
  if (d.last === a || !d.home.length) return;
  d.last = a;
  const t = d.fs;
  const r = d.wrap.getBoundingClientRect();
  const scl = r.width / Math.max(1, d.wrap.offsetWidth);
  const pw = d.plane.offsetWidth, ph = d.plane.offsetHeight;
  const a0 = 0.04, a1 = 0.9, T = 0.085;
  const W0 = -r.left / scl - pw, W1 = (window.innerWidth - r.left) / scl + pw;
  const X = (q: number) => W1 + (W0 - W1) * clamp((q - a0) / (a1 - a0), 0, 1);
  const at = (x: number) => a0 + ((a1 - a0) * (W1 - x)) / (W1 - W0);
  const drops = d.home.map((h) => at(h[0]));
  const hanging = drops.filter((v) => a < v).length;
  const px = X(a);
  const gap = 0.3 * t;
  const small = 0.32;
  // The plane comes down into view with the stack below it, and climbs away once the last letter is down.
  const enter = 1 - smoother((a - a0) / 0.25);
  const leave = smoother((a - (a1 - 0.12)) / 0.12);
  const hookY = d.home[0][1] - 0.55 * t - hanging * gap - enter * ((window.innerHeight * 0.6) / scl + hanging * gap) - leave * t;
  const phase = a * 26;

  let j = 0;
  d.chars.forEach((c, i) => {
    const [hx, hy] = d.home[i];
    let x: number, y: number, sx: number, sy: number, rot: number;
    if (a < drops[i]) {
      // Hanging: the stack swings like a chain, each letter a little behind the one above it.
      const swing = Math.sin(phase - j * 0.45);
      x = px + swing * 0.018 * t * Math.pow(j + 1, 0.8);
      y = hookY + (j + 0.5) * gap;
      sx = sy = small;
      rot = swing * 5;
      j++;
    } else {
      const be = clamp((a - drops[i]) / T, 0, 1);
      const x0 = X(drops[i]);
      const y0 = hookY + gap * (hanging + 0.5);
      // Released with the plane's speed: it drifts ahead, then settles back onto its place.
      x = x0 + (hx - x0) * smoother(be) - Math.sin(Math.PI * be) * 0.18 * t;
      y = y0 + (hy - y0) * be * be;
      sx = sy = small + (1 - small) * smoother(Math.min(1, be * 1.5));
      rot = (i % 2 ? 1 : -1) * (1 - smoother(be)) * 34;
      if (be >= 1) {
        const q = clamp((a - drops[i] - T) / 0.035, 0, 1);
        const impact = Math.max(0, 1 - q * 3);
        y -= Math.sin(Math.PI * q) * 0.05 * t;
        sx *= 1 + 0.1 * impact;
        sy *= 1 - 0.16 * impact;
      }
    }
    const dx = x - hx, dy = y - hy;
    c.style.visibility = a > a0 ? "" : "hidden";
    c.style.transform =
      Math.abs(dx) < 0.05 && Math.abs(dy) < 0.05 && sx > 0.999 && sy > 0.999 && sx < 1.001 && sy < 1.001 && Math.abs(rot) < 0.05
        ? "none"
        : `translate(${dx.toFixed(1)}px,${dy.toFixed(1)}px) rotate(${rot.toFixed(1)}deg) scale(${sx.toFixed(3)},${sy.toFixed(3)})`;
  });

  d.plane.style.visibility = a > a0 && a < a1 ? "inherit" : "hidden";
  // Nose down while it descends, nose up as it climbs out, and a slight bob in between.
  const pitch = -7 * enter + 9 * leave + Math.sin(phase * 0.7) * 0.8;
  // The hook (bottom of the cable) sits at 75% of the plane's width.
  d.plane.style.transform = `translate(${(px - pw * 0.75).toFixed(1)}px,${(hookY - ph).toFixed(1)}px) rotate(${pitch.toFixed(2)}deg)`;
}

const FLAP_GLYPHS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";

/*
  Departures board: each tile flips through letters and settles on its own, left to right and row by row, as the
  camera arrives. The letters are a pure function of a (0 to 1), so a paused scroll shows a steady board.
*/
function updateFlaps(rows: FlapRow[], a: number) {
  const step = Math.floor(a * 40);
  for (const r of rows) {
    let out = "";
    for (let c = 0; c < r.text.length; c++) {
      const settle = 0.12 + r.row * 0.022 + c * 0.016;
      if (a >= settle) out += r.text[c];
      else if (a < settle - 0.16) out += " ";
      else out += FLAP_GLYPHS[(c * 7 + r.row * 13 + step * 11) % FLAP_GLYPHS.length];
    }
    if (out === r.last) continue;
    for (let c = 0; c < r.tiles.length; c++) if (out[c] !== r.last[c]) r.tiles[c].textContent = out[c] ?? " ";
    r.last = out;
  }
}

type Mode = "pending" | "static" | "3d";

export function ScrollWorld({ children, className = "" }: { children: ReactNode; className?: string }) {
  const rootRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const spacerRef = useRef<HTMLDivElement>(null);
  const hudRef = useRef<HTMLDivElement>(null);
  const altRef = useRef<HTMLElement>(null);
  const [mode, setMode] = useState<Mode>("pending");
  const [ticks, setTicks] = useState<Tick[]>([]);
  const [now, setNow] = useState({ n: 1, label: "" });

  useEffect(() => {
    setMode(matchMedia("(prefers-reduced-motion: reduce)").matches ? "static" : "3d");
  }, []);

  // The hero letters rise once the site's preloader starts to leave, so the intro is not played behind it.
  useEffect(() => {
    if (mode === "pending") return;
    const root = rootRef.current!;
    let raf = 0;
    const check = () => {
      const pre = document.getElementById("hnf-preloader");
      if (!pre || pre.style.opacity === "0") root.classList.add("sw-intro");
      else raf = requestAnimationFrame(check);
    };
    check();
    return () => cancelAnimationFrame(raf);
  }, [mode]);

  // Static mode: "go" is a plain scroll to the section.
  useEffect(() => {
    if (mode !== "static") return;
    const onGo = (e: Event) => {
      const id = (e as CustomEvent<string>).detail;
      document.getElementById(id)?.scrollIntoView({ block: "start" });
    };
    window.addEventListener("sw:go", onGo);
    return () => window.removeEventListener("sw:go", onGo);
  }, [mode]);

  useEffect(() => {
    if (mode !== "3d") return;
    const root = rootRef.current!;
    const canvas = canvasRef.current!;
    const spacer = spacerRef.current!;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      setMode("static");
      return;
    }

    const html = document.documentElement;
    html.classList.add("sw-3d");
    const prevBehavior = html.style.scrollBehavior;
    html.style.scrollBehavior = "auto";
    const prevRestoration = history.scrollRestoration;
    history.scrollRestoration = "manual";
    window.scrollTo(0, 0);

    let vw = 0, vh = 0, p = 900, mobile = false;
    let stations: StationData[] = [];
    let majors: StationData[] = [];
    let els: ElData[] = [];
    let keys: Key[] = [];
    let path: PathPt[] = [];
    let total = 0, zEnd = 0, K = 0;
    let dirty = true;
    let lastCam = NaN, lastReach = NaN, lastT = -1, lastNight = -1;
    // Day or night flight: eases over about a second when the visitor flips the switch in the bar.
    let night = root.dataset.flight === "night" ? 1 : 0;
    let currentMajor = -1;
    let lastAlt = -1;
    // Bank: the camera rolls a little into the turns of the path while it is moving, and levels out at each stop.
    let bank = 0, lastBank = 0, prevCam = NaN;
    let start = performance.now();
    let introStarted = false;

    function measure() {
      const progress = total ? clamp(window.scrollY / total, 0, 1) : 0;
      vw = window.innerWidth;
      vh = window.innerHeight;
      mobile = vw < 760;
      p = mobile ? 900 : clamp(vw * 0.8, 900, 1400);
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = vw * dpr;
      canvas.height = vh * dpr;
      ctx!.setTransform(dpr, 0, 0, dpr, 0, 0);

      // Lock every title word to its final width, so the width animation never re-wraps a line.
      const words = Array.from(root.querySelectorAll<HTMLElement>(".split .w"));
      root.classList.add("sw-measure");
      words.forEach((w) => (w.style.width = ""));
      const widths = words.map((w) => parseFloat(getComputedStyle(w).width) || w.offsetWidth);
      words.forEach((w, i) => (w.style.width = `${widths[i].toFixed(2)}px`));

      stations = [];
      els = [];
      let z = 0;
      root.querySelectorAll<HTMLElement>(".sw-st").forEach((sec, i) => {
        const gap = num(sec.dataset.gap, 3);
        if (i) z += gap * p;
        const [ax, ay] = vec(mobile && sec.dataset.ma ? sec.dataset.ma : sec.dataset.a);
        const st: StationData = {
          sec, id: sec.id, label: sec.dataset.label || "", z, gap,
          hold: num(sec.dataset.hold, 0.6), ease: num(sec.dataset.ease, 1),
          ax, ay, sHold: 0, holdPx: 0,
        };
        stations.push(st);
        sec.querySelectorAll<HTMLElement>(".sw-el").forEach((el) => {
          const [x, y] = vec(mobile && el.dataset.mp ? el.dataset.mp : el.dataset.p);
          const zo = num(el.dataset.z, 0);
          const [fx, fy] = vec(el.dataset.f);
          el.style.visibility = "hidden";
          const jetPlane = el.querySelector<HTMLElement>(".sw-jet");
          const jet: JetData | null = jetPlane
            ? { plane: jetPlane, trail: el.querySelector<HTMLElement>(".sw-trail"), title: jetPlane.closest<HTMLElement>(".sw-jet-title")!, chars: [] }
            : null;
          if (jet) measureJet(jet);
          const wrap = el.querySelector<HTMLElement>(".sw-drop");
          const drop: DropData | null = wrap
            ? {
                wrap,
                title: wrap.querySelector<HTMLElement>(".split")!,
                plane: wrap.querySelector<HTMLElement>(".sw-cargo")!,
                chars: Array.from(wrap.querySelectorAll<HTMLElement>(".c")),
                home: [], fs: 100, last: -1,
              }
            : null;
          if (drop) {
            drop.chars.forEach((c) => (c.style.transform = ""));
            measureDrop(drop);
          }
          const flapEls = Array.from(el.querySelectorAll<HTMLElement>("[data-flap]"));
          const flaps: FlapRow[] | null = flapEls.length
            ? flapEls.map((f, row) => ({ tiles: Array.from(f.querySelectorAll<HTMLElement>("i")), text: f.dataset.flap || "", row: num(f.dataset.row, row), last: "" }))
            : null;
          els.push({
            el, st, x, y, zo, z: z + zo * p,
            fx: mobile ? fx * 0.5 : fx, fy,
            r: mobile ? 0 : num(el.dataset.r, 0),
            abs: el.dataset.abs === "1", vis: false, jet, drop, flaps,
            pose: el.querySelector<HTMLElement>("[data-pose]"),
          });
        });
      });

      // Letter positions above (the jet's fill) were read at full width too; back to the animated width.
      root.classList.remove("sw-measure");

      // Camera keyframes: travel to each station, then rest there while the reader keeps scrolling.
      keys = [];
      let s = 0;
      const travel = mobile ? 0.52 : 0.46;
      stations.forEach((st, i) => {
        const zc = st.z - p;
        if (i) s += st.gap * travel * vh;
        keys.push({ s, zc: zc - (i ? 0.11 * p : 0), ease: i ? st.ease * 0.45 : 0 });
        st.sHold = s;
        st.holdPx = st.hold * vh * 0.55;
        s += st.holdPx;
        keys.push({ s, zc: zc + (i === 0 ? 0.18 : 0.11) * p, ease: 0 });
      });
      total = s;
      spacer.style.height = `${total + vh}px`;

      // The line: anchors at each station, swinging wide between far-apart ones.
      const anchors: Pt[] = [{ z: stations[0].z, x: stations[0].ax * vw, y: stations[0].ay * vh }];
      let side = 1;
      for (let i = 1; i < stations.length; i++) {
        const a = stations[i - 1], b = stations[i];
        if (b.gap >= 2.2) {
          side = -side;
          anchors.push({ z: (a.z + b.z) / 2, x: side * (mobile ? 0.85 : 1.05) * vw, y: (side > 0 ? -0.42 : 0.46) * vh });
        }
        anchors.push({ z: b.z, x: b.ax * vw, y: b.ay * vh });
      }
      zEnd = anchors[anchors.length - 1].z;
      const n = anchors.length;
      const tx: number[] = [], ty: number[] = [];
      for (let i = 0; i < n; i++) {
        const a = anchors[Math.max(0, i - 1)], b = anchors[Math.min(n - 1, i + 1)];
        const dz = Math.max(1, b.z - a.z);
        tx[i] = i === 0 || i === n - 1 ? 0 : (b.x - a.x) / dz;
        ty[i] = i === 0 || i === n - 1 ? 0 : (b.y - a.y) / dz;
      }
      const raw: Pt[] = [];
      for (let i = 0; i < n - 1; i++) {
        const a = anchors[i], b = anchors[i + 1];
        const S = Math.max(1, b.z - a.z);
        const steps = Math.max(24, Math.round((S / p) * 40));
        for (let k = 0; k < steps; k++) {
          const t = k / steps, t2 = t * t, t3 = t2 * t;
          const h00 = 2 * t3 - 3 * t2 + 1, h10 = t3 - 2 * t2 + t, h01 = -2 * t3 + 3 * t2, h11 = t3 - t2;
          raw.push({
            z: a.z + S * t,
            x: h00 * a.x + h10 * S * tx[i] + h01 * b.x + h11 * S * tx[i + 1],
            y: h00 * a.y + h10 * S * ty[i] + h01 * b.y + h11 * S * ty[i + 1],
          });
        }
      }
      raw.push(anchors[n - 1]);
      let L = 0;
      path = raw.map((pt, i) => {
        if (i) L += Math.hypot(pt.x - raw[i - 1].x, pt.y - raw[i - 1].y, pt.z - raw[i - 1].z);
        return { ...pt, L };
      });

      // Rail ticks: the big stops, counted once per section (the first project card shares "Work" with its heading).
      majors = stations.filter((st, i) => (i === 0 || st.gap >= 2.2) && st.label !== stations[i - 1]?.label);
      setTicks(majors.map((st) => ({ top: total ? (st.sHold / total) * 100 : 0 })));
      currentMajor = -1;
      K = progress * total;
      if (progress > 0) window.scrollTo(0, K);
      dirty = true;
      wake();
    }

    /** Horizontal position of the flight path at depth z, as a fraction of the screen width. */
    function pathXAt(z: number) {
      if (!path.length) return 0;
      let lo = 0, hi = path.length - 1;
      if (z <= path[0].z) return path[0].x / vw;
      if (z >= path[hi].z) return path[hi].x / vw;
      while (hi - lo > 1) {
        const mid = (lo + hi) >> 1;
        if (path[mid].z <= z) lo = mid;
        else hi = mid;
      }
      const a = path[lo], b = path[hi];
      return (a.x + ((b.x - a.x) * (z - a.z)) / Math.max(1, b.z - a.z)) / vw;
    }

    function cameraAt(s: number) {
      if (s <= keys[0].s) return keys[0].zc;
      for (let i = 1; i < keys.length; i++) {
        const a = keys[i - 1], b = keys[i];
        if (s <= b.s) {
          let t = (s - a.s) / Math.max(1, b.s - a.s);
          t = t * (1 - b.ease) + smoother(t) * b.ease;
          return a.zc + (b.zc - a.zc) * t;
        }
      }
      return keys[keys.length - 1].zc;
    }

    let cloudOp = 1;
    function applySky(cam: number) {
      const t = zEnd > 0 ? clamp(cam / zEnd, 0, 1) : 0;
      if (Math.abs(t - lastT) < 0.002 && Math.abs(night - lastNight) < 0.003) return;
      lastT = t;
      lastNight = night;
      const d = skyAt(DAY, t), n = skyAt(NIGHT, t);
      for (const k of SKY_KEYS) {
        const v = lerp3(d[k], n[k], night);
        root.style.setProperty(`--${k}`, v.length === 3 ? `rgb(${v.map(Math.round).join(",")})` : v[0].toFixed(3));
      }
      cloudOp = lerp3(d.clouds, n.clouds, night)[0];
      root.style.setProperty("--night", night.toFixed(3));
    }

    // The flight path: a dashed contrail in perspective, with the plane flying at its far end.
    function drawLine(cam: number, reach: number) {
      const c = ctx!;
      c.clearRect(0, 0, vw, vh);
      const color = getComputedStyle(root).getPropertyValue("--line").trim() || "#296cd8";
      const cx = vw / 2, cy = vh / 2, near = 0.1 * p;
      const far = Math.min(cam + reach, zEnd);
      const on = 0.055 * p, period = 0.09 * p;
      c.save();
      // The whole scene rolls with the camera's bank.
      c.translate(cx, cy);
      c.rotate(bank);
      c.translate(-cx, -cy);
      c.strokeStyle = color;
      c.fillStyle = color;
      c.lineCap = "round";
      let prev: { X: number; Y: number; L: number } | null = null;
      let head: { at: V3; dir: V3; d: number } | null = null;
      let prevW: V3 | null = null, prevDir: V3 | null = null, turn = 0;
      for (let i = 0; i < path.length; i++) {
        let pt = path[i];
        if (pt.z < cam + near) { prev = null; prevW = null; continue; }
        if (pt.z > far) {
          if (!prev || i === 0) break;
          const a = path[i - 1];
          const t = (far - a.z) / Math.max(1, pt.z - a.z);
          pt = { z: far, x: a.x + (pt.x - a.x) * t, y: a.y + (pt.y - a.y) * t, L: a.L + (pt.L - a.L) * t };
        }
        const d = pt.z - cam;
        const k = p / d;
        const X = cx + pt.x * k, Y = cy + pt.y * k;
        if (prev) {
          const alpha = (1 - 0.82 * smoother((d - 1.2 * p) / Math.max(1, reach - 1.2 * p))) * smoother((d - near) / (0.3 * p));
          if (alpha > 0.01) {
            c.globalAlpha = alpha;
            c.lineWidth = clamp(2.2 * k, 0.5, 6);
            // Only the "on" stretches of each dash period are drawn, split where a dash starts or ends mid-segment.
            const L0 = prev.L, L1 = pt.L, span = Math.max(1e-6, L1 - L0);
            let l = L0;
            c.beginPath();
            while (l < L1) {
              const ph = l % period;
              const stop = Math.min(L1, l - ph + (ph < on ? on : period));
              if (ph < on) {
                const t0 = (l - L0) / span, t1 = (stop - L0) / span;
                c.moveTo(prev.X + (X - prev.X) * t0, prev.Y + (Y - prev.Y) * t0);
                c.lineTo(prev.X + (X - prev.X) * t1, prev.Y + (Y - prev.Y) * t1);
              }
              l = stop + 1e-6;
            }
            c.stroke();
          }
          if (prevW) {
            const dir = norm3(sub3([pt.x, pt.y, pt.z], prevW));
            // How hard the path is turning sideways, for the bank.
            if (prevDir) turn = turn * 0.6 + (dir[0] - prevDir[0]) * 0.4;
            prevDir = dir;
            head = { at: [pt.x, pt.y, pt.z], dir, d };
          }
        }
        prev = { X, Y, L: pt.L };
        prevW = [pt.x, pt.y, pt.z];
        if (pt.z >= far) break;
      }
      c.globalAlpha = 1;
      if (head) drawPlane(c, head, turn, color, cam, cx, cy, near);
      c.restore();
    }

    // The plane at the head of the path, as a small 3D model: nose along the path's direction (so it shows its tail
    // when the path runs away into depth and its side when it crosses the screen), banked into the turns, projected
    // with the same camera as the path and shaded face by face.
    function drawPlane(c: CanvasRenderingContext2D, head: { at: V3; dir: V3; d: number }, turn: number, color: string, cam: number, cx: number, cy: number, near: number) {
      const f = head.dir;
      let r = cross3([0, -1, 0], f);
      if (Math.hypot(...r) < 1e-3) r = [1, 0, 0];
      r = norm3(r);
      let u = cross3(f, r);
      const roll = clamp(turn * 26, -0.75, 0.75);
      const cr = Math.cos(roll), sr = Math.sin(roll);
      [r, u] = [norm3([r[0] * cr + u[0] * sr, r[1] * cr + u[1] * sr, r[2] * cr + u[2] * sr]), norm3([u[0] * cr - r[0] * sr, u[1] * cr - r[1] * sr, u[2] * cr - r[2] * sr])];
      // On screen the plane keeps roughly the size the flat icon had: a wingspan of 24 to 60px.
      const size = clamp((1.8 * p) / head.d, 0.95, 2.4);
      const S = (13 * size * head.d) / p;
      const [cr0, cg0, cb0] = rgbOf(color);
      const faces: { pts: [number, number][]; depth: number; shade: number }[] = [];
      for (const tri of PLANE_TRIS) {
        const w = tri.map(([a, b, e]): V3 => [
          head.at[0] + S * (r[0] * a + u[0] * b + f[0] * e),
          head.at[1] + S * (r[1] * a + u[1] * b + f[1] * e),
          head.at[2] + S * (r[2] * a + u[2] * b + f[2] * e),
        ]);
        let depth = 0, ok = true;
        const pts = w.map(([x, y, z]): [number, number] => {
          const d = z - cam;
          if (d < near * 0.5) ok = false;
          depth += d;
          return [cx + (x * p) / d, cy + (y * p) / d];
        });
        if (!ok) return;
        const n = norm3(cross3(sub3(w[1], w[0]), sub3(w[2], w[0])));
        const lit = Math.abs(n[0] * LIGHT[0] + n[1] * LIGHT[1] + n[2] * LIGHT[2]);
        faces.push({ pts, depth, shade: 0.62 + 0.5 * lit });
      }
      faces.sort((a, b) => b.depth - a.depth);
      c.lineJoin = "round";
      c.lineWidth = 0.6;
      for (const { pts, shade } of faces) {
        const tone = shade > 1 ? `rgb(${[cr0, cg0, cb0].map((v) => Math.round(v + (255 - v) * (shade - 1) * 1.6)).join(",")})` : `rgb(${[cr0, cg0, cb0].map((v) => Math.round(v * shade)).join(",")})`;
        c.fillStyle = tone;
        c.strokeStyle = tone;
        c.beginPath();
        c.moveTo(pts[0][0], pts[0][1]);
        c.lineTo(pts[1][0], pts[1][1]);
        c.lineTo(pts[2][0], pts[2][1]);
        c.closePath();
        c.fill();
        c.stroke();
      }
    }

    // Day-flight clouds: a loop of cumulus placed in depth, wide of the centre line so the content stays clear. They
    // grow as the camera nears and fade out just before it would fly into them.
    type Cloud = { el: HTMLCanvasElement; x: number; y: number; z: number; s: number; vis: boolean };
    let clouds: Cloud[] = [];
    const cloudBox = root.querySelector<HTMLElement>(".sw-clouds");
    function buildClouds() {
      if (!cloudBox) return;
      const sprites = [11, 23, 37, 51, 67].map((seed) => paintCloud(seed));
      const n = mobile ? 7 : 11;
      let r = 7;
      const rand = () => ((r = (r * 9301 + 49297) % 233280) / 233280);
      clouds = Array.from({ length: n }, (_, i) => {
        const src = sprites[i % sprites.length];
        const el = document.createElement("canvas");
        el.width = src.width;
        el.height = src.height;
        const c = el.getContext("2d")!;
        if (i % 2) {
          c.translate(src.width, 0);
          c.scale(-1, 1);
        }
        c.drawImage(src, 0, 0);
        cloudBox.appendChild(el);
        const side = i % 2 ? 1 : -1;
        return { el, x: side * (0.42 + rand() * 0.75), y: -0.55 + rand() * 1.25, z: ((i + rand() * 0.8) / n) * CLOUD_SPAN, s: 0.38 + rand() * 0.34, vis: false };
      });
      dirty = true;
      wake();
    }
    const CLOUD_SPAN = 7;
    function renderClouds(cam: number) {
      if (!clouds.length) return;
      const hidden = cloudOp < 0.005;
      const cx = vw / 2, cy = vh / 2;
      const cosB = Math.cos(bank), sinB = Math.sin(bank);
      const span = CLOUD_SPAN * p;
      for (const c of clouds) {
        const d = ((((c.z * p - cam) % span) + span) % span) + 0.2 * p;
        const op = (1 - smoother((d - 4.6 * p) / (1.6 * p))) * smoother((d - 0.3 * p) / (0.7 * p));
        if (hidden || op < 0.01) {
          if (c.vis) { c.el.style.visibility = "hidden"; c.vis = false; }
          continue;
        }
        if (!c.vis) { c.el.style.visibility = "visible"; c.vis = true; }
        const k = p / d;
        const X0 = c.x * vw * k, Y0 = c.y * vh * k;
        const X = cx + X0 * cosB - Y0 * sinB, Y = cy + X0 * sinB + Y0 * cosB;
        const st = c.el.style;
        st.width = `${(c.s * vw).toFixed(0)}px`;
        st.opacity = op.toFixed(3);
        st.transform = `translate3d(${X.toFixed(1)}px,${Y.toFixed(1)}px,0) translate(-50%,-50%) rotate(${bank.toFixed(4)}rad) scale(${k.toFixed(4)})`;
      }
    }

    function renderEls(cam: number) {
      const cx = vw / 2, cy = vh / 2;
      const cosB = Math.cos(bank), sinB = Math.sin(bank);
      for (const e of els) {
        const d = e.z - cam;
        const base = p * (1 + e.zo);
        const o = d - base;
        if (d < 0.16 * p || o > 2.7 * p) {
          if (e.vis) { e.el.style.visibility = "hidden"; e.vis = false; }
          continue;
        }
        const k = (e.abs ? p : base) / d;
        const s = o > 0 ? smoother(o / (1.9 * p)) : 0;
        const X0 = (e.x + e.fx * s) * vw * k;
        const Y0 = (e.y + e.fy * s) * vh * k;
        const X = cx + X0 * cosB - Y0 * sinB;
        const Y = cy + X0 * sinB + Y0 * cosB;
        const A = Math.min(1.7, Math.max(1, e.st.gap * 0.82)) * p;
        const op = o > 0 ? 1 - smoother((o - 0.45 * A) / (0.55 * A)) : 1 - smoother((-o - 0.22 * p) / (0.42 * p));
        if (op < 0.01) {
          if (e.vis) { e.el.style.visibility = "hidden"; e.vis = false; }
          continue;
        }
        if (!e.vis) { e.el.style.visibility = "visible"; e.vis = true; }
        const arrive = clamp((0.55 * p - o) / (0.65 * p), 0, 1);
        const g = Math.max(0, (-o - 0.03 * p) / (0.38 * p));
        const spread = g < 1 ? 3 * g * g - 2 * g * g * g + 0.35 * (g * g * g - g * g) : 1 + 0.35 * (g - 1);
        const st = e.el.style;
        st.opacity = op.toFixed(3);
        st.transform = `translate3d(${X.toFixed(1)}px,${Y.toFixed(1)}px,0) translate(-50%,-50%) rotate(${bank.toFixed(4)}rad) perspective(1100px) rotateY(${(e.r * s).toFixed(2)}deg) scale(${k.toFixed(4)})`;
        st.setProperty("--k", s.toFixed(3));
        st.setProperty("--arrive", arrive.toFixed(3));
        st.setProperty("--leave", smoother((-o - 0.05 * p) / (0.3 * p)).toFixed(3));
        st.setProperty("--dp", smoother((-o - 0.03 * p) / (0.38 * p)).toFixed(3));
        st.setProperty("--sp", spread.toFixed(3));
        st.pointerEvents = op > 0.6 && k < 1.6 ? "auto" : "none";
        if (e.jet) updateJet(e.jet, arrive, clamp((-o - 0.1 * p) / (0.42 * p), 0, 1));
        if (e.flaps) updateFlaps(e.flaps, clamp((0.9 * p - o) / (0.95 * p), 0, 1));
        if (e.pose) {
          // A flipbook scrubbed by the scroll: standing as he flies in, starting to explain as he arrives (frames
          // 1-3), then turning, raising a hand and shading his eyes to look ahead as the camera leaves (4-6).
          // Scrolling back plays it backwards.
          const go = clamp((-o + 0.04 * p) / (0.42 * p), 0, 1);
          const pose = go > 0.12 ? 4 + Math.min(2, Math.floor(((go - 0.12) / 0.6) * 3)) : arrive > 0.8 ? 3 : arrive > 0.55 ? 2 : 1;
          if (e.pose.dataset.pose !== String(pose)) e.pose.dataset.pose = String(pose);
        }
      }
    }

    function renderStations(s: number) {
      for (const st of stations) {
        st.sec.style.setProperty("--hold", clamp((s - st.sHold) / Math.max(1, st.holdPx), 0, 1).toFixed(3));
      }
      for (const e of els) {
        if (!e.drop) continue;
        const st = e.st;
        updateDrop(e.drop, clamp((s - (st.sHold - 0.4 * vh)) / (0.4 * vh + st.holdPx * 0.95), 0, 1));
      }
      let idx = 0;
      majors.forEach((st, i) => {
        if (s >= st.sHold - 0.6 * vh) idx = i;
      });
      if (idx !== currentMajor) {
        currentMajor = idx;
        setNow({ n: idx + 1, label: majors[idx]?.label ?? "" });
        hudRef.current?.querySelectorAll<HTMLElement>(".sw-tk").forEach((tk, i) => tk.classList.toggle("on", i <= idx));
      }
      const prog = total ? clamp(s / total, 0, 1) : 0;
      hudRef.current?.style.setProperty("--p", prog.toFixed(4));
      // The page is one flight: it takes off at the hero, cruises through the middle and lands at contact.
      const alt = prog > 0.995 ? 0 : Math.round((Math.pow(Math.sin(Math.PI * prog), 0.6) * 36000) / 100) * 100;
      if (alt !== lastAlt && altRef.current) {
        lastAlt = alt;
        altRef.current.textContent = alt ? `ALT ${alt.toLocaleString("en-US")} FT` : "ON GROUND";
      }
    }

    let last = performance.now();
    let raf = 0;
    // The loop sleeps once the scene has been still for a moment, so an idle page costs no frames at all. Scrolling,
    // resizing, the flight switch and the intro (class or data-flight changes on the root) wake it again.
    let still = 0;
    let sleeping = false;
    const wake = () => {
      if (!sleeping) return;
      sleeping = false;
      still = 0;
      last = performance.now();
      raf = requestAnimationFrame(frame);
    };
    function frame(t: number) {
      const dt = Math.min(0.05, (t - last) / 1000);
      last = t;
      if (!introStarted && root.classList.contains("sw-intro")) {
        introStarted = true;
        start = t;
      }
      const target = window.scrollY;
      const diff = target - K;
      K += diff * (1 - Math.exp(-dt * (Math.abs(diff) > 3 * vh ? 9 : 5.5)));
      if (Math.abs(diff) < 0.3) K = target;
      const intro = introStarted ? clamp((t - start - 250) / 1700, 0, 1) : 0;
      const reach = (mobile ? 3 : 3.3) * p * smoother(intro);
      const cam = cameraAt(K);
      const speed = Number.isNaN(prevCam) || dt <= 0 ? 0 : Math.abs(cam - prevCam) / dt;
      prevCam = cam;
      const moving = clamp(speed / (1.4 * p), 0, 1);
      const ahead = clamp(pathXAt(cam + 1.3 * p), -1, 1);
      const bankTarget = -ahead * (mobile ? 0.03 : 0.05) * moving;
      bank += (bankTarget - bank) * (1 - Math.exp(-dt * 3));
      if (Math.abs(bank) < 1e-4 && bankTarget === 0) bank = 0;
      const nightTarget = root.dataset.flight === "night" ? 1 : 0;
      if (night !== nightTarget) {
        night += (nightTarget - night) * (1 - Math.exp(-dt * 4.5));
        if (Math.abs(nightTarget - night) < 0.002) night = nightTarget;
        dirty = true;
      }
      if (dirty || cam !== lastCam || reach !== lastReach || Math.abs(bank - lastBank) > 1e-4) {
        dirty = false;
        lastCam = cam;
        lastReach = reach;
        lastBank = bank;
        applySky(cam);
        root.style.setProperty("--sky", (cam / p).toFixed(3));
        drawLine(cam, reach);
        renderClouds(cam);
        renderEls(cam);
        renderStations(K);
        still = 0;
      } else if (++still > 20 && (!introStarted || intro === 1)) {
        sleeping = true;
        return;
      }
      raf = requestAnimationFrame(frame);
    }

    const onGo = (e: Event) => {
      const id = (e as CustomEvent<string>).detail;
      const st = stations.find((s) => s.id === id);
      if (st) window.scrollTo(0, st.sHold + 2);
    };
    window.addEventListener("sw:go", onGo);
    // A language switch changes the words in place (src/i18n/LiveLocale.tsx): measure the new letters, keep the position.
    window.addEventListener("sw:remeasure", measure);

    let resizeTimer: ReturnType<typeof setTimeout> | undefined;
    let lastWidth = window.innerWidth;
    const coarse = matchMedia("(pointer: coarse)").matches;
    const onResize = () => {
      // Phone toolbars resize the viewport on every scroll; only a width change re-lays the scene there.
      if (coarse && window.innerWidth === lastWidth) return;
      lastWidth = window.innerWidth;
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(measure, 150);
    };
    window.addEventListener("resize", onResize);
    window.addEventListener("scroll", wake, { passive: true });
    window.addEventListener("resize", wake);
    const watch = new MutationObserver(wake);
    watch.observe(root, { attributes: true, attributeFilter: ["class", "data-flight"] });

    measure();
    // A link like /#work (the case studies link back that way) lands on that stop instead of the hero.
    const fromHash = stations.find((st) => st.id && st.id === decodeURIComponent(location.hash.slice(1)));
    if (fromHash) {
      K = fromHash.sHold + 2;
      window.scrollTo(0, K);
    }
    // Painting the clouds takes a moment, so it waits until the page is idle.
    const idleId = (window.requestIdleCallback ?? ((f: () => void) => window.setTimeout(f, 300)))(buildClouds);
    document.fonts?.ready.then(() => measure());
    raf = requestAnimationFrame(frame);

    return () => {
      cancelAnimationFrame(raf);
      watch.disconnect();
      window.removeEventListener("scroll", wake);
      window.removeEventListener("resize", wake);
      (window.cancelIdleCallback ?? clearTimeout)(idleId);
      clouds.forEach((c) => c.el.remove());
      clearTimeout(resizeTimer);
      window.removeEventListener("resize", onResize);
      window.removeEventListener("sw:go", onGo);
      window.removeEventListener("sw:remeasure", measure);
      html.classList.remove("sw-3d");
      html.style.scrollBehavior = prevBehavior;
      history.scrollRestoration = prevRestoration;
      spacer.style.height = "";
      for (const name of [...SKY_KEYS, "night", "sky"]) root.style.removeProperty(`--${name}`);
      root.querySelectorAll<HTMLElement>(".split .w").forEach((w) => (w.style.width = ""));
      els.forEach(({ el, jet, drop, flaps }) => {
        flaps?.forEach((r) => r.tiles.forEach((t, i) => (t.textContent = r.text[i] ?? " ")));
        for (const prop of ["transform", "opacity", "visibility", "pointer-events", "--k", "--arrive", "--leave", "--dp", "--sp"]) el.style.removeProperty(prop);
        jet?.chars.forEach(([c]) => c.style.removeProperty("--cf"));
        drop?.chars.forEach((c) => {
          c.style.removeProperty("transform");
          c.style.removeProperty("visibility");
        });
      });
    };
  }, [mode]);

  return (
    <div ref={rootRef} className={`sw-root ${className}`} data-mode={mode} suppressHydrationWarning>
      {/* Sets the day or night flight before the first paint, so only that flight's colours and pose masks load. */}
      <script dangerouslySetInnerHTML={{ __html: PICK_FLIGHT_SCRIPT }} />
      <FlightPreloader />
      <div className="sw-stage">
        {/* Night sky: a star field that shows only on the night flight and drifts slowly with the camera. */}
        <div className="sw-sky" aria-hidden="true" />
        <div className="sw-clouds" aria-hidden="true" />
        <canvas ref={canvasRef} className="sw-canvas" aria-hidden="true" />
        {children}
        {mode === "3d" && (
          <div ref={hudRef} className="sw-hud" aria-hidden="true">
            <div className="sw-trk">
              <i />
            </div>
            {ticks.map((t, i) => (
              <i key={i} className="sw-tk" style={{ top: `${t.top}%` }} />
            ))}
            <i className="sw-hd" />
            <div className="sw-lb">
              <span>WPT {String(now.n).padStart(2, "0")}</span>
              <b>{now.label}</b>
              <em ref={altRef}>ON GROUND</em>
            </div>
          </div>
        )}
      </div>
      <div ref={spacerRef} className="sw-spacer" aria-hidden="true" />
    </div>
  );
}
