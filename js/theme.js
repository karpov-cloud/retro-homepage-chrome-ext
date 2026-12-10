// Runs synchronously in <head>: theme, CRT, font and wallpaper from localStorage, so the new tab doesn't flash.
(function (d) {
  var s = {}, w = null;
  try { s = JSON.parse(localStorage.getItem("kos.settings")) || {}; } catch (e) {}
  d.dataset.theme = s.theme === "light" ? "light" : "dark";
  if (s.crt) d.classList.add("crt-on");
  if (s.font && s.font !== "pixel") d.dataset.font = s.font;
  try { w = JSON.parse(localStorage.getItem("kos.wallpaper")); } catch (e) {}
  if (w && w.img) {
    d.classList.add("has-wall");
    d.style.setProperty("--wall", 'url("' + w.img + '")');
    d.style.setProperty("--wall-dim", String((w.dim == null ? 35 : w.dim) / 100));
  }
})(document.documentElement);
