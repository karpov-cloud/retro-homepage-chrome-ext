import { icon, iconOf, PRESETS, EMOJI, ICONS, PX_CHARS, batteryIcon } from "./icons.js";
import { emojiIcon, imageIcon, faviconIcon, stylizeWallpaper, shrinkSource } from "./pixelate.js";
import * as db from "./store.js";
import { t, LANG, LOCALE } from "./i18n.js";

const IS_EXT = typeof chrome !== "undefined" && !!chrome.runtime?.id;
const VERSION = IS_EXT ? chrome.runtime.getManifest().version : "dev";
const $ = (s, r = document) => r.querySelector(s);
const mqCoarse = matchMedia("(pointer: coarse)");
const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
const bootedAt = Date.now();
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const short = (url) => url.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "");

function h(tag, attrs = {}, ...kids) {
  const el = document.createElement(tag);
  if (tag === "button" && !("type" in attrs)) el.type = "button"; // otherwise it's a submit inside <form>
  for (const [k, v] of Object.entries(attrs)) {
    if (v == null || v === false) continue;
    if (k.startsWith("on")) el.addEventListener(k.slice(2), v);
    else if (k === "html") el.innerHTML = v;
    else if (k === "value") el.value = v;
    else el.setAttribute(k, v === true ? "" : v);
  }
  for (const kid of kids.flat()) if (kid != null && kid !== false) el.append(kid);
  return el;
}

/* ================= state ================= */
const state = { settings: { ...db.DEFAULT_SETTINGS }, layout: {}, shortcuts: [] };
const scById = (id) => state.shortcuts.find((s) => s.id === id);

async function persist(fn) {
  try { await fn(); return true; }
  catch (e) {
    console.error(e);
    const m = String(e?.message || e);
    alertBox(t("err.title"), /WRITE_OPERATIONS/i.test(m) ? t("err.rate") : /QUOTA|MAX_ITEMS/i.test(m) ? t("err.quota") : m);
    return false;
  }
}
const saveSettings = () => persist(() => db.saveSettings(state.settings));

/** Address from user input: "github.com" → https://github.com/. null if it's not an address. */
function normalizeUrl(raw) {
  let s = String(raw || "").trim();
  if (!s) return null;
  if (/^(javascript|data|vbscript):/i.test(s)) return null;
  if (!/^[a-z][a-z0-9+.-]*:/i.test(s)) {
    if (/\s/.test(s) || !/^(localhost|[^/.]+\.[^/]+|\d+\.\d+\.\d+\.\d+|\[[0-9a-f:]+\])/i.test(s)) return null;
    s = (/^(localhost|127\.|\d+\.\d+\.\d+\.\d+)/.test(s) ? "http://" : "https://") + s;
  }
  try {
    const u = new URL(s);
    if (!["http:", "https:", "chrome:", "file:", "ftp:"].includes(u.protocol)) return null;
    return u.href;
  } catch { return null; }
}
const hostName = (url) => { try { const u = new URL(url); return (u.hostname || u.href).replace(/^www\./, ""); } catch { return url; } };

/** Open an address: in this tab, in a new foreground tab or in the background. */
async function navigate(url, mode = "current") {
  const special = !/^https?:/i.test(url); // chrome://, file:// — only via the tabs API
  if (mode === "current") {
    if (special && IS_EXT) { const tab = await chrome.tabs.getCurrent(); chrome.tabs.update(tab?.id, { url }); }
    else location.href = url;
  } else if (IS_EXT) chrome.tabs.create({ url, active: mode === "foreground" });
  else window.open(url, "_blank", "noopener");
}
const modeOf = (e) => (e && (e.button === 1 || e.ctrlKey || e.metaKey) ? (e.shiftKey ? "foreground" : "background") : "current");

/* ================= window manager ================= */
const winLayer = $("#windows");
const tasks = $("#tasks");
const open = new Map(); // id -> { el, task, win }
let z = 10, cascade = 0;

const closeSvg = '<svg viewBox="0 0 10 10"><path d="M1 1h2v1h1v1h2V2h1V1h2v2H8v1H7v2h1v1h1v2H7V8H6V7H4v1H3v1H1V7h1V6h1V4H2V3H1z"/></svg>';
const maxSvg = '<svg viewBox="0 0 10 10"><path d="M0 0h10v10H0zM1 2v7h8V2z"/></svg>';
const minSvg = '<svg viewBox="0 0 10 10"><path d="M1 7h6v2H1z"/></svg>';

/**
 * spec: { title, img (data URL), w, h, build(win) → { body, status?, onFocus? } | Node,
 *         menu?: [labels], dialog?: true (centred, no minimize/maximize), modal?: true }
 */
function openWindow(id, spec) {
  const existing = open.get(id);
  if (existing) { existing.el.classList.remove("is-min"); focusWin(id); return existing.win; }

  const btns = spec.dialog
    ? [h("button", { class: "btn tbtn", "aria-label": t("win.close"), html: closeSvg, onclick: () => closeWin(id) })]
    : [
      h("button", { class: "btn tbtn", "aria-label": t("win.min"), html: minSvg, onclick: () => minimize(id) }),
      h("button", { class: "btn tbtn", "aria-label": t("win.max"), html: maxSvg, onclick: () => toggleMax(id) }),
      h("button", { class: "btn tbtn", "aria-label": t("win.close"), html: closeSvg, onclick: () => closeWin(id) }),
    ];
  const title = h("span", { class: "titlebar__title" }, spec.title);
  const bar = h("header", { class: "titlebar" }, h("img", { class: "titlebar__icon", src: spec.img, alt: "" }), title, h("div", { class: "titlebar__btns" }, btns));
  const body = h("div", { class: `window__body${spec.flat ? "" : " bevel-in"}` });
  const el = h("section", { class: `window bevel-out is-opening${spec.dialog ? " is-dialog" : ""}`, role: "dialog", "aria-label": spec.title, "data-id": id },
    bar,
    spec.menu ? h("nav", { class: "menubar" }, spec.menu.map((m) => (typeof m === "string"
      ? h("span", { "aria-hidden": "true" }, m)
      : h("button", { class: "menubar__item", "aria-haspopup": m.items ? "menu" : null, onclick: (e) => {
        if (m.onClick) return m.onClick();
        const r = e.currentTarget.getBoundingClientRect();
        contextMenu(r.left, r.bottom, m.items());
      } }, m.label)))) : null,
    body);

  const desk = $("#desktop").getBoundingClientRect();
  const w = Math.min(spec.w, desk.width - 16), hgt = Math.min(spec.h, desk.height - 16);
  let x, y;
  if (spec.dialog || spec.center) { x = (desk.width - w) / 2 + (spec.dialog ? 0 : cascade * 10); y = Math.max(8, (desk.height - hgt) / 2.4); }
  else { x = Math.min(160 + cascade * 28, desk.width - w - 8); y = Math.min(40 + cascade * 26, desk.height - hgt - 8); cascade = (cascade + 1) % 8; }
  Object.assign(el.style, { left: `${Math.max(0, x)}px`, top: `${Math.max(0, y)}px`, width: `${w}px`, height: spec.autoHeight ? "auto" : `${hgt}px` });
  el.addEventListener("animationend", () => el.classList.remove("is-opening"), { once: true });

  const win = { id, el, body, setTitle: (s) => { title.textContent = s; task.title = s; task.lastChild.textContent = s; } };
  const content = spec.build(win);
  body.append(content.body || content);
  if (content.status) el.append(content.status);
  win.onFocus = content.onFocus;
  win.onClose = content.onClose;

  el.addEventListener("pointerdown", () => focusWin(id), true);
  if (!spec.dialog) bar.addEventListener("dblclick", (e) => { if (!e.target.closest(".tbtn")) toggleMax(id); });
  makeDraggable(el, bar);
  el.addEventListener("keydown", (e) => { if (e.key === "Escape" && spec.dialog) { e.stopPropagation(); closeWin(id); } });

  const task = h("button", { class: "btn task", "aria-pressed": "false", title: spec.title, onclick: () => onTask(id) },
    h("img", { src: spec.img, alt: "" }), h("span", {}, spec.title));
  if (spec.modal) {
    win.shade = h("div", { class: "modal-shade", onpointerdown: (e) => { e.preventDefault(); el.classList.remove("is-shake"); void el.offsetWidth; el.classList.add("is-shake"); } });
    winLayer.append(win.shade);
  } else tasks.append(task);
  winLayer.append(el);
  open.set(id, { el, task, win });
  focusWin(id);
  return win;
}

function focusWin(id) {
  for (const [oid, w] of open) {
    const on = oid === id;
    w.el.classList.toggle("is-active", on);
    w.task.setAttribute("aria-pressed", String(on && !w.el.classList.contains("is-min")));
  }
  const w = open.get(id);
  if (!w) return;
  if (w.win.shade) w.win.shade.style.zIndex = ++z;
  if (w.el.style.zIndex != z || w.win.shade) w.el.style.zIndex = ++z;
  w.win.onFocus?.();
}
function minimize(id) { const w = open.get(id); w.el.classList.add("is-min"); w.el.classList.remove("is-active"); w.task.setAttribute("aria-pressed", "false"); }
function toggleMax(id) { open.get(id).el.classList.toggle("is-max"); }
function closeWin(id) {
  const w = open.get(id);
  if (!w) return;
  w.win.onClose?.();
  w.el.remove(); w.task.remove(); w.win.shade?.remove();
  open.delete(id);
}
function onTask(id) {
  const w = open.get(id);
  if (w.el.classList.contains("is-active") && !w.el.classList.contains("is-min")) minimize(id);
  else { w.el.classList.remove("is-min"); focusWin(id); }
}
function makeDraggable(el, handle) {
  let sx, sy, ox, oy, dragging = false;
  handle.addEventListener("pointerdown", (e) => {
    if (e.button !== 0 || e.target.closest(".tbtn") || el.classList.contains("is-max")) return;
    dragging = true; sx = e.clientX; sy = e.clientY; ox = el.offsetLeft; oy = el.offsetTop;
    handle.setPointerCapture(e.pointerId);
  });
  handle.addEventListener("pointermove", (e) => {
    if (!dragging) return;
    const desk = winLayer.parentElement.getBoundingClientRect();
    el.style.left = `${Math.min(Math.max(ox + e.clientX - sx, 60 - el.offsetWidth), desk.width - 60)}px`;
    el.style.top = `${Math.min(Math.max(oy + e.clientY - sy, 0), desk.height - 30)}px`;
  });
  const stop = () => { dragging = false; };
  handle.addEventListener("pointerup", stop);
  handle.addEventListener("pointercancel", stop);
}

/* ---------- message boxes ---------- */
function messageBox({ title, text, img, buttons }) {
  img ||= icon("stop");
  return new Promise((resolve) => {
    const id = "msg:" + db.newId();
    let result = null;
    openWindow(id, {
      title, img, w: 380, h: 170, dialog: true, modal: true, autoHeight: true, flat: true,
      build: () => {
        const row = h("div", { class: "msg__btns" }, buttons.map((b, i) => h("button", {
          class: `btn${i === 0 ? " btn--primary" : ""}`, onclick: () => { result = b.value; closeWin(id); },
        }, b.label)));
        const body = h("div", { class: "msg" }, h("div", { class: "msg__row" }, h("img", { class: "msg__icon", src: img, alt: "" }), h("p", {}, text)), row);
        return { body, onFocus: () => row.firstChild.focus(), onClose: () => resolve(result) };
      },
    });
  });
}
const alertBox = (title, text, img) => messageBox({ title, text, img, buttons: [{ label: t("sc.ok"), value: true }] });
const confirmBox = (title, text) => messageBox({ title, text, img: icon("doc"), buttons: [{ label: t("del.yes"), value: true }, { label: t("del.no"), value: false }] });

/* ---------- context menu ---------- */
let ctxEls = [];
function closeCtx(from = 0) { ctxEls.splice(from).forEach((el) => el.remove()); }
const ctxEl = { contains: (n) => ctxEls.some((el) => el.contains(n)) };
/** items: { label, img?, checked?, radio?, onClick } | { label, items: [...] } (submenu) | "-" */
function contextMenu(x, y, items, level = 0) {
  closeCtx(level);
  const list = h("ul", { class: "ctx bevel-out", role: "menu" }, items.map((it) => {
    if (it === "-") return h("li", { role: "separator" }, h("hr"));
    const sub = !!it.items;
    const btn = h("button", {
      role: sub ? "menuitem" : it.checked === undefined ? "menuitem" : it.radio ? "menuitemradio" : "menuitemcheckbox",
      "aria-checked": it.checked === undefined || sub ? null : String(it.checked), "aria-haspopup": sub ? "menu" : null,
    }, h("span", { class: "ctx__mark" }, it.checked ? (it.radio ? "●" : "✓") : it.img ? h("img", { src: it.img, alt: "" }) : ""),
      h("span", { class: "ctx__label" }, it.label), sub ? h("span", { class: "ctx__arrow", "aria-hidden": "true" }) : null);
    const openSub = () => { const r = btn.getBoundingClientRect(); contextMenu(r.right - 3, r.top - 3, it.items, level + 1); };
    if (sub) {
      btn.addEventListener("click", openSub);
      btn.addEventListener("pointerenter", openSub);
      btn.addEventListener("keydown", (e) => { if (e.key === "ArrowRight") { e.preventDefault(); openSub(); } });
    } else {
      btn.addEventListener("click", () => { closeCtx(); it.onClick(); });
      btn.addEventListener("pointerenter", () => closeCtx(level + 1)); // hovering a sibling item closes the submenu
    }
    return h("li", {}, btn);
  }));
  document.body.append(list);
  const r = list.getBoundingClientRect();
  // a submenu that doesn't fit on the right opens to the left of its parent
  const left = level && x + r.width > innerWidth ? ctxEls[level - 1].getBoundingClientRect().left - r.width + 3 : x;
  list.style.left = `${Math.max(2, Math.min(left, innerWidth - r.width - 2))}px`;
  list.style.top = `${Math.max(2, Math.min(y, innerHeight - r.height - 2))}px`;
  ctxEls.push(list);
  const btns = [...list.querySelectorAll("button")];
  btns[0]?.focus({ preventScroll: true });
  list.addEventListener("keydown", (e) => {
    const i = btns.indexOf(document.activeElement);
    if (e.key === "ArrowDown") { e.preventDefault(); btns[(i + 1) % btns.length].focus(); }
    else if (e.key === "ArrowUp") { e.preventDefault(); btns[(i - 1 + btns.length) % btns.length].focus(); }
    else if (e.key === "ArrowLeft" && level) { e.preventDefault(); closeCtx(level); ctxEls[level - 1]?.querySelector("[aria-haspopup]")?.focus(); }
    else if (e.key === "Escape") closeCtx();
  });
}
document.addEventListener("pointerdown", (e) => { if (ctxEls.length && !ctxEl.contains(e.target)) closeCtx(); }, true);
addEventListener("blur", () => closeCtx());
addEventListener("resize", () => closeCtx());

/* ================= desktop ================= */
const desk = $("#desktop");
const iconsEl = $("#icons");
const CW = 104, CH = 100, PX = 8, PY = 12; // grid cell and padding
const SYSTEM = {
  terminal: { title: () => t("app.terminal"), img: "terminal", open: () => openTerminal() },
  readme: { title: () => "readme.txt", img: "doc", open: () => openReadme() },
};
let selected = null;

function items() {
  const sys = Object.keys(SYSTEM).filter((k) => !state.settings.hidden.includes(k))
    .map((k) => ({ id: "sys:" + k, title: SYSTEM[k].title(), img: icon(SYSTEM[k].img), sys: k }));
  return [...sys, ...state.shortcuts.map((s) => ({ id: s.id, title: s.title, img: iconOf(s.icon), sc: s }))];
}
function grid() {
  const r = desk.getBoundingClientRect();
  return { cols: Math.max(1, Math.floor((r.width - PX * 2) / CW)), rows: Math.max(1, Math.floor((r.height - PY * 2) / CH)) };
}
const key = (c, r) => c + "," + r;
/** Layout: saved positions; icons without one or that don't fit go to the first free cell (top to bottom, left to right). */
function place(list = items()) {
  const { cols, rows } = grid();
  const used = new Set(), pos = new Map();
  for (const it of list) {
    const p = state.layout[it.id];
    if (p && p[0] < cols && p[1] < rows && !used.has(key(...p))) { used.add(key(...p)); pos.set(it.id, p); }
  }
  for (const it of list) if (!pos.has(it.id)) { const p = freeCell(used, rows); used.add(key(...p)); pos.set(it.id, p); }
  return pos;
}
function freeCell(used, rows = grid().rows, from = [0, 0]) {
  let [c, r] = from;
  while (used.has(key(c, r))) { if (++r >= rows) { r = 0; c++; } }
  return [c, r];
}
const cellAt = (x, y) => {
  const { cols, rows } = grid();
  return [Math.min(cols - 1, Math.max(0, Math.floor((x - PX) / CW))), Math.min(rows - 1, Math.max(0, Math.floor((y - PY) / CH)))];
};

function renderDesktop() {
  const list = items();
  const pos = place(list);
  iconsEl.replaceChildren(...list.map((it) => {
    const [c, r] = pos.get(it.id);
    const el = h("button", {
      class: `icon${selected === it.id ? " is-selected" : ""}`, role: "option", "data-id": it.id, title: it.sc ? `${it.title}\n${short(it.sc.url)}` : it.title,
      style: `left:${PX + c * CW}px;top:${PY + r * CH}px`,
    }, h("img", { class: "icon__img", src: it.img, alt: "", draggable: "false" }), h("span", { class: "icon__label" }, it.title));
    bindIcon(el, it, pos);
    return el;
  }));
}

function select(id) {
  selected = id;
  iconsEl.querySelectorAll(".icon").forEach((el) => el.classList.toggle("is-selected", el.dataset.id === id));
}
function openItem(it, e) {
  if (it.sys) SYSTEM[it.sys].open();
  else navigate(it.sc.url, modeOf(e));
}

function bindIcon(el, it, pos) {
  let start = null, dragging = false, moved = false;
  el.addEventListener("pointerdown", (e) => {
    if (e.button !== 0) return;
    select(it.id);
    start = { x: e.clientX, y: e.clientY, left: el.offsetLeft, top: el.offsetTop };
    moved = false;
    el.setPointerCapture(e.pointerId);
  });
  el.addEventListener("pointermove", (e) => {
    if (!start) return;
    const dx = e.clientX - start.x, dy = e.clientY - start.y;
    if (!dragging && Math.hypot(dx, dy) > 5) { dragging = true; el.classList.add("is-dragging"); }
    if (dragging) { el.style.left = `${start.left + dx}px`; el.style.top = `${start.top + dy}px`; }
  });
  const end = (e) => {
    if (!start) return;
    const was = dragging;
    dragging = false; start = null;
    el.classList.remove("is-dragging");
    if (!was || e.type === "pointercancel") { if (was) renderDesktop(); return; }
    moved = true;
    // dropped: into the cell under the icon's centre; if occupied, swap
    const target = cellAt(el.offsetLeft + CW / 2, el.offsetTop + 30);
    const from = pos.get(it.id);
    const layout = Object.fromEntries(pos);
    const other = [...pos].find(([id, p]) => id !== it.id && p[0] === target[0] && p[1] === target[1]);
    if (other) layout[other[0]] = from;
    layout[it.id] = target;
    state.layout = layout;
    renderDesktop();
    persist(() => db.saveLayout(layout));
  };
  el.addEventListener("pointerup", end);
  el.addEventListener("pointercancel", end);
  el.addEventListener("click", (e) => {
    if (moved) { moved = false; return; }
    if (state.settings.single || mqCoarse.matches || e.detail === 0 || e.ctrlKey || e.metaKey) openItem(it, e);
  });
  el.addEventListener("dblclick", (e) => { if (!state.settings.single && !moved) openItem(it, e); });
  el.addEventListener("auxclick", (e) => { if (e.button === 1 && it.sc) { e.preventDefault(); navigate(it.sc.url, "background"); } });
  el.addEventListener("mousedown", (e) => { if (e.button === 1) e.preventDefault(); }); // no autoscroll
  el.addEventListener("contextmenu", (e) => {
    e.preventDefault(); e.stopPropagation();
    select(it.id);
    contextMenu(e.clientX, e.clientY, iconMenu(it));
  });
}

function iconMenu(it) {
  if (it.sys) return [
    { label: t("ctx.open"), onClick: () => openItem(it) },
    "-",
    { label: t("ctx.hide"), onClick: () => { state.settings.hidden = [...new Set([...state.settings.hidden, it.sys])]; renderDesktop(); saveSettings(); } },
  ];
  return [
    { label: t("ctx.open"), onClick: () => navigate(it.sc.url) },
    { label: t("ctx.openNew"), onClick: () => navigate(it.sc.url, "foreground") },
    "-",
    { label: t("ctx.props"), onClick: () => shortcutDialog(it.sc) },
    { label: t("ctx.delete"), onClick: () => deleteShortcut(it.sc) },
  ];
}

function desktopMenu(cell) {
  const s = state.settings;
  const toggle = (k, apply) => () => { s[k] = !s[k]; apply?.(); saveSettings(); };
  return [
    { label: t("ctx.new"), img: icon("link"), onClick: () => shortcutDialog(null, { cell }) },
    { label: t("ctx.arrange"), onClick: arrange },
    { label: t("ctx.wallpaper"), onClick: () => wallpaperDialog() },
    { label: t("ctx.backup"), items: [
      { label: t("ctx.export"), onClick: exportBackup },
      { label: t("ctx.import"), onClick: pickBackup },
    ] },
    { label: t("ctx.reset"), items: [
      { label: t("reset.settings"), onClick: resetSettings },
      { label: t("reset.all"), onClick: resetAll },
    ] },
    s.hidden.length ? { label: t("ctx.restore"), onClick: () => { s.hidden = []; renderDesktop(); saveSettings(); } } : null,
    "-",
    { label: t("ctx.single"), checked: s.single, onClick: toggle("single") },
    { label: t("ctx.sheep"), items: [0, 1, 2, 3, 4, 5].map((n) => ({
      label: n ? String(n) : t("sheep.none"), radio: true, checked: s.sheep === n, onClick: () => { s.sheep = n; applySheep(); saveSettings(); },
    })) },
    { label: t("ctx.crt"), checked: s.crt, onClick: toggle("crt", applyCrt) },
    { label: t("ctx.dark"), checked: s.theme === "dark", onClick: () => { s.theme = s.theme === "dark" ? "light" : "dark"; applyTheme(); saveSettings(); } },
    { label: t("ctx.font"), items: FONTS.map((f) => ({ label: t("font." + f), radio: true, checked: (s.font || "pixel") === f, onClick: () => { s.font = f; applyFont(); saveSettings(); } })) },
    "-",
    { label: t("app.terminal"), img: icon("terminal"), onClick: openTerminal },
    { label: t("app.taskmgr"), img: icon("taskmgr"), onClick: openTaskManager },
    { label: t("app.about"), img: icon("spark"), onClick: openAbout },
  ].filter(Boolean);
}

function arrange() {
  // order: system icons, then shortcuts alphabetically — in columns top to bottom
  const list = items();
  const sys = list.filter((i) => i.sys), scs = list.filter((i) => i.sc).sort((a, b) => a.title.localeCompare(b.title, LOCALE));
  const { rows } = grid();
  const layout = {};
  [...sys, ...scs].forEach((it, n) => { layout[it.id] = [Math.floor(n / rows), n % rows]; });
  state.layout = layout;
  renderDesktop();
  persist(() => db.saveLayout(layout));
}

async function deleteShortcut(sc) {
  if (!(await confirmBox(t("del.title"), t("del.text", { name: sc.title })))) return;
  state.shortcuts = state.shortcuts.filter((s) => s.id !== sc.id);
  const { [sc.id]: _, ...layout } = state.layout;
  state.layout = layout;
  if (selected === sc.id) selected = null;
  closeWin("props:" + sc.id);
  renderDesktop();
  persist(() => db.removeShortcut(sc.id, layout));
}

/** Save a shortcut (a new one goes to the given or first free cell). */
async function upsertShortcut(sc, cell) {
  const isNew = !scById(sc.id);
  if (isNew) {
    const pos = place();
    const used = new Set([...pos.values()].map((p) => key(...p)));
    const target = cell && !used.has(key(...cell)) ? cell : freeCell(used, grid().rows, cell || [0, 0]);
    state.layout = { ...Object.fromEntries(pos), [sc.id]: target };
    state.shortcuts.push(sc);
  } else state.shortcuts = state.shortcuts.map((s) => (s.id === sc.id ? sc : s));
  selected = sc.id;
  renderDesktop();
  const ok = await persist(async () => { await db.saveShortcut(sc); if (isNew) await db.saveLayout(state.layout); });
  if (!ok) { await reload(); renderDesktop(); } // didn't fit in sync — show what was actually saved
}

function setupDesktop() {
  desk.setAttribute("aria-label", t("desktop"));
  desk.addEventListener("pointerdown", (e) => { if (!e.target.closest(".icon") && !e.target.closest(".window")) select(null); });
  desk.addEventListener("contextmenu", (e) => {
    if (e.target.closest(".window") || e.target.closest(".icon")) return; // inside windows — the regular browser menu (copy etc.)
    e.preventDefault();
    const r = desk.getBoundingClientRect();
    contextMenu(e.clientX, e.clientY, desktopMenu(cellAt(e.clientX - r.left, e.clientY - r.top)));
  });
  document.addEventListener("keydown", (e) => {
    if (!selected || e.target.closest("input, textarea, .window")) return;
    const it = items().find((i) => i.id === selected);
    if (!it) return;
    if (e.key === "Enter") openItem(it, e);
    else if ((e.key === "Delete" || (e.key === "Backspace" && e.metaKey)) && it.sc) deleteShortcut(it.sc);
    else if (e.key === "F2" && it.sc) { e.preventDefault(); shortcutDialog(it.sc); }
  });

  // dragging links from pages and the bookmarks bar → shortcut
  let depth = 0;
  const isFile = (e) => [...e.dataTransfer.types].includes("Files");
  const isLink = (e) => isFile(e) || [...e.dataTransfer.types].some((x) => x === "text/uri-list" || x === "text/x-moz-url");
  desk.addEventListener("dragenter", (e) => { if (isLink(e)) { depth++; desk.classList.add("is-drop"); } });
  desk.addEventListener("dragleave", () => { if (--depth <= 0) { depth = 0; desk.classList.remove("is-drop"); } });
  desk.addEventListener("dragover", (e) => { if (isLink(e)) { e.preventDefault(); e.dataTransfer.dropEffect = "link"; } });
  desk.addEventListener("drop", async (e) => {
    depth = 0; desk.classList.remove("is-drop");
    if (!isLink(e)) return;
    e.preventDefault();
    const file = [...e.dataTransfer.files].find((f) => f.type.startsWith("image/"));
    if (file) return wallpaperDialog(file);
    if (isFile(e)) return;
    const url = normalizeUrl(e.dataTransfer.getData("text/uri-list").split(/\r?\n/).find((l) => l && !l.startsWith("#")));
    if (!url) return;
    let title = "";
    const html = e.dataTransfer.getData("text/html");
    if (html) title = new DOMParser().parseFromString(html, "text/html").querySelector("a")?.textContent.trim() || "";
    const plain = e.dataTransfer.getData("text/plain").trim();
    if (!title && plain && !/^[a-z]+:\/\//i.test(plain)) title = plain;
    const r = desk.getBoundingClientRect();
    const fav = await faviconIcon(url, { colors: 8, outline: true });
    await upsertShortcut({
      id: db.newId(), title: (title || hostName(url)).slice(0, 60), url,
      icon: fav.icon || { p: "globe" }, src: fav.icon ? { m: "site", c: 8, o: true } : { m: "preset" }, created: Date.now(),
    }, cellAt(e.clientX - r.left, e.clientY - r.top));
  });
  const hint = h("div", { class: "drop-hint" }, t("drop.hint"));
  desk.append(hint);

  let rt;
  addEventListener("resize", () => { clearTimeout(rt); rt = setTimeout(renderDesktop, 80); });
}

/* ================= shortcut dialog ================= */
function shortcutDialog(sc = null, { cell } = {}) {
  const id = sc ? "props:" + sc.id : "new-shortcut";
  openWindow(id, {
    title: sc ? t("sc.props", { name: sc.title }) : t("sc.new"), img: icon("link"),
    w: 460, h: 560, dialog: true, flat: true, autoHeight: true,
    build: (win) => buildShortcutForm(win, sc, cell),
  });
}

function buildShortcutForm(win, sc, cell) {
  const src = sc?.src || { m: "site", c: 8, o: true };
  const st = {
    mode: src.m || "site", colors: src.c || 8, outline: src.o !== false,
    preset: sc?.icon?.p || "globe", emoji: src.e || "🌐", image: null,
    icon: sc?.icon || { p: "globe" }, favKnown: null, touchedTitle: !!sc,
  };
  const field = (attrs) => h("input", { class: "field", type: "text", autocomplete: "off", spellcheck: "false", ...attrs });
  const name = field({ value: sc?.title || "", maxlength: "60" });
  const url = field({ value: sc?.url || "", placeholder: t("sc.urlPh") });
  const urlErr = h("div", { class: "sc-err", hidden: true }, t("sc.badUrl"));
  const prevImg = h("img", { class: "icon__img", alt: "" });
  const prevLabel = h("span", { class: "icon__label" });
  const preview = h("div", { class: "sc-preview" }, h("div", { class: "icon" }, prevImg, prevLabel));

  // ---- icon tabs ----
  const MODES = ["site", "preset", "emoji", "image"];
  const tabBtns = MODES.map((m) => h("button", { class: "tab", role: "tab", onclick: () => setMode(m) }, t("sc.tab." + m)));
  const siteStatus = h("p", { class: "sc-note" });
  const siteBig = h("img", { class: "sc-big", alt: "" });
  const panels = {
    site: h("div", { class: "sc-panel sc-site" }, siteBig, siteStatus),
    preset: h("div", { class: "sc-panel sc-grid" }, PRESETS.map((p) => h("button", { class: "sc-cell", title: p, "data-v": p, onclick: () => { st.preset = p; refresh(); } }, h("img", { src: icon(p), alt: p })))),
    emoji: h("div", { class: "sc-panel" },
      h("div", { class: "sc-grid sc-grid--emoji" }, EMOJI.map((em) => h("button", { class: "sc-cell sc-emoji", "data-v": em, onclick: () => { st.emoji = em; emojiInput.value = em; refresh(); } }, em))),
      h("label", { class: "sc-inline" }, t("sc.yourEmoji"), h("span", {}))),
    image: h("div", { class: "sc-panel sc-site" }),
  };
  const emojiInput = field({ value: st.emoji, class: "field sc-emoji-input", maxlength: "16" });
  panels.emoji.lastChild.lastChild.replaceWith(emojiInput);
  emojiInput.addEventListener("input", () => { const v = emojiInput.value.trim(); if (v) { st.emoji = [...new Intl.Segmenter().segment(v)][0]?.segment || v; refresh(); } });

  const fileIn = h("input", { type: "file", accept: "image/*,.ico,.svg", hidden: true });
  const imageBig = h("img", { class: "sc-big", alt: "" });
  panels.image.append(imageBig, h("div", {}, h("button", { class: "btn", onclick: () => fileIn.click() }, t("sc.pickImage")), h("p", { class: "sc-note" }, t("sc.imageHint"))), fileIn);
  fileIn.addEventListener("change", async () => {
    const f = fileIn.files[0];
    if (!f) return;
    const im = new Image();
    im.src = URL.createObjectURL(f);
    try { await im.decode(); st.image = im; refresh(); } catch { /* not an image */ }
  });

  const colorsSel = h("select", { class: "field field--select" }, [4, 6, 8, 12, 16].map((n) => h("option", { value: n, selected: n === st.colors }, String(n))));
  colorsSel.addEventListener("change", () => { st.colors = +colorsSel.value; refresh(); });
  const outlineCb = h("input", { type: "checkbox", checked: st.outline });
  outlineCb.addEventListener("change", () => { st.outline = outlineCb.checked; refresh(); });
  const opts = h("div", { class: "sc-opts" }, h("label", { class: "sc-inline" }, t("sc.colors"), colorsSel), h("label", { class: "sc-inline" }, outlineCb, t("sc.outline")));

  const tabsBox = h("div", { class: "sc-tabs" }, h("div", { class: "tabs", role: "tablist" }, tabBtns), h("div", { class: "tabs__body bevel-out" }, Object.values(panels), opts));

  function setMode(m) { st.mode = m; refresh(); }

  // ---- icon rebuild ----
  let favTimer = 0, favSeq = 0;
  async function refresh() {
    tabBtns.forEach((b, i) => b.setAttribute("aria-selected", String(MODES[i] === st.mode)));
    for (const m of MODES) panels[m].hidden = m !== st.mode;
    opts.hidden = st.mode === "preset";
    panels.preset.querySelectorAll(".sc-cell").forEach((b) => b.classList.toggle("is-on", b.dataset.v === st.preset));
    panels.emoji.querySelectorAll(".sc-cell").forEach((b) => b.classList.toggle("is-on", b.dataset.v === st.emoji));
    const o = { colors: st.colors, outline: st.outline };
    if (st.mode === "preset") st.icon = { p: st.preset };
    else if (st.mode === "emoji") st.icon = emojiIcon(st.emoji, o) || { p: "globe" };
    else if (st.mode === "image") { st.icon = st.image ? imageIcon(st.image, o) || { p: "doc" } : { p: "doc" }; imageBig.src = iconOf(st.icon); }
    else if (st.mode === "site") {
      const u = normalizeUrl(url.value);
      if (!u) { siteStatus.textContent = t(IS_EXT ? "sc.site.empty" : "sc.site.dev"); st.icon = { p: "globe" }; }
      else {
        siteStatus.textContent = t("sc.site.wait");
        const seq = ++favSeq;
        const res = await faviconIcon(u, o);
        if (seq !== favSeq) return;
        st.favKnown = res.known;
        st.icon = res.icon || { p: "globe" };
        siteStatus.textContent = t(!IS_EXT ? "sc.site.dev" : res.known ? "sc.site.ok" : "sc.site.none");
      }
      siteBig.src = iconOf(st.icon);
    }
    prevImg.src = iconOf(st.icon);
    prevLabel.textContent = name.value.trim() || hostName(normalizeUrl(url.value) || "") || "…";
  }

  url.addEventListener("input", () => {
    urlErr.hidden = true;
    const u = normalizeUrl(url.value);
    if (!st.touchedTitle) name.value = u ? hostName(u) : "";
    prevLabel.textContent = name.value.trim() || "…";
    clearTimeout(favTimer);
    if (st.mode === "site") favTimer = setTimeout(refresh, 350);
  });
  name.addEventListener("input", () => { st.touchedTitle = name.value.trim() !== ""; prevLabel.textContent = name.value.trim() || "…"; });

  async function submit() {
    const u = normalizeUrl(url.value);
    if (!u) { urlErr.hidden = false; url.focus(); return; }
    if (st.mode === "site") { clearTimeout(favTimer); await refresh(); }
    const out = {
      id: sc?.id || db.newId(), title: (name.value.trim() || hostName(u)).slice(0, 60), url: u, icon: st.icon,
      src: st.mode === "preset" ? { m: "preset" } : st.mode === "emoji" ? { m: "emoji", e: st.emoji, c: st.colors, o: st.outline } : { m: st.mode, c: st.colors, o: st.outline },
      created: sc?.created || Date.now(),
    };
    if (st.mode === "image") out.src.m = "image";
    closeWin(win.id);
    await upsertShortcut(out, cell);
  }

  const form = h("form", { class: "sc-form", onsubmit: (e) => { e.preventDefault(); submit(); } },
    h("div", { class: "sc-top" }, preview, h("div", { class: "sc-fields" },
      h("label", {}, h("span", {}, t("sc.url")), url), urlErr,
      h("label", {}, h("span", {}, t("sc.name")), name))),
    h("div", { class: "sc-section" }, t("sc.icon")),
    tabsBox,
    h("div", { class: "msg__btns" },
      h("button", { class: "btn btn--primary", type: "submit" }, t("sc.ok")),
      h("button", { class: "btn", type: "button", onclick: () => closeWin(win.id) }, t("sc.cancel"))));
  refresh();
  return { body: form, onFocus: () => { if (!form.contains(document.activeElement)) (sc ? name : url).focus({ preventScroll: true }); } };
}

/* ================= wallpaper ================= */
// The wallpaper is stored on this computer only (localStorage of the extension page): sync can't hold an image.
// js/theme.js reads it synchronously before paint. { src: downscaled original, img: stylized, style, px, colors, dim }
const WP_KEY = "kos.wallpaper";
const loadWall = () => { try { return JSON.parse(localStorage.getItem(WP_KEY)); } catch { return null; } };
function applyWall(w = loadWall()) {
  const root = document.documentElement;
  root.classList.toggle("has-wall", !!w?.img);
  if (w?.img) { root.style.setProperty("--wall", `url("${w.img}")`); root.style.setProperty("--wall-dim", String((w.dim ?? 35) / 100)); }
  else { root.style.removeProperty("--wall"); root.style.removeProperty("--wall-dim"); }
}
addEventListener("storage", (e) => { if (e.key === WP_KEY) applyWall(); });

async function loadImg(src) { const im = new Image(); im.src = src; await im.decode(); return im; }

function wallpaperDialog(file = null) {
  const existing = open.get("wallpaper");
  if (existing) { closeWin("wallpaper"); }
  openWindow("wallpaper", {
    title: t("wp.title"), img: icon("sun"), w: 520, h: 520, dialog: true, flat: true, autoHeight: true,
    build: (win) => buildWallpaperForm(win, file),
  });
}

function buildWallpaperForm(win, file) {
  const saved = loadWall();
  const st = { src: saved?.src || null, img: saved?.img || null, style: saved?.style || "dither", px: saved?.px || 240, colors: saved?.colors || 16, dim: saved?.dim ?? 35, image: null };
  const r = desk.getBoundingClientRect();
  const aspect = r.width / Math.max(1, r.height);

  const dimEl = h("div", { class: "wp-preview__dim" });
  const empty = h("div", { class: "wp-preview__empty" }, t("wp.hint"));
  const sample = (img, label) => h("div", { class: "icon" }, h("img", { class: "icon__img", src: icon(img), alt: "" }), h("span", { class: "icon__label" }, label));
  const preview = h("div", { class: "wp-preview", style: `--ar:${aspect.toFixed(3)}` }, dimEl,
    h("div", { class: "wp-preview__icons" }, sample("terminal", t("app.terminal")), sample("globe", "example.com")), empty);

  const sel = (opts, value, on) => {
    const el = h("select", { class: "field field--select" }, opts.map(([v, label]) => h("option", { value: v, selected: String(v) === String(value) }, label)));
    el.addEventListener("change", () => on(el.value));
    return el;
  };
  const styleSel = sel([["dither", t("wp.dither")], ["flat", t("wp.flat")], ["duo", t("wp.duo")]], st.style, (v) => { st.style = v; restyle(); });
  const pxSel = sel([[160, t("wp.px.l")], [240, t("wp.px.m")], [360, t("wp.px.s")]], st.px, (v) => { st.px = +v; restyle(); });
  const colorsLbl = h("label", { class: "sc-inline" }, t("wp.colors"), sel([[8, "8"], [16, "16"], [32, "32"]], st.colors, (v) => { st.colors = +v; restyle(); }));
  const dimIn = h("input", { type: "range", min: "0", max: "80", step: "5", value: st.dim });
  const dimVal = h("span", {}, `${st.dim}%`);
  dimIn.addEventListener("input", () => { st.dim = +dimIn.value; dimVal.textContent = `${st.dim}%`; paint(); });

  const fileIn = h("input", { type: "file", accept: "image/*", hidden: true });
  fileIn.addEventListener("change", () => fileIn.files[0] && useFile(fileIn.files[0]));

  function paint() {
    preview.style.backgroundImage = st.img ? `url("${st.img}")` : "";
    dimEl.style.backgroundColor = st.img ? `rgba(8, 11, 16, ${st.dim / 100})` : "transparent";
    empty.hidden = !!st.img;
    colorsLbl.hidden = st.style === "duo";
  }
  async function restyle() {
    paint();
    if (!st.image && st.src) { try { st.image = await loadImg(st.src); } catch { return; } }
    if (!st.image) return;
    st.img = stylizeWallpaper(st.image, { width: st.px, style: st.style, colors: st.colors, aspect, theme: state.settings.theme });
    paint();
  }
  async function useFile(f) {
    const url = URL.createObjectURL(f);
    try {
      const im = await loadImg(url);
      st.src = shrinkSource(im);
      st.image = await loadImg(st.src);
      await restyle();
    } catch { /* not an image */ } finally { URL.revokeObjectURL(url); }
  }

  function save() {
    if (!st.img) { closeWin(win.id); return; }
    const w = { src: st.src, img: st.img, style: st.style, px: st.px, colors: st.colors, dim: st.dim };
    try { localStorage.setItem(WP_KEY, JSON.stringify(w)); }
    catch { alertBox(t("err.title"), t("wp.big")); return; }
    applyWall(w);
    closeWin(win.id);
  }
  function remove() { localStorage.removeItem(WP_KEY); applyWall(null); closeWin(win.id); }

  const body = h("div", { class: "wp-form" },
    preview,
    h("div", { class: "wp-row" },
      h("button", { class: "btn", onclick: () => fileIn.click() }, t("wp.pick")), fileIn,
      h("label", { class: "sc-inline" }, t("wp.style"), styleSel),
      h("label", { class: "sc-inline" }, t("wp.pixels"), pxSel),
      colorsLbl),
    h("div", { class: "wp-row" }, h("label", { class: "sc-inline" }, t("wp.dim"), dimIn, dimVal)),
    h("div", { class: "wp-btns" },
      saved?.img ? h("button", { class: "btn", onclick: remove }, t("wp.remove")) : null,
      h("span", { class: "spacer" }),
      h("button", { class: "btn btn--primary", onclick: save }, t("sc.ok")),
      h("button", { class: "btn", onclick: () => closeWin(win.id) }, t("sc.cancel"))));
  paint();
  if (file) useFile(file);
  return { body };
}

/* ================= backup: JSON export / import ================= */
const BACKUP_FORMAT = 1;

function exportBackup() {
  const data = {
    app: "bookmarkOS", format: BACKUP_FORMAT, version: VERSION, exported: new Date().toISOString(),
    settings: state.settings, layout: state.layout, shortcuts: state.shortcuts, wallpaper: loadWall(),
  };
  const blob = new Blob([JSON.stringify(data, null, 1)], { type: "application/json" });
  const a = h("a", { href: URL.createObjectURL(blob), download: `bookmarkos-backup-${new Date().toISOString().slice(0, 10)}.json` });
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

function pickBackup() {
  const input = h("input", { type: "file", accept: ".json,application/json", hidden: true });
  input.addEventListener("change", async () => {
    const f = input.files[0];
    input.remove();
    if (f) importBackup(await f.text());
  });
  document.body.append(input);
  input.click();
}

// the file is untrusted — validate every field, drop the rest
const HEX = /^#[0-9a-f]{6}$/i;
function cleanIcon(ic) {
  if (ic && typeof ic.p === "string" && ICONS[ic.p]) return { p: ic.p };
  if (ic && Array.isArray(ic.pal) && ic.pal.length <= PX_CHARS.length && ic.pal.every((c) => HEX.test(c))
    && typeof ic.px === "string" && ic.px.length === 256 && [...ic.px].every((ch) => ch === "." || PX_CHARS.indexOf(ch) > -1 && PX_CHARS.indexOf(ch) < ic.pal.length)) {
    return { pal: ic.pal.map((c) => c.toLowerCase()), px: ic.px };
  }
  return { p: "globe" };
}
function cleanShortcut(raw, i) {
  const url = raw && typeof raw.url === "string" ? normalizeUrl(raw.url) : null;
  if (!url) return null;
  const src = raw.src && typeof raw.src === "object" ? {
    m: ["site", "preset", "emoji", "image"].includes(raw.src.m) ? raw.src.m : "preset",
    ...(typeof raw.src.e === "string" ? { e: raw.src.e.slice(0, 16) } : {}),
    ...(Number.isInteger(raw.src.c) ? { c: Math.max(2, Math.min(16, raw.src.c)) } : {}),
    ...(typeof raw.src.o === "boolean" ? { o: raw.src.o } : {}),
  } : { m: "preset" };
  return {
    oldId: String(raw.id ?? ""), id: db.newId() + i, url,
    title: (typeof raw.title === "string" && raw.title.trim() ? raw.title.trim() : hostName(url)).slice(0, 60),
    icon: cleanIcon(raw.icon), src, created: Number.isFinite(raw.created) ? raw.created : Date.now() + i,
  };
}
const cleanCell = (p) => (Array.isArray(p) && p.length === 2 && p.every((n) => Number.isInteger(n) && n >= 0 && n < 200) ? p : null);

async function importBackup(text) {
  let data;
  try { data = JSON.parse(text); } catch { data = null; }
  if (!data || data.app !== "bookmarkOS" && data.app !== "karpovOS" || !Array.isArray(data.shortcuts)) return alertBox(t("err.title"), t("imp.bad"));
  const list = data.shortcuts.slice(0, 500).map(cleanShortcut).filter(Boolean);

  const choice = await messageBox({
    title: t("imp.title"), text: t("imp.text", { n: list.length }), img: icon("folder"),
    buttons: [{ label: t("imp.replace"), value: "replace" }, { label: t("imp.merge"), value: "merge" }, { label: t("imp.cancel"), value: null }],
  });
  if (!choice) return;

  const strip = ({ oldId, ...s }) => s;
  const known = new Set(state.shortcuts.map((s) => s.url));
  const fresh = choice === "merge" ? list.filter((s) => !known.has(s.url)) : list;
  let settings = state.settings, layout;

  if (choice === "replace") {
    const rawSet = data.settings && typeof data.settings === "object" ? data.settings : {};
    settings = {
      ...db.DEFAULT_SETTINGS,
      theme: rawSet.theme === "light" ? "light" : "dark", crt: !!rawSet.crt, sheep: db.sheepCount(rawSet.sheep), termStart: !!rawSet.termStart, termSearch: !!rawSet.termSearch, single: !!rawSet.single,
      font: FONTS.includes(rawSet.font) ? rawSet.font : "pixel",
      hidden: Array.isArray(rawSet.hidden) ? rawSet.hidden.filter((k) => k in SYSTEM) : [],
    };
    // positions from the file move to the new ids; place() handles occupied/broken cells
    const rawLay = data.layout && typeof data.layout === "object" ? data.layout : {};
    layout = {};
    for (const k of Object.keys(SYSTEM)) { const c = cleanCell(rawLay["sys:" + k]); if (c) layout["sys:" + k] = c; }
    for (const s of fresh) { const c = cleanCell(rawLay[s.oldId]); if (c) layout[s.id] = c; }
  } else {
    // add into the first free cells
    const pos = place();
    const used = new Set([...pos.values()].map((p) => key(...p)));
    layout = Object.fromEntries(pos);
    for (const s of fresh) { const c = freeCell(used); used.add(key(...c)); layout[s.id] = c; }
  }
  const shortcuts = fresh.map(strip);
  const all = choice === "replace" ? shortcuts : [...state.shortcuts, ...shortcuts];

  // check up front that it fits in sync, to avoid a half-done import
  const need = db.bytesOf({ settings, layout, ...Object.fromEntries(all.map((s) => ["sc:" + s.id, s])) });
  if (need > db.SYNC_QUOTA - 512) return alertBox(t("err.title"), t("imp.big", { kb: Math.ceil(need / 1024) }));

  const ok = await persist(() => (choice === "replace" ? db.replaceAll(settings, layout, shortcuts) : db.addMany(shortcuts, layout)));
  if (ok && choice === "replace" && data.wallpaper && typeof data.wallpaper.img === "string" && data.wallpaper.img.startsWith("data:image/")) {
    const w = data.wallpaper;
    try {
      localStorage.setItem(WP_KEY, JSON.stringify({
        src: typeof w.src === "string" && w.src.startsWith("data:image/") ? w.src : null, img: w.img,
        style: ["dither", "flat", "duo"].includes(w.style) ? w.style : "dither", px: +w.px || 240, colors: +w.colors || 16,
        dim: Math.max(0, Math.min(80, +w.dim || 0)),
      }));
    } catch { /* wallpaper didn't fit — no big deal */ }
  }
  await reload();
  applyTheme(); applyFont(); applyCrt(); applySheep(); applyWall();
  renderDesktop();
  if (ok) {
    const skipped = list.length - fresh.length;
    alertBox(t("imp.okTitle"), t("imp.done", { added: shortcuts.length }) + (skipped ? " " + t("imp.skipped", { n: skipped }) : ""), icon("folder"));
  }
}

/* ================= task manager & tray stats ================= */
// Only what Chrome gives without extra permissions: tab/window counts (no titles or addresses),
// tab discarding and muting, web APIs (cores, approximate memory, network, battery) and own storage size.
const HAS_TABS = IS_EXT && !!chrome.tabs?.query;

async function tabStats() {
  if (!HAS_TABS) return null;
  const [tabs, wins] = await Promise.all([chrome.tabs.query({}), chrome.windows.getAll()]);
  return {
    windows: wins.length, tabs: tabs.length,
    pinned: tabs.filter((x) => x.pinned).length, audible: tabs.filter((x) => x.audible).length,
    muted: tabs.filter((x) => x.mutedInfo?.muted).length, discarded: tabs.filter((x) => x.discarded).length,
    loading: tabs.filter((x) => x.status === "loading").length, groups: tabs.filter((x) => x.groupId > -1).length,
    list: tabs,
  };
}
async function discardBackground() {
  const tabs = await chrome.tabs.query({ active: false, discarded: false, audible: false, pinned: false });
  let n = 0;
  for (const tb of tabs) { if (tb.autoDiscardable === false) continue; try { if (await chrome.tabs.discard(tb.id)) n++; } catch { /* can't discard this one */ } }
  return n;
}
async function muteAll(muted) {
  const tabs = await chrome.tabs.query(muted ? { audible: true } : { muted: true });
  await Promise.all(tabs.map((tb) => chrome.tabs.update(tb.id, { muted }).catch(() => {})));
}
const kb = (bytes) => (bytes < 1024 ? `${bytes} B` : bytes < 1048576 ? `${(bytes / 1024).toFixed(1)} KB` : `${(bytes / 1048576).toFixed(1)} MB`);
function localBytes() {
  let n = 0;
  for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k.startsWith("kos.")) n += (k.length + (localStorage.getItem(k) || "").length) * 2; }
  return n;
}
let battery = null;
const batteryP = navigator.getBattery ? navigator.getBattery().catch(() => null) : Promise.resolve(null);
// on a desktop PC Chrome reports "100%, charging, 0 to full" — that's not a battery
const hasBattery = (b) => b && !(b.level === 1 && b.charging && b.chargingTime === 0);

/** Retro pixel graph: a green line over a grid on black. */
function graph(label, unit, max) {
  const W = 120, H = 28;
  const cv = h("canvas", { width: W, height: H });
  const now = h("div", { class: "tm-graph__now" });
  const el = h("div", { class: "tm-graph" }, h("span", {}, label), h("div", { class: "tm-graph__box" }, cv, now));
  const g = cv.getContext("2d");
  const pts = [];
  let shift = 0;
  return {
    el,
    push(v, text) {
      pts.push(v); if (pts.length > W) pts.shift();
      shift = (shift + 1) % 6;
      const top = typeof max === "function" ? max(pts) : max;
      g.fillStyle = "#000"; g.fillRect(0, 0, W, H);
      g.fillStyle = "#0b3d1c";
      for (let x = 6 - shift; x < W; x += 6) g.fillRect(x, 0, 1, H);
      for (let y = 6; y < H; y += 6) g.fillRect(0, y, W, 1);
      g.fillStyle = "#45ff7d";
      let prev = null;
      pts.forEach((p, i) => {
        const x = W - pts.length + i, y = H - 1 - Math.round((Math.min(p, top) / top) * (H - 2));
        if (prev !== null) for (let yy = Math.min(prev, y); yy <= Math.max(prev, y); yy++) g.fillRect(x, yy, 1, 1);
        else g.fillRect(x, y, 1, 1);
        prev = y;
      });
      now.innerHTML = `${esc(text ?? String(v))}<small>${esc(unit)}</small>`;
    },
  };
}

function openTaskManager() {
  openWindow("taskmgr", { title: t("app.taskmgr"), img: icon("taskmgr"), w: 480, h: 560, center: true, flat: true, autoHeight: true, build: buildTaskManager });
}

function buildTaskManager(win) {
  const MODES = ["tabs", "sys"];
  let mode = "tabs";
  const tabBtns = MODES.map((m) => h("button", { class: "tab", role: "tab", onclick: () => { mode = m; show(); } }, t(m === "tabs" ? "tm.tabsTab" : "tm.sysTab")));
  const dl = (rows) => h("dl", { class: "tm-grid" }, rows.map(([k, v]) => h("div", {}, h("dt", {}, k), v)));
  const dd = () => h("dd", {}, "—");

  // --- tabs ---
  const F = Object.fromEntries(["windows", "tabs", "pinned", "audible", "muted", "discarded", "loading", "groups"].map((k) => [k, dd()]));
  const tabsGraph = graph(t("tm.history"), t("tm.tabs").toLowerCase(), (pts) => Math.max(10, Math.ceil(Math.max(...pts) * 1.25)));
  const msg = h("p", { class: "tm-note" });
  const discardBtn = h("button", { class: "btn", onclick: async () => { discardBtn.disabled = true; msg.textContent = t("tm.discarded.done", { n: await discardBackground() }); discardBtn.disabled = false; tick(); } }, t("tm.discard"));
  const muteBtn = h("button", { class: "btn", onclick: async () => { await muteAll(muteBtn.dataset.mute === "1"); tick(); } }, t("tm.mute"));
  const tabsPanel = h("div", { class: "tm-panel" },
    tabsGraph.el,
    dl([[t("tm.windows"), F.windows], [t("tm.tabs"), F.tabs], [t("tm.pinned"), F.pinned], [t("tm.groups"), F.groups],
      [t("tm.audible"), F.audible], [t("tm.muted"), F.muted], [t("tm.discarded"), F.discarded], [t("tm.loading"), F.loading]]),
    HAS_TABS ? h("div", { class: "tm-actions" }, discardBtn, muteBtn) : h("p", { class: "tm-note" }, t("tm.dev")),
    msg);

  // --- system ---
  const lagGraph = graph(t("tm.lag"), "ms", (pts) => Math.max(50, Math.ceil(Math.max(...pts) / 50) * 50));
  const S = Object.fromEntries(["cpu", "ram", "os", "browser", "screen", "net", "battery"].map((k) => [k, dd()]));
  const syncVal = h("span", {}, "—"), syncBar = h("i", { style: "width:0" }), localVal = h("span", {}, "—");
  const sysPanel = h("div", { class: "tm-panel" },
    lagGraph.el,
    dl([[t("tm.cpu"), S.cpu], [t("tm.ram"), S.ram], [t("tm.os"), S.os], [t("tm.browser"), S.browser],
      [t("tm.screen"), S.screen], [t("tm.net"), S.net], [t("tm.battery"), S.battery]]),
    h("div", { class: "tm-graph" }, h("span", {}, t("tm.sync")), h("div", { class: "tm-bar" }, syncBar), syncVal),
    h("div", { class: "tm-graph" }, h("span", {}, t("tm.local")), localVal),
    h("p", { class: "tm-note" }, t("tm.note")));

  S.cpu.textContent = navigator.hardwareConcurrency ? t("tm.cpuVal", { n: navigator.hardwareConcurrency }) : "—";
  S.ram.textContent = navigator.deviceMemory ? `${navigator.deviceMemory >= 8 ? "8+" : "≈ " + navigator.deviceMemory} GB` : "—";
  const brand = navigator.userAgentData?.brands?.find((b) => /Chrom|Edge|Opera|Brave/.test(b.brand) && !/Chromium/.test(b.brand)) || navigator.userAgentData?.brands?.find((b) => /Chromium/.test(b.brand));
  S.browser.textContent = brand ? `${brand.brand} ${brand.version}` : "Chrome";
  if (IS_EXT) chrome.runtime.getPlatformInfo().then((p) => { S.os.textContent = `${{ mac: "macOS", win: "Windows", linux: "Linux", cros: "ChromeOS", android: "Android" }[p.os] || p.os} · ${p.arch}`; });
  else S.os.textContent = navigator.userAgentData?.platform || navigator.platform || "—";

  const body = h("div", { class: "tm" }, h("div", { class: "tabs", role: "tablist" }, tabBtns), h("div", { class: "tabs__body bevel-out" }, tabsPanel, sysPanel));
  const status = h("div", { class: "statusbar" }, h("span", { class: "bevel-in" }, "—"), h("span", { class: "bevel-in" }, "—"));
  function show() {
    tabBtns.forEach((b, i) => b.setAttribute("aria-selected", String(MODES[i] === mode)));
    tabsPanel.hidden = mode !== "tabs"; sysPanel.hidden = mode !== "sys";
  }

  async function tick() {
    const st = await tabStats();
    if (st) {
      for (const k of Object.keys(F)) F[k].textContent = String(st[k]);
      tabsGraph.push(st.tabs);
      const anyLoud = st.list.some((x) => x.audible && !x.mutedInfo?.muted);
      muteBtn.dataset.mute = anyLoud || !st.muted ? "1" : "0";
      muteBtn.textContent = t(muteBtn.dataset.mute === "1" ? "tm.mute" : "tm.unmute");
      status.firstChild.textContent = `${t("tm.tabs")}: ${st.tabs}`;
    }
    S.screen.textContent = `${screen.width}×${screen.height}${devicePixelRatio > 1 ? ` @${+devicePixelRatio.toFixed(2)}x` : ""}`;
    const c = navigator.connection;
    S.net.textContent = [navigator.onLine ? t("tm.online") : t("tm.offline"), c?.effectiveType, c?.downlink ? `~${c.downlink} Mbit/s` : null, c?.rtt ? `${c.rtt} ms` : null].filter(Boolean).join(" · ");
    S.battery.textContent = hasBattery(battery) ? `${Math.round(battery.level * 100)}%${battery.charging ? " · " + t("tm.charging") : ""}` : t("tm.noBattery");
    const used = IS_EXT ? await chrome.storage.sync.getBytesInUse(null) : 0;
    syncBar.style.width = `calc(${Math.min(100, (used / db.SYNC_QUOTA) * 100).toFixed(1)}% - 4px)`;
    syncVal.textContent = t("tm.syncVal", { used: kb(used), n: state.shortcuts.length });
    localVal.textContent = t("tm.localVal", { used: kb(localBytes()) });
    status.lastChild.textContent = `${t("tm.sync")}: ${Math.round((used / db.SYNC_QUOTA) * 100)}%`;
  }

  // responsiveness: how late the page timer fires (grows when the browser is busy)
  let expected = performance.now() + 250, worst = 0;
  const lagTimer = setInterval(() => { const n = performance.now(); worst = Math.max(worst, n - expected); expected = n + 250; }, 250);
  const tickTimer = setInterval(() => { lagGraph.push(Math.max(0, Math.round(worst))); worst = 0; tick(); }, 1000);
  show(); tick(); lagGraph.push(0);
  return { body, status, onClose: () => { clearInterval(lagTimer); clearInterval(tickTimer); } };
}

function setupTray() {
  const tabsBtn = $("#tray-tabs"), batBtn = $("#tray-battery");
  tabsBtn.querySelector("img").src = icon("tabs");
  tabsBtn.addEventListener("click", openTaskManager);
  batBtn.addEventListener("click", () => { openTaskManager(); });
  if (HAS_TABS) {
    let tm = 0;
    const count = () => { clearTimeout(tm); tm = setTimeout(async () => { const n = (await chrome.tabs.query({})).length; tabsBtn.lastChild.textContent = n; tabsBtn.title = t("tray.tabs", { n }); tabsBtn.hidden = false; }, 100); };
    for (const ev of ["onCreated", "onRemoved", "onAttached", "onDetached", "onReplaced"]) chrome.tabs[ev].addListener(count);
    count();
  }
  batteryP.then((b) => {
    battery = b;
    if (!b) return;
    const upd = () => {
      batBtn.hidden = !hasBattery(b);
      const pct = Math.round(b.level * 100);
      batBtn.querySelector("img").src = batteryIcon(b.level, b.charging);
      batBtn.lastChild.textContent = `${pct}%`;
      batBtn.title = t("tray.battery", { n: pct });
    };
    b.addEventListener("levelchange", upd); b.addEventListener("chargingchange", upd);
    upd();
  });
}

/* ================= readme / about ================= */
const linkify = (html) => html.replace(/https?:\/\/[^\s<]+/g, (u) => `<a href="${u}" target="_blank" rel="noopener">${short(u)}</a>`);
function openReadme() {
  openWindow("readme", {
    title: t("app.readme"), img: icon("doc"), w: 640, h: 440, menu: ["menu.file", "menu.edit", "menu.search", "menu.help"].map((k) => t(k)),
    build: () => ({ body: h("div", { class: "paper", html: linkify(esc(t("readme"))) }) }),
  });
}
function openAbout() {
  openWindow("about", {
    title: t("app.about"), img: icon("spark"), w: 400, h: 260, dialog: true, autoHeight: true, flat: true,
    build: (win) => ({
      body: h("div", { class: "about" },
        h("div", { class: "app__head" }, h("img", { class: "icon__img", src: icon("terminal"), alt: "" }),
          h("div", {}, h("h2", {}, "bookmarkOS"), h("div", { class: "app__kind" }, t("about.version", { v: VERSION })))),
        h("p", {}, t("about.line1")),
        h("p", { class: "about__dim" }, t("about.line2")),
        h("p", {}, t("about.made"), " ", h("a", { href: "https://github.com/karpulix", target: "_blank", rel: "noopener" }, "github.com/karpulix")),
        h("div", { class: "msg__btns" }, h("button", { class: "btn btn--primary", onclick: () => closeWin(win.id) }, t("sc.ok")))),
    }),
  });
}

/* ================= terminal ================= */
function openTerminal() {
  openWindow("terminal", {
    title: "guest@bookmarkOS: ~", img: icon("terminal"), w: 640, h: 400, center: true, build: buildTerminal,
    menu: [
      { label: t("menu.file"), items: () => [
        { label: t("term.props"), onClick: terminalProps },
        "-",
        { label: t("win.close"), onClick: () => closeWin("terminal") },
      ] },
      { label: t("menu.help"), onClick: () => termApi?.run("help") },
    ],
  });
}

let termApi = null; // the open terminal: { setMode(), run() } — so properties apply immediately
function terminalProps() {
  openWindow("term-props", {
    title: t("term.propsTitle"), img: icon("terminal"), w: 400, h: 260, dialog: true, flat: true, autoHeight: true,
    build: (win) => {
      const s = state.settings;
      const cb = (checked, label, hint) => {
        const input = h("input", { type: "checkbox", checked });
        return { input, el: h("label", { class: "tp-row" }, input, h("span", {}, h("b", {}, label), h("small", {}, hint))) };
      };
      const start = cb(!!s.termStart, t("term.optStart"), t("term.optStartHint"));
      const searchMode = cb(!!s.termSearch, t("term.optSearch"), t("term.optSearchHint"));
      const save = () => {
        s.termStart = start.input.checked; s.termSearch = searchMode.input.checked;
        saveSettings(); termApi?.setMode(); closeWin(win.id);
      };
      return {
        body: h("div", { class: "tp" }, start.el, searchMode.el,
          h("div", { class: "msg__btns" },
            h("button", { class: "btn btn--primary", onclick: save }, t("sc.ok")),
            h("button", { class: "btn", onclick: () => closeWin(win.id) }, t("sc.cancel")))),
      };
    },
  });
}
function buildTerminal(win) {
  const out = h("div", { class: "term__out", role: "log", "aria-live": "polite" });
  const SHELL_PROMPT = '<span class="c-ok">guest@bookmarkOS</span><b>:</b><span class="c-dir">~</span><b>$</b> ';
  const SEARCH_PROMPT = '<span class="c-hi">search</span><b>&gt;</b> ';
  const searching = () => !!state.settings.termSearch;
  let promptHTML = searching() ? SEARCH_PROMPT : SHELL_PROMPT;
  const input = h("input", { class: "term__input", type: "text", autocomplete: "off", autocapitalize: "off", spellcheck: "false", "aria-label": t("term.input") });
  const promptEl = h("span", { class: "term__prompt", html: promptHTML });
  const body = h("div", { class: "term" }, out, h("div", { class: "term__row" }, promptEl, input));
  let history = [];
  try { history = JSON.parse(localStorage.getItem("kos.term.history")) || []; } catch { /* ignore */ }
  let hIdx = history.length;

  const print = (html = "", cls) => { out.append(h("div", { class: `term__line${cls ? " " + cls : ""}`, html })); body.scrollTop = body.scrollHeight; };
  const rich = (s) => esc(s).replace(/\[(hi|ok|dim|err|dir)\]/g, '<span class="c-$1">').replace(/\[\/\]/g, "</span>");
  const focus = () => input.focus({ preventScroll: true });
  body.addEventListener("click", () => { if (!getSelection().toString()) focus(); });
  out.addEventListener("click", (e) => {
    const a = e.target.closest("a[data-url]");
    if (a) { e.preventDefault(); navigate(a.dataset.url, modeOf(e)); }
  });

  const find = (q) => {
    const s = q.toLowerCase();
    return state.shortcuts.find((x) => x.title.toLowerCase() === s) || state.shortcuts.find((x) => hostName(x.url).toLowerCase() === s)
      || state.shortcuts.find((x) => x.title.toLowerCase().startsWith(s) || hostName(x.url).toLowerCase().startsWith(s));
  };
  const link = (sc) => `<a href="${esc(sc.url)}" data-url="${esc(sc.url)}">${esc(short(sc.url))}</a>`;
  const usage = (x) => print(t("err.usage", { x: esc(x) }), "c-err");
  const search = (q) => {
    if (!q) return usage("search <query>");
    if (!IS_EXT || !chrome.search) return print(t("err.noSearch"), "c-err");
    print(`<span class="c-dim">${esc(t("term.searching", { x: q }))}</span>`);
    chrome.search.query({ text: q, disposition: "CURRENT_TAB" });
  };

  const COMMANDS = {
    help: { d: t("cmd.help"), run() {
      print(t("help.title"));
      for (const [n, c] of Object.entries(COMMANDS)) if (!c.hidden) print(`  <span class="c-hi">${n.padEnd(10)}</span>${esc(c.d)}`);
      print(`<span class="c-dim">${t("help.footer")}</span>`);
    } },
    ls: { d: t("cmd.ls"), run(args) {
      if (!state.shortcuts.length) return print(`<span class="c-dim">${t("term.empty")}</span>`);
      const long = args.some((x) => /^-\w*l/.test(x));
      if (!long) return print(state.shortcuts.map((s) => `<a href="${esc(s.url)}" data-url="${esc(s.url)}" class="c-dir">${esc(s.title)}</a>`).join("   "));
      const pad = Math.min(24, Math.max(...state.shortcuts.map((s) => s.title.length)) + 2);
      for (const s of state.shortcuts) print(`<span class="ls-name c-dir" style="--pad:${pad}ch">${esc(s.title)}</span><span>${link(s)}</span>`, "ls-row");
    } },
    open: { d: t("cmd.open"), run(args) {
      const q = args.join(" ");
      if (!q) return usage("open <name|url>");
      const sc = find(q);
      const u = sc ? sc.url : normalizeUrl(q);
      if (!u) return print(t("err.notFoundSc", { x: esc(q) }), "c-err");
      print(`<span class="c-dim">${esc(t("term.launching", { x: sc ? sc.title : short(u) }))}</span>`);
      setTimeout(() => navigate(u), 150);
    } },
    add: { d: t("cmd.add"), async run(args) {
      const u = normalizeUrl(args[0]);
      if (!u) return usage("add <url> [name]");
      const fav = await faviconIcon(u, { colors: 8, outline: true });
      const title = (args.slice(1).join(" ") || hostName(u)).slice(0, 60);
      await upsertShortcut({ id: db.newId(), title, url: u, icon: fav.icon || { p: "globe" }, src: fav.icon ? { m: "site", c: 8, o: true } : { m: "preset" }, created: Date.now() });
      print(`<span class="c-ok">${esc(t("term.added", { x: title }))}</span>`);
    } },
    rm: { d: t("cmd.rm"), run(args) {
      const q = args.join(" ");
      if (!q) return usage("rm <name>");
      const sc = find(q);
      if (!sc) return print(t("err.notFoundSc", { x: esc(q) }), "c-err");
      deleteShortcut(sc);
    } },
    search: { d: t("cmd.search"), run(args) {
      const a = (args[0] || "").toLowerCase();
      if (args.length === 1 && (a === "on" || a === "off")) { state.settings.termSearch = a === "on"; saveSettings(); return setMode(); }
      search(args.join(" "));
    } },
    new: { d: t("cmd.new"), run() { shortcutDialog(); } },
    top: { d: t("cmd.top"), run() { openTaskManager(); } },
    tabs: { d: t("cmd.tabs"), async run() {
      const st = await tabStats();
      if (!st) return print(t("tm.dev"), "c-err");
      print(`${t("tm.windows")}: <span class="c-hi">${st.windows}</span>  ${t("tm.tabs")}: <span class="c-hi">${st.tabs}</span>  ${t("tm.audible")}: ${st.audible}  ${t("tm.discarded")}: ${st.discarded}`);
    } },
    discard: { d: t("cmd.discard"), async run() {
      if (!IS_EXT) return print(t("tm.dev"), "c-err");
      print(`<span class="c-ok">${esc(t("tm.discarded.done", { n: await discardBackground() }))}</span>`);
    } },
    theme: { d: t("cmd.theme"), run(args) {
      const m = (args[0] || "").toLowerCase();
      if (m !== "dark" && m !== "light") return usage("theme dark | theme light");
      state.settings.theme = m; applyTheme(); saveSettings();
    } },
    whoami: { d: t("cmd.whoami"), run() { print(esc(t("whoami", { n: state.shortcuts.length }))); } },
    neofetch: { d: t("cmd.neofetch"), run() {
      const up = Math.floor((Date.now() - bootedAt) / 1000);
      const art = ["      .--.      ", "   .-(    ).    ", "  (___.__)__)   ", "                ", "    bookmarkOS    "];
      const info = [
        '<span class="c-ok">guest@bookmarkOS</span>',
        `<span class="c-hi">OS:</span> bookmarkOS ${esc(VERSION)}`,
        `<span class="c-hi">Host:</span> ${esc(navigator.userAgentData?.brands?.find((b) => /Chrom/.test(b.brand))?.brand || "Chrome")}`,
        `<span class="c-hi">Uptime:</span> ${t("term.uptime", { m: Math.floor(up / 60), s: up % 60 })}`,
        `<span class="c-hi">Shortcuts:</span> ${state.shortcuts.length}`,
        '<span class="c-hi">Shell:</span> bsh (bookmark shell)',
        `<span class="c-hi">Resolution:</span> ${innerWidth}x${innerHeight}`,
      ];
      for (let i = 0; i < Math.max(art.length, info.length); i++) print(`<span class="art">${esc(art[i] || " ".repeat(16))}</span>  ${info[i] || ""}`);
    } },
    date: { d: t("cmd.date"), run() { print(esc(new Date().toLocaleString(LOCALE, { dateStyle: "full", timeStyle: "medium" }))); } },
    echo: { d: t("cmd.echo"), run(args) { print(esc(args.join(" "))); } },
    history: { d: t("cmd.history"), run() { history.forEach((c, i) => print(`${String(i + 1).padStart(4)}  ${esc(c)}`)); } },
    clear: { d: t("cmd.clear"), run() { out.replaceChildren(); } },
    exit: { d: t("cmd.exit"), run() { setTimeout(() => closeWin(win.id), 150); } },
    sudo: { hidden: true, run() { print(t("sudo"), "c-err"); } },
    ll: { hidden: true, run() { COMMANDS.ls.run(["-l"]); } },
    rmdir: { hidden: true, run(a) { COMMANDS.rm.run(a); } },
  };

  const exec = (line) => {
    print(`${promptHTML}${esc(line)}`);
    const trimmed = line.trim();
    if (!trimmed) return;
    if (history[history.length - 1] !== trimmed) {
      history.push(trimmed); if (history.length > 100) history.shift();
      try { localStorage.setItem("kos.term.history", JSON.stringify(history)); } catch { /* ignore */ }
    }
    hIdx = history.length;
    if (trimmed.startsWith("?")) return search(trimmed.slice(1).trim());
    // search mode: everything is a query, commands go after a colon (:help, :ls, :search off)
    if (searching() && !trimmed.startsWith(":")) return search(trimmed);
    const [cmd, ...args] = trimmed.replace(/^:/, "").split(/\s+/);
    const c = Object.hasOwn(COMMANDS, cmd.toLowerCase()) ? COMMANDS[cmd.toLowerCase()] : null;
    if (c) c.run(args);
    else print(t("err.notFound", { x: esc(cmd) }), "c-err");
  };
  const complete = () => {
    if (searching() && !input.value.startsWith(":")) return;
    const colon = input.value.startsWith(":") ? ":" : "";
    const parts = input.value.slice(colon.length).split(/\s+/), last = parts[parts.length - 1];
    const pool = parts.length === 1 ? Object.keys(COMMANDS).filter((k) => !COMMANDS[k].hidden) : state.shortcuts.map((s) => s.title);
    const hits = pool.filter((x) => x.toLowerCase().startsWith(last.toLowerCase()));
    if (hits.length === 1) { parts[parts.length - 1] = hits[0] + (parts.length === 1 ? " " : ""); input.value = colon + parts.join(" "); }
    else if (hits.length > 1) { print(`${promptHTML}${esc(input.value)}`); print(hits.map(esc).join("   ")); }
  };
  input.addEventListener("keydown", (e) => {
    if (e.key === "Enter") { exec(input.value); input.value = ""; }
    else if (e.key === "Tab") { e.preventDefault(); complete(); }
    else if (e.key === "ArrowUp") { e.preventDefault(); if (hIdx > 0) input.value = history[--hIdx]; }
    else if (e.key === "ArrowDown") { e.preventDefault(); hIdx = Math.min(history.length, hIdx + 1); input.value = history[hIdx] ?? ""; }
    else if (e.key === "l" && e.ctrlKey) { e.preventDefault(); out.replaceChildren(); }
    else if (e.key === "c" && e.ctrlKey && !getSelection().toString()) { print(`${promptHTML}${esc(input.value)}^C`); input.value = ""; }
  });
  function setMode() {
    const next = searching() ? SEARCH_PROMPT : SHELL_PROMPT;
    if (next === promptHTML) return;
    promptHTML = next;
    promptEl.innerHTML = next;
    print(rich(t(searching() ? "term.searchOn" : "term.searchOff")));
    input.placeholder = searching() ? t("term.searchPh") : "";
  }
  print(rich(t("motd")));
  if (searching()) { print(rich(t("term.searchOn"))); input.placeholder = t("term.searchPh"); }
  termApi = { setMode, run: (cmd) => { exec((searching() ? ":" : "") + cmd); focus(); } };
  return { body, onFocus: focus, onClose: () => { termApi = null; } };
}

/* ================= start menu, tray, shutdown ================= */
function applyTheme() {
  const mode = state.settings.theme === "light" ? "light" : "dark";
  document.documentElement.dataset.theme = mode;
  const b = $("#theme-toggle");
  b.querySelector("img").src = icon(mode === "dark" ? "moon" : "sun");
  b.title = t(mode === "dark" ? "tray.themeDark" : "tray.themeLight");
  b.setAttribute("aria-pressed", String(mode === "dark"));
}
const FONTS = ["pixel", "classic", "system", "mono"];
function applyFont() {
  const f = FONTS.includes(state.settings.font) ? state.settings.font : "pixel";
  if (f === "pixel") delete document.documentElement.dataset.font;
  else document.documentElement.dataset.font = f;
}
function applyCrt() {
  document.documentElement.classList.toggle("crt-on", !!state.settings.crt);
  $("#crt-toggle").setAttribute("aria-pressed", String(!!state.settings.crt));
}

function setupChrome() {
  const btn = $("#start-btn"), menu = $("#start-menu"), list = $("#start-items");
  btn.textContent = t("start");
  const toggle = (show = menu.hidden) => { menu.hidden = !show; btn.setAttribute("aria-expanded", String(show)); };
  const item = (label, img, onclick) => h("li", {}, h("button", { role: "menuitem", onclick: (e) => { toggle(false); onclick(e); } }, h("img", { src: icon(img), alt: "" }), label));
  const sep = () => h("li", {}, h("hr"));
  list.append(
    item(t("ctx.new"), "link", () => shortcutDialog()),
    item(t("app.terminal"), "terminal", openTerminal),
    item("readme.txt", "doc", openReadme),
    sep(),
    item(t("start.bookmarks"), "star", (e) => navigate("chrome://bookmarks/", modeOf(e))),
    item(t("start.history"), "news", (e) => navigate("chrome://history/", modeOf(e))),
    item(t("start.downloads"), "folder", (e) => navigate("chrome://downloads/", modeOf(e))),
    item(t("start.extensions"), "puzzle", (e) => navigate("chrome://extensions/", modeOf(e))),
    sep(),
    item(t("app.taskmgr"), "taskmgr", openTaskManager),
    item(t("app.about"), "spark", openAbout),
    item(t("start.shutdown"), "power", shutdown),
  );
  btn.addEventListener("click", () => toggle());
  document.addEventListener("pointerdown", (e) => { if (!menu.hidden && !menu.contains(e.target) && !btn.contains(e.target)) toggle(false); });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !menu.hidden) { toggle(false); btn.focus(); } });

  const clock = $("#clock");
  const tick = () => { const d = new Date(); clock.textContent = d.toLocaleTimeString(LOCALE, { hour: "2-digit", minute: "2-digit" }); clock.dateTime = d.toISOString(); clock.title = d.toLocaleDateString(LOCALE, { dateStyle: "full" }); };
  tick(); setInterval(tick, 10000);

  const themeBtn = $("#theme-toggle");
  themeBtn.setAttribute("aria-label", t("tray.theme"));
  themeBtn.addEventListener("click", () => { state.settings.theme = state.settings.theme === "dark" ? "light" : "dark"; applyTheme(); saveSettings(); });
  const crtBtn = $("#crt-toggle");
  crtBtn.title = t("tray.crt");
  crtBtn.addEventListener("click", () => { state.settings.crt = !state.settings.crt; applyCrt(); saveSettings(); });
}

function shutdown() {
  const scr = $("#shutdown");
  const [wait, safe, hint] = [".shutdown__wait", ".shutdown__safe", ".shutdown__hint"].map((s) => $(s, scr));
  [...open.keys()].forEach(closeWin);
  wait.hidden = false; safe.hidden = true; hint.hidden = true;
  wait.textContent = t("shutdown.wait");
  safe.textContent = t("shutdown.safe");
  hint.firstChild.textContent = t("shutdown.key");
  scr.hidden = false;
  const timer = setTimeout(() => { wait.hidden = true; safe.hidden = false; hint.hidden = false; }, 1600);
  const wake = () => { clearTimeout(timer); scr.hidden = true; removeEventListener("keydown", wake); scr.removeEventListener("click", wake); };
  setTimeout(() => { addEventListener("keydown", wake); scr.addEventListener("click", wake); }, 1700);
}

/* ================= sheep ================= */
const SHEEP_WORDS = [
  "Thinking", "Pondering", "Ruminating", "Grazing", "Working", "Resting", "Figuring it out", "Mulling it over",
  "Noodling", "Chewing on it", "Wool-gathering", "Contemplating", "Percolating", "Herding thoughts", "Munching tokens",
  "Baa-learning", "Reticulating splines", "Counting humans", "Shearing complexity", "Fluffing", "Bookmarking grass",
];
const SPIN = ["·", "✢", "✳", "✶", "✻", "✽", "✻", "✶", "✳", "✢"];
let flock = null;

function applySheep() {
  const n = db.sheepCount(state.settings.sheep);
  if (flock && flock.count === n) return;
  flock?.stop(); flock = null;
  if (n) flock = startSheep(n);
}

function startSheep(count) {
  const layer = h("div", { class: "pasture", "aria-hidden": "true" });
  desk.insertBefore(layer, winLayer);
  const talk = h("div", { class: "bubbles", "aria-hidden": "true" });
  desk.append(talk);
  const SIZE = 64;
  const rand = (a, b) => a + Math.random() * (b - a);
  const pick = (arr, not) => { let w; do { w = arr[Math.floor(Math.random() * arr.length)]; } while (arr.length > 1 && w === not); return w; };
  const zone = () => { const r = desk.getBoundingClientRect(); return { x0: r.width * 0.55, x1: r.width - SIZE - 12, y0: r.height * 0.66, y1: r.height - SIZE - 8 }; };
  const timers = new Set();
  const cleanups = [];

  const sheep = Array.from({ length: count }, (_, i) => {
    const zn = zone();
    const img = h("img", { class: "sheep__img", src: icon("sheep_graze"), alt: "", draggable: "false" });
    const text = h("span", { class: "bubble__text" });
    const bubble = h("div", { class: "bubble bevel-out", hidden: true }, text);
    const el = h("div", { class: "sheep" }, img);
    layer.append(el); talk.append(bubble);
    const sh = {
      el, img, bubble, text, x: rand(zn.x0, zn.x1), y: zn.y0 + (zn.y1 - zn.y0) * ((i + 0.5) / count) + rand(-10, 10),
      tx: 0, ty: 0, face: Math.random() < 0.5 ? 1 : -1, state: "graze", until: performance.now() + rand(500, 4000), chew: 0,
      hover: false, word: null, wordTimer: 0, spinTimer: 0, spin: 0,
    };
    const render = () => { sh.text.textContent = `${SPIN[sh.spin]} ${sh.word}…`; };
    const show = () => {
      sh.hover = true; sh.word = pick(SHEEP_WORDS, sh.word); sh.spin = 0; render();
      bubble.hidden = false; place(sh);
      clearInterval(sh.spinTimer); clearInterval(sh.wordTimer);
      sh.spinTimer = setInterval(() => { sh.spin = (sh.spin + 1) % SPIN.length; render(); }, 120);
      sh.wordTimer = setInterval(() => { sh.word = pick(SHEEP_WORDS, sh.word); render(); }, 2600);
      sh.state = "idle"; sh.img.src = icon("sheep_up");
    };
    const hide = () => { sh.hover = false; bubble.hidden = true; clearInterval(sh.spinTimer); clearInterval(sh.wordTimer); sh.until = performance.now() + rand(600, 1500); };
    sh.hide = hide;
    el.addEventListener("pointerenter", (e) => { if (e.pointerType === "mouse") show(); });
    el.addEventListener("pointerleave", (e) => { if (e.pointerType === "mouse") hide(); });
    el.addEventListener("click", () => (sh.hover && mqCoarse.matches ? hide() : show()));
    const away = (e) => { if (sh.hover && !el.contains(e.target)) hide(); };
    document.addEventListener("pointerdown", away);
    cleanups.push(() => document.removeEventListener("pointerdown", away));
    return sh;
  });

  function place(sh) {
    sh.el.style.transform = `translate(${Math.round(sh.x)}px, ${Math.round(sh.y)}px)`;
    sh.el.style.zIndex = String(Math.round(sh.y));
    sh.img.classList.toggle("is-left", sh.face < 0);
    if (!sh.bubble.hidden) {
      const right = sh.x > desk.clientWidth - 150;
      sh.bubble.classList.toggle("is-right", right);
      sh.bubble.style.transform = right
        ? `translate(${Math.round(sh.x + SIZE)}px, ${Math.round(sh.y - 10)}px) translate(-100%, -100%)`
        : `translate(${Math.round(sh.x + SIZE / 2)}px, ${Math.round(sh.y - 10)}px) translate(-50%, -100%)`;
    }
  }
  function decide(sh, now) {
    const r = Math.random();
    if (reduced || r < 0.5) { sh.state = "graze"; sh.until = now + rand(2500, 7000); sh.img.src = icon("sheep_graze"); }
    else if (r < 0.75) { sh.state = "idle"; sh.until = now + rand(1000, 2500); sh.img.src = icon("sheep_up"); }
    else {
      const zn = zone();
      sh.tx = Math.min(zn.x1, Math.max(zn.x0, sh.x + rand(-140, 140)));
      sh.ty = Math.min(zn.y1, Math.max(zn.y0, sh.y + rand(-50, 50)));
      sh.face = sh.tx >= sh.x ? 1 : -1;
      sh.state = "walk"; sh.until = Infinity; sh.img.src = icon("sheep_up");
    }
    sh.img.classList.toggle("is-walking", sh.state === "walk");
  }

  let last = performance.now(), raf = 0;
  function tick(now) {
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    const zn = zone();
    for (const sh of sheep) {
      sh.x = Math.min(zn.x1, Math.max(zn.x0, sh.x));
      sh.y = Math.min(zn.y1, Math.max(zn.y0, sh.y));
      if (!sh.hover) {
        if (sh.state === "walk") {
          const dx = sh.tx - sh.x, dy = sh.ty - sh.y, d = Math.hypot(dx, dy), step = 22 * dt;
          if (d <= step) { sh.x = sh.tx; sh.y = sh.ty; decide(sh, now); }
          else { sh.x += (dx / d) * step; sh.y += (dy / d) * step; }
        } else if (now > sh.until) decide(sh, now);
        else if (sh.state === "graze" && now > sh.chew) {
          sh.chew = now + rand(900, 2200);
          sh.img.src = icon("sheep_up");
          const tm = setTimeout(() => { timers.delete(tm); if (sh.state === "graze" && !sh.hover) sh.img.src = icon("sheep_graze"); }, 350);
          timers.add(tm);
        }
      }
      place(sh);
    }
    raf = requestAnimationFrame(tick);
  }
  sheep.forEach(place);
  raf = requestAnimationFrame(tick);
  return {
    count,
    stop() {
      cancelAnimationFrame(raf);
      sheep.forEach((sh) => sh.hide());
      timers.forEach(clearTimeout);
      cleanups.forEach((f) => f());
      layer.remove(); talk.remove();
    },
  };
}

/* ================= boot ================= */
async function seedDefaults() {
  // first run: a few sample shortcuts — icons from Chrome's cache if the site is known, else emoji
  const demo = [
    ["GitHub", "https://github.com/", "🐙"],
    ["YouTube", "https://www.youtube.com/", "📺"],
    ["Wikipedia", "https://www.wikipedia.org/", "📚"],
  ];
  const o = { colors: 8, outline: true };
  const now = Date.now();
  const shortcuts = [];
  for (const [i, [title, url, fallback]] of demo.entries()) {
    let ic = typeof fallback === "string" ? null : fallback, src = { m: "preset" };
    if (!ic) {
      const fav = await faviconIcon(url, o);
      if (fav.icon) { ic = fav.icon; src = { m: "site", c: 8, o: true }; }
      else { ic = emojiIcon(fallback, o) || { p: "globe" }; src = { m: "emoji", e: fallback, c: 8, o: true }; }
    }
    shortcuts.push({ id: db.newId() + i, title, url, icon: ic, src, created: now + i });
  }
  return shortcuts;
}

/* ================= reset ================= */
async function resetSettings() {
  if (!(await confirmBox(t("reset.title"), t("reset.textS")))) return;
  state.settings = { ...db.DEFAULT_SETTINGS, hidden: [] };
  applyTheme(); applyFont(); applyCrt(); applySheep();
  renderDesktop();
  saveSettings();
}
async function resetAll() {
  if (!(await confirmBox(t("reset.title"), t("reset.textA")))) return;
  [...open.keys()].forEach(closeWin);
  for (const k of [WP_KEY, "kos.term.history"]) localStorage.removeItem(k);
  state.settings = { ...db.DEFAULT_SETTINGS, hidden: [] };
  const shortcuts = await seedDefaults();
  selected = null;
  await persist(() => db.replaceAll(state.settings, {}, shortcuts));
  await reload();
  applyTheme(); applyFont(); applyCrt(); applySheep(); applyWall();
  renderDesktop();
  openReadme();
}

async function reload() {
  const s = await db.loadAll();
  state.settings = s.settings; state.layout = s.layout; state.shortcuts = s.shortcuts;
  return s.fresh;
}

async function boot() {
  document.documentElement.lang = LANG;
  document.title = (IS_EXT && chrome.i18n.getMessage("newTab")) || t("newtab");
  setupChrome();
  setupTray();
  setupDesktop();
  const fresh = await reload();
  if (fresh) { state.shortcuts = await seedDefaults(); await persist(() => db.seed(state.settings, state.shortcuts, {})); }
  applyTheme(); applyFont(); applyCrt(); applySheep(); applyWall();
  renderDesktop();
  if (fresh) openReadme();
  else if (state.settings.termStart) openTerminal();

  let pending = 0;
  db.onChange(() => {
    clearTimeout(pending);
    pending = setTimeout(async () => {
      if (iconsEl.querySelector(".is-dragging")) return;
      await reload();
      applyTheme(); applyFont(); applyCrt(); applySheep();
      renderDesktop();
    }, 60);
  });
}
boot();
