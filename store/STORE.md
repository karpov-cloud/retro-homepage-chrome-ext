# Chrome Web Store — listing texts and answers

## Listing

**Name** (from `_locales`): `bookmarkOS — retro new tab`

**Summary** (≤132, from `_locales`): Turns the new tab into a retro desktop: pixel-art shortcuts made from site icons or emoji, a terminal, and grazing sheep.

**Category:** Productivity (or Lifestyle / Fun). **Language:** English.

**Description:**

> Your new tab, but it's 1998.
>
> bookmarkOS replaces Chrome's new tab page with a cozy retro desktop. Put your favourite sites on it as
> pixel-art shortcuts, drag them around, and open them with a double-click.
>
> • Shortcut icons are made automatically from the site's own icon — shrunk to 16×16 pixels, limited palette,
>   dark outline — or pick one from a hand-drawn pixel set, any emoji, or your own image.
> • Right-click the desktop to create a shortcut, or just drag a link from a page or the bookmarks bar.
> • Your own wallpaper, restyled into pixel art (dithered, flat or a calm duotone) and dimmed so icons stay readable.
> • Windows, a Start menu with quick links to bookmarks, history and downloads, a clock, dark and light themes,
>   an optional CRT effect and four fonts — from chunky pixels to plain and easy to read.
> • A tiny terminal: ls, open, add, rm, top — and "? your request" to search with your default search engine.
>   Turn on search mode and anything you type is a search.
> • A task manager: how many tabs and windows are open, put background tabs to sleep, mute everything,
>   tab count and battery in the tray. No extra permissions — just counts, never titles or addresses.
> • Back up your desktop to a JSON file and restore it later; reset to defaults in one click.
> • Zero to five sheep graze in the corner. Hover over them to see what they're thinking about.
> • Shortcuts sync across your computers with Chrome Sync. Nothing is collected, nothing is sent anywhere:
>   no accounts, no servers, no analytics.

## Privacy tab

**Single purpose:** Replaces the new tab page with a retro-style desktop of user-created website shortcuts.

**Permission justification:**

- `storage` — saves the user's shortcuts, their positions and settings with chrome.storage.sync.
- `favicon` — reads a website's icon from Chrome's local favicon cache to turn it into the shortcut's pixel-art icon. No network requests.
- `search` — the terminal's "search" command runs a query with the user's default search engine via chrome.search.
- New tab override — the extension's whole purpose is the new tab page.

**Remote code:** No, I am not using remote code (all JS is in the package; no eval, no external scripts or fonts).

**Data usage:** tick no data categories — the extension collects and transmits nothing.
Tick all three certifications (not selling data; not using it for unrelated purposes; not for creditworthiness).

**Privacy policy URL:** https://karpov.cloud/bookmarkos/privacy/ (a copy of PRIVACY.md)

## Images

Ready files (upload as is):

- Icon 128×128 — `icons/icon-128.png` (built by `tools/build.py`).
- Screenshots 1280×800 — `store/screenshots/1-desktop.png` … `5-start-menu.png`
  (desktop with a sheep, site icon → pixels, emoji, light theme + terminal, Start menu).
- Small promo tile 440×280 — `store/promo/small-tile-440x280.png`.
- Marquee 1400×560 (optional) — `store/promo/marquee-1400x560.png`.

Tiles are rendered from `store/promo/promo.html` (serve `code/` over http, open a window of the right size, take a screenshot).
Screenshots show icons of popular sites (GitHub, YouTube, etc.) pixelated by the extension.
