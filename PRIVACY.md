# bookmarkOS — Privacy Policy

_Last updated: December 10, 2026_

bookmarkOS is a Chrome extension that replaces the new tab page with a retro desktop.

**What it stores.** Your shortcuts (name, address, pixel icon), their positions on the desktop and your
settings (theme, font, CRT effect, number of sheep, click mode, terminal options). They are saved with `chrome.storage.sync`, so if Chrome Sync
is on, Chrome copies them to your other computers through your Google account. Terminal command history and the
optional wallpaper image are kept in the local storage of the extension page on your computer only.

**Backups.** "Save to file" downloads a JSON file with your shortcuts, settings and wallpaper to your
computer; it goes nowhere else. "Load from file" reads a file you choose.

**What it does not do.** The extension has no servers and makes no network requests of its own. It does not
collect, sell or share any personal data, browsing history or analytics. Fonts and images are bundled with
the extension.

**Site icons.** To draw a shortcut's icon, the extension reads the site's favicon from Chrome's own local
favicon cache (the `favicon` permission). Nothing is downloaded from the site for this.

**Task manager.** The task manager and the tray read only counts and device status that Chrome gives any
extension page: the number of open tabs and windows (never their titles or addresses), battery level, number of
CPU cores, approximate memory and connection type. "Sleep" and "Mute" act on your tabs only when you click them.
None of this is stored or sent anywhere.

**Search.** The terminal's `search` command passes your query to Chrome's search API, which runs it with the
search engine you chose in Chrome. The extension does not see or store the results.

**Removing your data.** Delete shortcuts from the desktop, or remove the extension: Chrome then deletes its
storage.

Contact: https://github.com/karpulix
