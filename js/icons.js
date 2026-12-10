// 16×16 pixel icons: string maps with a palette (as on karpov.cloud) rendered to SVG data URLs.
// User shortcuts store their icon as { pal: ["#rrggbb", …], px: "256 chars" } — the same format.

export const PAL = {
  "#": "#141414", w: "#ffffff", g: "#c6c3bd", d: "#85827c", k: "#0c140f", G: "#45ff7d",
  y: "#f7cf3d", Y: "#c99a1e", r: "#e2483d", R: "#9c2a26", l: "#3fa34d", b: "#4d7ee8", B: "#24429c",
  s: "#d6d0c4", f: "#2e2a27", t: "#1d9bf0", T: "#0c7abf", c: "#b4e1fa",
};

export const ICONS = {
  // sheep: head up / grazing (faces right; left is mirrored in CSS)
  sheep_up: [
    "................", "................", "................", "....##.##.......",
    "...#ww#ww#..###.", "..#wwwwwwww#fff#", ".#wwwwwwwww#fwf#", ".#wwwwwwwww#fff#",
    ".#swwwwwwwww#f#.", ".#sswwwwwwws#...", "..#sssssssss#...", "...#f#....#f#...",
    "...#f#....#f#...", "...###....###...",
  ],
  sheep_graze: [
    "................", "................", "................", "....##.##.......",
    "...#ww#ww#......", "..#wwwwwwww#....", ".#wwwwwwwwww#...", ".#wwwwwwwwww###.",
    ".#swwwwwwwww#ff#", ".#sswwwwwwws#fw#", "..#sssssssss#ff#", "...#f#....#f#f#.",
    "...#f#....#f#...", "...###....###ll.",
  ],
  terminal: [
    "................", ".##############.", ".#gggggggggggg#.", ".#g##########g#.",
    ".#g#kkkkkkkk#g#.", ".#g#kGkkkkkk#g#.", ".#g#kkGkkkkk#g#.", ".#g#kGkkGGGk#g#.",
    ".#g#kkkkkkkk#g#.", ".#g##########g#.", ".#ggggggggggdg#.", ".##############.",
    ".....#dddd#.....", "...##########...", "...#gggggggg#...", "...##########...",
  ],
  apple: [
    "................", "........##......", ".......#ll#.....", "......#ll#......",
    "...####.####....", "..#rrrr#rrrr#...", ".#rrwrrrrrrrr#..", ".#rwrrrrrrrrr#..",
    ".#rrrrrrrrrrr#..", ".#rrrrrrrrrrr#..", ".#rrrrrrrrrrR#..", "..#rrrrrrrrR#...",
    "..#rrrrrrrRR#...", "...#rrrRRRR#....", "....###.###.....",
  ],
  bot: [
    "................", ".......##.......", "......#yy#......", ".......##.......",
    "...##########...", "..#bbbbbbbbbb#..", "..#bwwbbbbwwb#..", ".##bwkbbbbwkb##.",
    ".#b#bbbbbbbb#b#.", ".##bbbbbbbbbb##.", "..#bbkkkkkkbb#..", "..#bbbGGGGbbb#..",
    "..#BBBBBBBBBB#..", "...##########...", "....#B#..#B#....", "....###..###....",
  ],
  server: [
    "................", "...##########...", "...#gggggggg#...", "...#gGgddddg#...",
    "...#dddddddd#...", "...##########...", "...#gggggggg#...", "...#gGgddddg#...",
    "...#dddddddd#...", "...##########...", "...#gggggggg#...", "...#gygddddg#...",
    "...#dddddddd#...", "...##########...", ".......##.......", ".....######.....",
  ],
  folder: [
    "................", "................", "..#####.........", ".#yyyyy#######..",
    ".#yyyyyyyyyyyy#.", ".##############.", ".#yyyyyyyyyyyy#.", ".#yyyyyyyyyyyy#.",
    ".#yyyyyyyyyyyy#.", ".#yyyyyyyyyyyy#.", ".#yyyyyyyyyyyy#.", ".#YYYYYYYYYYYY#.",
    ".##############.",
  ],
  doc: [
    "................", "..#########.....", "..#wwwwwww##....", "..#wwwwwww#w#...",
    "..#w####ww####..", "..#wwwwwwwwww#..", "..#w#######ww#..", "..#wwwwwwwwww#..",
    "..#w######www#..", "..#wwwwwwwwww#..", "..#w########w#..", "..#wwwwwwwwww#..",
    "..#w#####wwww#..", "..#wwwwwwwwww#..", "..############..",
  ],
  link: [
    "................", ".############...", ".#wwwwwwwwww#...", ".#wbbbbbbbbw#...",
    ".#wwwwwwwwww#...", ".#wwwww#######..", ".#wwwww#bbbbb#..", ".#wwwww#b###b#..",
    ".#wwwww#bb#bb#..", ".#wwwww#b#b#b#..", ".#######b###b#..", "......#bbbbbbb#.",
    "......#########.",
  ],
  sun: [
    ".......YY.......", ".......yy.......", "..Y....yy....Y..", "...y..YYYY..y...",
    ".....YyyyyY.....", "....YyyyyyyY....", ".yy.YyyyyyyY.yy.", ".yy.YyyyyyyY.yy.",
    "....YyyyyyyY....", ".....YyyyyY.....", "...y..YYYY..y...", "..Y....yy....Y..",
    ".......yy.......", ".......YY.......",
  ],
  moon: [
    "................", "......YYYY......", "....YYyyyY......", "...YyyyyY.......",
    "..YyyyyY........", "..YyyyyY........", ".YyyyyyY........", ".YyyyyyY.....w..",
    ".YyyyyyyY..w.w..", ".YyyyyyyyYY..w..", "..YyyyyyyyyYYY..", "..YyyyyyyyyyyY..",
    "...YYyyyyyyYY...", ".....YYYYYY.....",
  ],
  shield: [
    "................", "......####......", "...###bbbb###...", "..#bbbbbbbbbb#..",
    "..#bbbbbbbbbb#..", "..#bbbbbbbbww#..", "..#bbbbbbbwwb#..", "..#bwbbbbwwbb#..",
    "..#bwwbbwwbbb#..", "...#bwwwwbbb#...", "...#bbwwbbbb#...", "....#bbbbbb#....",
    ".....#bbbb#.....", "......####......",
  ],
  news: [
    "................", "..############..", "..#wwwwwwwwww#..", "..#w########w#..",
    "..#wwwwwwwwww#..", "..#wrrrw####w#..", "..#wrrrwwwwww#..", "..#wrrrw####w#..",
    "..#wwwwwwwwww#..", "..#w########w#..", "..#wwwwwwwwww#..", "..#w######www#..",
    "..#wwwwwwwwww#..", "..############..",
  ],
  flame: [
    "......#.........", ".....#r#........", ".....#rr#.......", "....#rrr#..#....",
    "....#rrrr##r#...", "...#rrrrrrrrr#..", "..#rrryrrrrrr#..", "..#rryyyrrrrr#..",
    ".#rrryyyyrrrrr#.", ".#rryyyyyyrrrr#.", ".#rryywwyyyrrr#.", ".#rryywwwyyrrr#.",
    "..#rryyyyyyrr#..", "...##rrrrrr##...", ".....######.....",
  ],
  spark: [
    "................", ".....#..........", "....#y#.........", "....#y#.........",
    "...#yyy#........", "..#yyyyy#....#..", "##yyyyyyy##.#y#.", "..#yyyyy#....#..",
    "...#yyy#........", "....#y#....#....", "....#y#...#y#...", ".....#...#yyy#..",
    "..........#y#...", "...........#....",
  ],
  key: [
    "................", "................", "................", "................",
    "..####..........", ".#yyyy#.........", "#yy##yy#........", "#y#..#y########.",
    "#y#..#yyyyyyyyy#", "#yy##yy####y#y#.", ".#yyyy#....#.#..", "..####..........",
  ],
  puzzle: [
    "................", "................", ".....####.......", ".....#ll#.......",
    "..####ll####....", "..#llllllll#....", "..#llllllll##...", "..#lllllllllll#.",
    "..#lllllllllll#.", "..#llllllll##...", "..#llllllll#....", "..#llllllll#....",
    "..##########....",
  ],
  stop: [
    "................", ".....######.....", "....#rrrrrr#....", "...#rrrrrrrr#...",
    "..#rrrrrrrrrr#..", ".#rrrrrrrrrrrr#.", ".#rrrrrrrrrrrr#.", ".#rwwwwwwwwwwr#.",
    ".#rwwwwwwwwwwr#.", ".#rrrrrrrrrrrr#.", ".#rrrrrrrrrrrr#.", "..#rrrrrrrrrr#..",
    "...#rrrrrrrr#...", "....#rrrrrr#....", ".....######.....",
  ],
  cloud: [
    "................", "................", "................", "......####......",
    ".....#wwww#.....", "..####wwwww###..", ".#wwwwwwwwwwww#.", "#wwwwwwwwwwwwww#",
    "#wwwwwwwwwwwwww#", "#swwwwwwwwwwwws#", ".#ssssssssssss#.", "..############..",
  ],
  power: [
    "................", "......####......", "....##rrrr##....", "...#rr#..#rr#...",
    "..#rr#.##.#rr#..", "..#r#..rr..#r#..", ".#rr#..rr..#rr#.", ".#rr...rr...rr#.",
    ".#rr...rr...rr#.", ".#rr...##...rr#.", "..#rr......rr#..", "..#rrr....rrr#..",
    "...##rrrrrr##...", ".....######.....",
  ],
  // ---- shortcut presets ----
  globe: [
    ".....######.....", "...##bbllbb##...", "..#bbllllbbbb#..", ".#bbllllllbbbb#.",
    ".#bblllllbbbbb#.", "#bbbbllllbbllbb#", "#bbbbbllbbllllb#", "#bbbbbbbbbllllb#",
    "#bblbbbbbbblllb#", ".#blllbbbbbbbb#.", ".#bblllbbbbbbb#.", "..#bbllbbbbbb#..",
    "...##bbbbbb##...", ".....######.....",
  ],
  mail: [
    "................", "................", "................", ".##############.",
    ".#w##wwwwww##w#.", ".#ww##wwww##ww#.", ".#wwww#ww#wwww#.", ".#wwwww##wwwww#.",
    ".#wwwwwwwwwwww#.", ".#wwwwwwwwwwww#.", ".#ssssssssssss#.", ".##############.",
  ],
  play: [
    "................", "................", "..############..", ".#rrrrrrrrrrrr#.",
    ".#rrrrwrrrrrrr#.", ".#rrrrwwrrrrrr#.", ".#rrrrwwwrrrrr#.", ".#rrrrwwwwrrrr#.",
    ".#rrrrwwwrrrrr#.", ".#rrrrwwrrrrrr#.", ".#rrrrwrrrrrrr#.", ".#RRRRRRRRRRRR#.",
    "..############..",
  ],
  star: [
    ".......##.......", "......#yy#......", "......#yy#......", ".....#yyyy#.....",
    "######yyyy######", "#yyyyyyyyyyyyyy#", ".#yyyyyyyyyyyy#.", "..#yyyyyyyyyy#..",
    "...#yyyyyyyy#...", "...#yyyyyyyy#...", "..#yyyyYYyyyy#..", "..#yyyY##Yyyy#..",
    ".#yyYY#..#YYyy#.", ".#YY##....##YY#.", ".###........###.",
  ],
  heart: [
    "................", "................", "..####....####..", ".#rrrr#..#rrrr#.",
    "#rrwwrr##rrrrrr#", "#rwwrrrrrrrrrrr#", "#rwrrrrrrrrrrrr#", "#rrrrrrrrrrrrrr#",
    ".#rrrrrrrrrrrr#.", "..#rrrrrrrrrr#..", "...#rrrrrrrr#...", "....#rrrrrr#....",
    ".....#rrrr#.....", "......#RR#......", ".......##.......",
  ],
  chat: [
    "................", "................", ".############...", "#wwwwwwwwwwww#..",
    "#wwwwwwwwwwww#..", "#ww##w##w##ww#..", "#ww##w##w##ww#..", "#wwwwwwwwwwww#..",
    "#swwwwwwwwwws#..", ".##sss#######...", "...#s#..........", "...##...........",
  ],
  music: [
    "................", ".......#####....", ".......#bbbb#...", ".......#b###b#..",
    ".......#b#..##..", ".......#b#......", ".......#b#......", ".......#b#......",
    "....####b#......", "...#bbbbb#......", "..#bbbbbb#......", "..#bbbbbb#......",
    "...#bbbb#.......", "....####........",
  ],
  home: [
    ".......##.......", "......#rr#..##..", ".....#rrrr#.#d#.", "....#rrrrrr##d#.",
    "...#rrrrrrrr#d#.", "..#rrrrrrrrrr##.", ".#RRRRRRRRRRRR#.", "..#ssssssssss#..",
    "..#s##ss####s#..", "..#s##ss#ff#s#..", "..#sssss#ff#s#..", "..############..",
  ],
  code: [
    "................", "................", ".##############.", ".#bbbbbbbbbbbb#.",
    ".##############.", ".#kkkkkkkykkkk#.", ".#kkkGkkkykGkk#.", ".#kkGkkkykkkGk#.",
    ".#kGkkkkykkkkG#.", ".#kkGkkykkkkGk#.", ".#kkkGykkkkGkk#.", ".#kkkkkkkkkkkk#.",
    ".##############.",
  ],
  game: [
    "................", "................", "................", "...##########...",
    "..#gggggggggg#..", ".#ggg#gggggrgg#.", ".#gg###gggrgrg#.", ".#ggg#gggggrgg#.",
    ".#gggggggggggg#.", ".#gggg####gggg#.", ".#ggg#....#ggg#.", "..###......###..",
  ],
  bluebird: [
    "................", "................", ".........####...", "........#tttt#..",
    ".......#tttttt#.", ".......#ttwkttyy", ".#.....#tttttyy.", "#t##..#ttttttt#.",
    "#ttt##tttttttt#.", ".#ttttTTTtttct#.", ".#tttTTTTTtcct#.", "..#tttTTTtccc#..",
    "...#tttttccc#...", "....#tttttt#....", ".....#y##y#.....",
  ],
  // ---- task manager ----
  taskmgr: [
    "................", ".##############.", ".#bbbbbbbbbbbb#.", ".##############.",
    ".#kkkkkkkkkkkk#.", ".#kkkkkkkkkGkk#.", ".#kkkkGkkkGkGk#.", ".#kkkGkGkGkkkG#.",
    ".#kkGkkkGkkkkk#.", ".#kGkkkkkkkkkk#.", ".#Gkkkkkkkkkkk#.", ".#kkkkkkkkkkkk#.",
    ".##############.",
  ],
  tabs: [
    "................", "................", "..#####.####....", ".#wwwww#ssss#...",
    ".#wwwww########.", ".#wwwwwwwwwwww#.", ".#wddddddwwwww#.", ".#wwwwwwwwwwww#.",
    ".#wddddwwwwwww#.", ".#wwwwwwwwwwww#.", ".#wddddddddwww#.", ".#wwwwwwwwwwww#.",
    ".##############.",
  ],
};

// icons not offered for shortcuts
const SYSTEM_ONLY = new Set(["sheep_up", "sheep_graze", "sun", "moon", "taskmgr", "tabs"]);
export const PRESETS = Object.keys(ICONS).filter((k) => !SYSTEM_ONLY.has(k));

function svgUrl(cell) {
  let rects = "";
  for (let y = 0; y < 16; y++) {
    for (let x = 0; x < 16; ) {
      const c = cell(x, y);
      let n = 1;
      while (x + n < 16 && cell(x + n, y) === c) n++;
      if (c) rects += `<rect x="${x}" y="${y}" width="${n}" height="1" fill="${c}"/>`;
      x += n;
    }
  }
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" shape-rendering="crispEdges">${rects}</svg>`;
  return "data:image/svg+xml," + encodeURIComponent(svg);
}

const cache = new Map();
/** Preset by name → data URL. */
export function icon(name) {
  if (cache.has(name)) return cache.get(name);
  const rows = (ICONS[name] || ICONS.doc).map((r) => r.padEnd(16, "."));
  const url = svgUrl((x, y) => PAL[rows[y]?.[x]] || null);
  cache.set(name, url);
  return url;
}

export const PX_CHARS = "0123456789abcdefghijklmnopqrstuv"; // index into pal; "." is transparent
/** Shortcut icon ({p: preset} | {pal, px}) → data URL. */
export function iconOf(spec) {
  if (!spec) return icon("globe");
  if (spec.p) return icon(spec.p);
  const key = spec.px + spec.pal.join("");
  if (cache.has(key)) return cache.get(key);
  const url = svgUrl((x, y) => { const ch = spec.px[y * 16 + x]; return ch === "." ? null : spec.pal[PX_CHARS.indexOf(ch)] || null; });
  if (cache.size > 400) { // presets (~30) are always kept; the oldest user icon is evicted
    for (const k of cache.keys()) if (!ICONS[k]) { cache.delete(k); break; }
  }
  cache.set(key, url);
  return url;
}

// emoji offered in the shortcut dialog (any other can be typed in)
export const EMOJI = [
  "🌐", "📧", "💬", "📰", "📺", "🎬", "🎵", "🎧", "🎮", "🛒", "💼", "📁",
  "📝", "📚", "📖", "🗓️", "⏰", "📷", "🎨", "💡", "🔍", "🔧", "⚙️", "💻",
  "📱", "☁️", "🔒", "🔑", "💰", "💳", "📈", "📊", "🏠", "🏢", "✈️", "🗺️",
  "🍔", "🍕", "☕", "🎁", "❤️", "⭐", "🔥", "⚡", "🌙", "☀️", "🌈", "🐱",
  "🐶", "🦊", "🐼", "🐸", "🐙", "🦄", "🤖", "👾", "👻", "🎲", "🧩", "🚀",
  "🛸", "🎓", "🏆", "⚽", "🎯", "📦", "🔔", "📌", "✅", "🧪", "🐳", "🦀",
];

/** Tray battery: fill by level, a bolt while charging. */
export function batteryIcon(level, charging) {
  const fill = Math.max(1, Math.round(level * 10)), col = level <= 0.15 ? PAL.r : level <= 0.35 ? PAL.y : PAL.G;
  let r = '<rect x="1" y="4" width="13" height="1" fill="#141414"/><rect x="1" y="11" width="13" height="1" fill="#141414"/>'
    + '<rect x="1" y="4" width="1" height="8" fill="#141414"/><rect x="13" y="4" width="1" height="8" fill="#141414"/>'
    + '<rect x="14" y="6" width="2" height="4" fill="#141414"/><rect x="2" y="5" width="11" height="6" fill="#c6c3bd"/>'
    + `<rect x="2" y="5" width="${Math.min(11, fill + 1)}" height="6" fill="${col}"/>`;
  if (charging) r += '<rect x="7" y="5" width="2" height="2" fill="#ffffff"/><rect x="6" y="7" width="4" height="1" fill="#ffffff"/><rect x="7" y="8" width="2" height="2" fill="#ffffff"/>';
  return "data:image/svg+xml," + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" shape-rendering="crispEdges">${r}</svg>`);
}
