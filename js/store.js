// Storage: chrome.storage.sync (shortcuts travel between devices with the Chrome account).
// Keys: settings, layout ({id: [col, row]}), sc:<id> — one shortcut per key (sync limit is 8 KB per key).
// Without the extension (local development over http) it is emulated with localStorage.

const HAS_SYNC = typeof chrome !== "undefined" && !!chrome.storage?.sync;
const DEV = "kos.dev.";

const devArea = {
  async get() {
    const out = {};
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k.startsWith(DEV)) out[k.slice(DEV.length)] = JSON.parse(localStorage.getItem(k));
    }
    return out;
  },
  async set(obj) { for (const [k, v] of Object.entries(obj)) localStorage.setItem(DEV + k, JSON.stringify(v)); },
  async remove(keys) { for (const k of [].concat(keys)) localStorage.removeItem(DEV + k); },
};
const area = HAS_SYNC ? chrome.storage.sync : devArea;

export const DEFAULT_SETTINGS = { theme: "dark", crt: false, sheep: 3, single: false, font: "pixel", termStart: false, termSearch: false, hidden: [] };

/** Whole state: { fresh, settings, layout, shortcuts: [] } (fresh means first run). */
export async function loadAll() {
  const all = await area.get(null);
  const shortcuts = Object.entries(all).filter(([k]) => k.startsWith("sc:")).map(([, v]) => v)
    .filter((s) => s && s.id && s.url)
    .sort((a, b) => (a.created || 0) - (b.created || 0));
  const settings = { ...DEFAULT_SETTINGS, ...(all.settings || {}) };
  settings.sheep = sheepCount(settings.sheep);
  mirror(settings);
  return { fresh: !all.settings, settings, layout: all.layout || {}, shortcuts };
}

// settings mirror in localStorage: js/theme.js reads it synchronously before paint
const mirror = (s) => { try { localStorage.setItem("kos.settings", JSON.stringify({ theme: s.theme, crt: s.crt, font: s.font })); } catch { /* ignore */ } };

export async function saveSettings(settings) { mirror(settings); await area.set({ settings }); }
export async function saveLayout(layout) { await area.set({ layout }); }
export async function saveShortcut(sc) { await area.set({ ["sc:" + sc.id]: sc }); }
export async function removeShortcut(id, layout) { await area.remove("sc:" + id); await area.set({ layout }); }
export async function seed(settings, shortcuts, layout) {
  mirror(settings);
  await area.set({ settings, layout, ...Object.fromEntries(shortcuts.map((s) => ["sc:" + s.id, s])) });
}

/** Changes from other tabs (and our own too — re-rendering is idempotent). */
export function onChange(cb) {
  if (HAS_SYNC) chrome.storage.onChanged.addListener((changes, name) => { if (name === "sync") cb(changes); });
  else addEventListener("storage", (e) => { if (e.key?.startsWith(DEV)) cb({}); });
}

export const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

export const SYNC_QUOTA = 102400, ITEM_QUOTA = 8192;
/** How many bytes a set of keys takes in sync (Chrome counts key length + JSON of the value). */
export const bytesOf = (obj) => Object.entries(obj).reduce((n, [k, v]) => n + k.length + JSON.stringify(v).length, 0);

/** Replace everything: shortcuts, layout, settings — with one set and one remove (limit is 120 writes/min). */
export async function replaceAll(settings, layout, shortcuts) {
  const all = await area.get(null);
  const next = { settings, layout, ...Object.fromEntries(shortcuts.map((s) => ["sc:" + s.id, s])) };
  const stale = Object.keys(all).filter((k) => k.startsWith("sc:") && !(k in next));
  mirror(settings);
  await area.set(next);
  if (stale.length) await area.remove(stale);
}
export async function addMany(shortcuts, layout) {
  await area.set({ layout, ...Object.fromEntries(shortcuts.map((s) => ["sc:" + s.id, s])) });
}

/** Number of sheep: 0–5; older versions stored true/false. */
export const sheepCount = (v) => (v === true || v == null ? 3 : v === false ? 0 : Math.max(0, Math.min(5, Math.round(+v) || 0)));
