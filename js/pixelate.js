// Turns an image (site favicon or emoji) into 16×16 pixel art in the style of the other icons:
// block-average downscale → hard alpha → k-means palette of N colours → dark outline around the shape.
import { PX_CHARS } from "./icons.js";

const OUTLINE = "#141414";
const S = 64;   // working canvas: 16 cells of 4 px
const PAD = 4;  // one-cell margin for the outline

const IS_EXT = typeof chrome !== "undefined" && !!chrome.runtime?.id;

function ctx(w, h = w) {
  const c = document.createElement("canvas");
  c.width = w; c.height = h;
  return c.getContext("2d", { willReadFrequently: true });
}

/** Trim transparent margins and fit the image into the centre of 64×64 (into 56×56, keeping proportions). */
function fit(src, sw, sh) {
  const tmp = ctx(sw, sh);
  tmp.drawImage(src, 0, 0, sw, sh);
  const d = tmp.getImageData(0, 0, sw, sh).data;
  let x0 = sw, y0 = sh, x1 = -1, y1 = -1;
  for (let y = 0; y < sh; y++) for (let x = 0; x < sw; x++) {
    if (d[(y * sw + x) * 4 + 3] > 16) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  }
  if (x1 < 0) return null; // empty
  const bw = x1 - x0 + 1, bh = y1 - y0 + 1, box = S - 2 * PAD;
  const k = box / Math.max(bw, bh);
  const dw = Math.max(1, Math.round(bw * k)), dh = Math.max(1, Math.round(bh * k));
  const out = ctx(S);
  out.imageSmoothingEnabled = true;
  out.imageSmoothingQuality = "high";
  out.drawImage(tmp.canvas, x0, y0, bw, bh, Math.round((S - dw) / 2), Math.round((S - dh) / 2), dw, dh);
  return out.getImageData(0, 0, S, S);
}

const hex = (r, g, b) => "#" + [r, g, b].map((v) => Math.round(v).toString(16).padStart(2, "0")).join("");
// "redmean"-like metric: closer to perception than plain RGB
const dist = (a, b) => 2 * (a[0] - b[0]) ** 2 + 4 * (a[1] - b[1]) ** 2 + 3 * (a[2] - b[2]) ** 2;

function kmeans(points, k) {
  if (!points.length) return { centers: [], labels: [] };
  // start: the most "average" colour, then the farthest from those already picked (deterministic)
  const mean = [0, 1, 2].map((i) => points.reduce((s, p) => s + p[i], 0) / points.length);
  const centers = [points.reduce((best, p) => (dist(p, mean) < dist(best, mean) ? p : best)).slice()];
  while (centers.length < k) {
    let far = null, fd = -1;
    for (const p of points) { const d = Math.min(...centers.map((c) => dist(p, c))); if (d > fd) { fd = d; far = p; } }
    if (fd < 60) break; // out of colours
    centers.push(far.slice());
  }
  const labels = new Array(points.length).fill(0);
  for (let it = 0; it < 12; it++) {
    points.forEach((p, i) => {
      let bi = 0, bd = Infinity;
      centers.forEach((c, j) => { const d = dist(p, c); if (d < bd) { bd = d; bi = j; } });
      labels[i] = bi;
    });
    const sum = centers.map(() => [0, 0, 0, 0]);
    points.forEach((p, i) => { const s = sum[labels[i]]; s[0] += p[0]; s[1] += p[1]; s[2] += p[2]; s[3]++; });
    sum.forEach((s, j) => { if (s[3]) centers[j] = [s[0] / s[3], s[1] / s[3], s[2] / s[3]]; });
  }
  return { centers, labels };
}

/** ImageData 64×64 → { pal, px } (null if the image is empty). */
function pixelate(img, { colors = 8, outline = true } = {}) {
  const d = img.data;
  const cells = []; // { i, rgb }
  for (let cy = 0; cy < 16; cy++) for (let cx = 0; cx < 16; cx++) {
    let r = 0, g = 0, b = 0, a = 0;
    for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) {
      const o = ((cy * 4 + y) * S + cx * 4 + x) * 4, al = d[o + 3];
      r += d[o] * al; g += d[o + 1] * al; b += d[o + 2] * al; a += al;
    }
    if (a / 16 >= 110) cells.push({ i: cy * 16 + cx, rgb: [r / a, g / a, b / a] });
  }
  if (!cells.length) return null;

  const { centers, labels } = kmeans(cells.map((c) => c.rgb), Math.max(2, Math.min(16, colors)));
  const pal = [], map = new Map(); // merge colours that are equal after rounding
  const idx = centers.map((c) => {
    const hx = hex(...c);
    if (!map.has(hx)) { map.set(hx, pal.length); pal.push(hx); }
    return map.get(hx);
  });
  const px = new Array(256).fill(".");
  cells.forEach((c, n) => { px[c.i] = PX_CHARS[idx[labels[n]]]; });

  if (outline) {
    let oi = pal.indexOf(OUTLINE);
    if (oi < 0) { oi = pal.length; pal.push(OUTLINE); }
    const solid = px.map((ch) => ch !== ".");
    for (let i = 0; i < 256; i++) {
      if (solid[i]) continue;
      const x = i % 16, y = (i / 16) | 0;
      if ((x > 0 && solid[i - 1]) || (x < 15 && solid[i + 1]) || (y > 0 && solid[i - 16]) || (y < 15 && solid[i + 16])) px[i] = PX_CHARS[oi];
    }
  }
  return { pal, px: px.join("") };
}

/** Emoji (any character) → icon. Drawn once with the system font, then stored as pixels. */
export function emojiIcon(ch, opts) {
  const g = ctx(160);
  g.font = '120px "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif';
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillText(ch, 80, 88);
  const img = fit(g.canvas, 160, 160);
  return img ? pixelate(img, opts) : null;
}

/** Image (e.g. uploaded by the user) → icon. */
export function imageIcon(source, opts) {
  const w = source.naturalWidth || source.width, h = source.naturalHeight || source.height;
  const img = w && h ? fit(source, w, h) : null;
  return img ? pixelate(img, opts) : null;
}

// ---------- favicon: taken from Chrome's cache via _favicon (permission "favicon"), no network ----------
const faviconUrl = (pageUrl) => `${chrome.runtime.getURL("/_favicon/")}?pageUrl=${encodeURIComponent(pageUrl)}&size=64`;

async function loadImage(src) {
  const im = new Image();
  im.src = src;
  await im.decode();
  return im;
}
const fingerprint = (im) => {
  const g = ctx(16);
  g.drawImage(im, 0, 0, 16, 16);
  return g.getImageData(0, 0, 16, 16).data.join(",");
};
// twitter.com now redirects to x.com, so Chrome caches the new logo for it; give the old address a blue bird instead
const isTwitter = (url) => { try { return /(^|\.)twitter\.com$/i.test(new URL(url).hostname); } catch { return false; } };
let defaultPrint = null; // what Chrome's "globe" looks like for an unknown site

/** Site favicon → { icon, known }. known=false means Chrome hasn't seen the site yet (the default globe came back). */
export async function faviconIcon(pageUrl, opts) {
  if (isTwitter(pageUrl)) return { icon: { p: "bluebird" }, known: true }; // the old bird, not Chrome's cached x.com logo
  if (!IS_EXT) return { icon: null, known: false }; // local development without the extension
  try {
    if (defaultPrint === null) defaultPrint = fingerprint(await loadImage(faviconUrl("https://bookmarkos.invalid/")));
    const im = await loadImage(faviconUrl(pageUrl));
    if (fingerprint(im) === defaultPrint) return { icon: null, known: false };
    return { icon: imageIcon(im, opts), known: true };
  } catch {
    return { icon: null, known: false };
  }
}

// ---------- wallpaper: image → coarse pixels + retro palette, so it doesn't compete with the icons ----------
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
const rgb = (hx) => [1, 3, 5].map((i) => parseInt(hx.slice(i, i + 2), 16));
// duotone: 4 shades in theme colours (dark — blue-grey, light — desktop teal)
export const DUO = {
  dark: ["#0b1017", "#1d2a3a", "#3a4f6b", "#7189a8"],
  light: ["#123234", "#1f5356", "#2f7478", "#6ba5a8"],
};

/**
 * style: "dither" (k-means palette + Bayer dithering) | "flat" (palette without dithering) | "duo" (4 theme shades).
 * width — how many "pixels" across (fewer means bigger pixels). Returns a PNG data URL.
 */
export function stylizeWallpaper(source, { width = 240, style = "dither", colors = 16, aspect = 16 / 10, theme = "dark" } = {}) {
  const w = Math.round(width), h = Math.max(1, Math.round(width / aspect));
  const sw = source.naturalWidth || source.width, sh = source.naturalHeight || source.height;
  const k = Math.max(w / sw, h / sh), cw = w / k, ch = h / k; // like background-size: cover
  const g = ctx(w, h);
  g.imageSmoothingEnabled = true;
  g.imageSmoothingQuality = "high";
  g.drawImage(source, (sw - cw) / 2, (sh - ch) / 2, cw, ch, 0, 0, w, h);
  const im = g.getImageData(0, 0, w, h), d = im.data, n = w * h;

  if (style === "duo") {
    const pal = DUO[theme] || DUO.dark;
    const lum = new Float32Array(n);
    let lo = 255, hi = 0;
    for (let i = 0; i < n; i++) { const v = 0.299 * d[i * 4] + 0.587 * d[i * 4 + 1] + 0.114 * d[i * 4 + 2]; lum[i] = v; if (v < lo) lo = v; if (v > hi) hi = v; }
    const span = Math.max(1, hi - lo), steps = pal.length - 1, P = pal.map(rgb);
    for (let i = 0; i < n; i++) {
      const x = i % w, y = (i / w) | 0;
      const t = (BAYER[(y & 3) * 4 + (x & 3)] + 0.5) / 16 - 0.5;
      const idx = Math.max(0, Math.min(steps, Math.round(((lum[i] - lo) / span) * steps + t)));
      d.set(P[idx], i * 4); d[i * 4 + 3] = 255;
    }
  } else {
    const stride = Math.max(1, Math.floor(n / 6000)), pts = [];
    for (let i = 0; i < n; i += stride) pts.push([d[i * 4], d[i * 4 + 1], d[i * 4 + 2]]);
    const pal = kmeans(pts, Math.max(2, Math.min(32, colors))).centers;
    const spread = style === "flat" ? 0 : 40;
    for (let i = 0; i < n; i++) {
      const x = i % w, y = (i / w) | 0;
      const t = ((BAYER[(y & 3) * 4 + (x & 3)] + 0.5) / 16 - 0.5) * spread;
      const p = [d[i * 4] + t, d[i * 4 + 1] + t, d[i * 4 + 2] + t];
      let best = pal[0], bd = Infinity;
      for (const c of pal) { const dd = dist(p, c); if (dd < bd) { bd = dd; best = c; } }
      d[i * 4] = best[0]; d[i * 4 + 1] = best[1]; d[i * 4 + 2] = best[2]; d[i * 4 + 3] = 255;
    }
  }
  g.putImageData(im, 0, 0);
  return g.canvas.toDataURL("image/png");
}

/** A downscaled copy of the original (JPEG), so the style can be changed later without picking the file again. */
export function shrinkSource(source, max = 900) {
  const sw = source.naturalWidth || source.width, sh = source.naturalHeight || source.height;
  const k = Math.min(1, max / Math.max(sw, sh));
  const g = ctx(Math.round(sw * k), Math.round(sh * k));
  g.imageSmoothingQuality = "high";
  g.drawImage(source, 0, 0, g.canvas.width, g.canvas.height);
  return g.canvas.toDataURL("image/jpeg", 0.85);
}
