/**
 * Day-flight clouds, painted once on small canvases: a cumulus outline from a few overlapping puffs (a dome in the
 * middle, a flat base), broken up by fractal noise so the edges are wispy, then lit from above: white tops, a cool
 * grey base. ScrollWorld places them in depth so the camera flies through them.
 */

function hash(x: number, y: number, seed: number) {
  let h = (x * 374761393 + y * 668265263 + seed * 2147483647) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}

function noise(x: number, y: number, seed: number) {
  const xi = Math.floor(x), yi = Math.floor(y);
  const xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const a = hash(xi, yi, seed), b = hash(xi + 1, yi, seed), c = hash(xi, yi + 1, seed), d = hash(xi + 1, yi + 1, seed);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

function fbm(x: number, y: number, seed: number) {
  let sum = 0, amp = 0.5, f = 1;
  for (let o = 0; o < 5; o++) {
    sum += noise(x * f, y * f, seed + o * 17) * amp;
    f *= 2.03;
    amp *= 0.5;
  }
  return sum;
}

const smooth = (a: number, b: number, v: number) => {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

export function paintCloud(seed: number, w = 360, h = 190): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d")!;
  const img = ctx.createImageData(w, h);
  let r = seed * 9301 + 49297;
  const rand = () => ((r = (r * 9301 + 49297) % 233280) / 233280);

  // Puffs along the base, taller toward the middle.
  const n = 6 + Math.floor(rand() * 4);
  const base = h * 0.7;
  const puffs = Array.from({ length: n }, (_, i) => {
    const t = (i + 0.5) / n;
    const dome = Math.sin(Math.PI * t);
    const rad = w * (0.08 + 0.1 * dome + rand() * 0.05);
    return { x: w * (0.12 + 0.76 * t + (rand() - 0.5) * 0.06), y: base - rad * (0.35 + 0.5 * dome) + (rand() - 0.5) * 8, r: rad };
  });

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let dens = 0;
      for (const p of puffs) {
        const dx = (x - p.x) / p.r, dy = (y - p.y) / (p.r * 0.86);
        dens = Math.max(dens, 1 - Math.sqrt(dx * dx + dy * dy));
      }
      // Flat, slightly frayed base.
      dens *= 1 - smooth(base - 6, base + 10, y);
      const nz = fbm(x / 38, y / 38, seed);
      const d = dens * 1.5 + (nz - 0.5) * 0.9;
      const a = smooth(0.12, 0.55, d);
      if (a <= 0) continue;
      // Thin edges let the light through, so they stay bright; only the thick lower body is shaded.
      const shade = (y - (base - h * 0.55)) / (h * 0.62) - (fbm(x / 22 + 9, y / 22, seed + 5) - 0.5) * 0.35;
      const lit = Math.min(1, Math.max(0, 1 - Math.max(0, shade) * 0.75 * smooth(0.2, 0.8, d)));
      const i = (y * w + x) * 4;
      img.data[i] = 176 + 79 * lit;
      img.data[i + 1] = 191 + 64 * lit;
      img.data[i + 2] = 212 + 43 * lit;
      img.data[i + 3] = 255 * a * (0.72 + 0.28 * smooth(0.2, 0.9, d));
    }
  }
  ctx.putImageData(img, 0, 0);
  return canvas;
}
