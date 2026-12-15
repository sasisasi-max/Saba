/* always dark, no toggle button */
(function () {
  var D = document, R = D.documentElement;
  try { localStorage.removeItem("sabaTheme"); } catch (e) {}
  var st = D.createElement("style"); st.id = "theme-css";
  st.textContent = 'html.dark{filter:invert(1) hue-rotate(180deg);background:#fff;color-scheme:dark}' +
    'html.dark img,html.dark video,html.dark canvas,html.dark picture,html.dark [style*="background-image"]{filter:invert(1) hue-rotate(180deg)}';
  D.head.appendChild(st);
  R.classList.add("dark");
  var meta = D.querySelector('meta[name="theme-color"]');
  if (!meta) { meta = D.createElement("meta"); meta.name = "theme-color"; D.head.appendChild(meta); }
  meta.content = "#000000";
})();
