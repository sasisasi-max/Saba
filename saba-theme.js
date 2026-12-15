/* dark mode by default, toggle remembered per device */
(function () {
  var D = document, R = D.documentElement, K = "sabaTheme";
  function get() { try { return localStorage.getItem(K); } catch (e) { return null; } }
  function put(v) { try { localStorage.setItem(K, v); } catch (e) {} }
  var st = D.createElement("style"); st.id = "theme-css";
  st.textContent = 'html.dark{filter:invert(1) hue-rotate(180deg);background:#fff;color-scheme:dark}' +
    'html.dark img,html.dark video,html.dark canvas,html.dark picture,html.dark [style*="background-image"]{filter:invert(1) hue-rotate(180deg)}';
  D.head.appendChild(st);
  var mode = get() === "light" ? "light" : "dark", btn = null;
  var meta = D.querySelector('meta[name="theme-color"]');
  if (!meta) { meta = D.createElement("meta"); meta.name = "theme-color"; D.head.appendChild(meta); }
  function apply() {
    R.classList.toggle("dark", mode === "dark");
    meta.content = mode === "dark" ? "#000000" : "#fffdfa";
    if (btn) { btn.textContent = mode === "dark" ? "\u2600" : "\u263E"; btn.setAttribute("aria-label", mode === "dark" ? "Switch to light mode" : "Switch to dark mode"); }
  }
  apply();
  D.addEventListener("DOMContentLoaded", function () {
    btn = D.createElement("button"); btn.type = "button";
    btn.style.cssText = "position:fixed;left:12px;bottom:calc(env(safe-area-inset-bottom,0px) + 12px);z-index:99989;width:38px;height:38px;border-radius:50%;border:1px solid rgba(122,58,80,.4);background:#fff;color:#7a3a50;font:18px/1 system-ui,Arial,sans-serif;cursor:pointer;padding:0;margin:0;box-shadow:0 2px 8px rgba(0,0,0,.2)";
    btn.onclick = function () { mode = mode === "dark" ? "light" : "dark"; put(mode); apply(); };
    D.body.appendChild(btn); apply();
  });
})();
