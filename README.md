# bookmarkOS — retro new tab for Chrome

The extension replaces Chrome's new tab with a desktop in the style of [karpov.cloud](https://karpov.cloud):
pixel-art shortcuts, windows, a Start menu, a terminal, dark/light themes, a CRT effect and sheep.

## Features

- **Shortcuts.** Right-click the desktop → "New shortcut…", or drag a link from a page or the bookmarks bar onto the desktop.
- **Icons** come from four sources, and everything is turned into 16×16 pixel art:
  - the site's own icon, taken from Chrome's cache (`_favicon`), downscaled, 4–16 colour palette, dark outline;
  - a hand-drawn set (karpov.cloud icons plus globe, mail, video, star, heart, chat, music, home, code, gamepad);
  - any emoji, drawn once with the system font and stored as pixels, so it looks the same on every OS;
  - your own image.
- Icons are dragged on a grid (dropping on an occupied cell swaps them); "Arrange icons" sorts them alphabetically.
- Double-click opens (single click is a checkbox in the desktop menu), middle button / Ctrl/⌘ opens in a new tab,
  Delete removes, F2 opens properties.
- **Terminal:** `ls`, `open`, `add`, `rm`, `search your request` = `? your request` (searches with the user's search
  engine via `chrome.search`), `theme`, `top`, `neofetch`… File → Properties: open on start; search mode (prompt
  `search>`, every line is a search, commands go after a colon: `:help`, `:search off`).
- **Wallpaper:** right-click the desktop → "Wallpaper…", or drop an image onto the desktop. It is stylized into pixels
  (dither / flat / duotone in theme colours); pixel size, number of colours and dimming are adjustable. Stored on this
  computer only (localStorage of the extension page; sync can't hold an image); `js/theme.js` applies it before paint.
- **Backup:** right-click the desktop → "Backup" → save to JSON (shortcuts, layout, settings, wallpaper) or load:
  "Replace" the whole desktop or "Add" (duplicates by address are skipped). The file is validated field by field
  (broken addresses and icons are dropped); the size against the sync quota is checked before writing.
- **Reset:** right-click the desktop → "Reset" → settings only (shortcuts and wallpaper stay) or everything, as after install.
- **Task Manager** (Start menu, tab counter in the tray, `top` in the terminal): windows and tabs (how many, audible,
  pinned, discarded; no titles or addresses, those need permissions), discarding background tabs, muting;
  CPU cores, approximate memory, OS, network, battery, sync storage usage. No new permissions needed.
  The tray shows the tab count and the battery (if there is one).
- The Start menu has links to Chrome's bookmarks, history, downloads and extensions.
- Shortcuts and settings are stored in `chrome.storage.sync` and travel between computers with the Chrome account.

## Privacy

bookmarkOS collects nothing and sends nothing anywhere. No servers, analytics, trackers or ads; the extension itself
doesn't even go online: fonts and images are bundled, site icons come from Chrome's cache. Shortcuts and settings live
in `chrome.storage.sync` (they travel only through your own Chrome Sync); the wallpaper and terminal history stay on
this computer. Details in [PRIVACY.md](PRIVACY.md).

## Development

```
chrome://extensions → Developer mode → Load unpacked → this folder
```

After changes, press ↻ on the extension and open a new tab. There is no build step: plain ES modules.

The page also works without the extension (shortcuts in localStorage, no site icons or search):

```
python3 -m http.server 8091   # http://127.0.0.1:8091/newtab.html
```

| file | what |
|---|---|
| `manifest.json` | MV3, `chrome_url_overrides.newtab`, permissions `storage`, `favicon`, `search` |
| `newtab.html`, `css/` | markup and styles (taken from karpov.cloud and extended) |
| `js/app.js` | desktop, windows, menus, shortcut dialog, terminal, task manager, sheep |
| `js/icons.js` | 16×16 pixel icons and SVG rendering |
| `js/pixelate.js` | favicon / emoji / image → pixel art (k-means palette + outline), wallpaper stylizing |
| `js/store.js` | `chrome.storage.sync`: `settings`, `layout`, `sc:<id>` one key per shortcut (8 KB per key limit) |
| `js/i18n.js` | interface strings; `_locales/en` holds the store name and description |
| `fonts/` | Pixelify Sans and IBM Plex Mono (OFL), bundled so the page never goes online |
| `tools/build.py` | extension icons from the `terminal` pixel icon + zip for the store |

## Publishing to the Chrome Web Store

1. Bump `version` in `manifest.json`.
2. `python3 tools/build.py` → `dist/bookmarkos-<version>.zip`.
3. [Developer Dashboard](https://chrome.google.com/webstore/devconsole) → New item / Package → upload the zip.
4. Listing texts, permission justifications and Privacy tab answers are in [store/STORE.md](store/STORE.md);
   the privacy policy is [PRIVACY.md](PRIVACY.md), published at https://karpov.cloud/bookmarkos/privacy/.
5. Screenshots 1280×800 and promo tiles are in `store/`.
