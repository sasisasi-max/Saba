/* always dark; photos and image backgrounds keep real colors */
(function () {
  var D = document, R = D.documentElement, INV = "invert(1) hue-rotate(180deg)";
  try { localStorage.removeItem("sabaTheme"); } catch (e) {}
  var st = D.createElement("style"); st.id = "theme-css";
  st.textContent =
    'html.dark{filter:' + INV + ';background:#fff;color-scheme:dark}' +
    'html.dark img,html.dark video,html.dark canvas,html.dark picture,html.dark svg image,html.dark .keep-img{filter:' + INV + '}' +
    'html.dark .keep-img img,html.dark .keep-img video,html.dark .keep-img canvas,html.dark .keep-img picture,html.dark .keep-img svg image{filter:none}';
  D.head.appendChild(st);
  R.classList.add("dark");
  var meta = D.querySelector('meta[name="theme-color"]');
  if (!meta) { meta = D.createElement("meta"); meta.name = "theme-color"; D.head.appendChild(meta); }
  meta.content = "#000000";

  var SKIP = { IMG: 1, VIDEO: 1, CANVAS: 1, PICTURE: 1, SCRIPT: 1, STYLE: 1, LINK: 1, META: 1, SOURCE: 1 };
  function url(v) { return v && v.indexOf("url(") > -1; }
  function hasImg(el) {
    try {
      if (url(getComputedStyle(el).backgroundImage)) return true;
      return url(getComputedStyle(el, "::before").backgroundImage) || url(getComputedStyle(el, "::after").backgroundImage);
    } catch (e) { return false; }
  }
  function scan() {
    if (!D.body) return;
    var all = D.body.querySelectorAll("*");
    for (var i = 0; i < all.length; i++) {
      var el = all[i];
      if (SKIP[el.tagName] || el.closest(".keep-img") || el.closest("svg")) continue;
      if (hasImg(el)) {
        el.classList.add("keep-img");
        var kids = el.querySelectorAll(".keep-img");
        for (var k = 0; k < kids.length; k++) kids[k].classList.remove("keep-img");
      }
    }
  }
  var t = null;
  function later() { clearTimeout(t); t = setTimeout(scan, 250); }
  D.addEventListener("DOMContentLoaded", function () { scan(); new MutationObserver(later).observe(D.documentElement, { childList: true, subtree: true }); });
  window.addEventListener("load", function () { scan(); setTimeout(scan, 800); });
})();
