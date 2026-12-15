/* always dark; photos and image backgrounds keep real colors, also on hover */
(function () {
  var D = document, R = D.documentElement, INV = "invert(1) hue-rotate(180deg)";
  try { localStorage.removeItem("sabaTheme"); } catch (e) {}
  var st = D.createElement("style"); st.id = "theme-css";
  st.textContent =
    'html.dark{filter:' + INV + ';background:#fff;color-scheme:dark}' +
    'html.dark img,html.dark video,html.dark canvas,html.dark picture,html.dark svg image,html.dark .keep-img,' +
    'html.dark img:hover,html.dark video:hover,html.dark .keep-img:hover,html.dark :hover>img,html.dark :hover>.keep-img{filter:' + INV + ' !important}' +
    'html.dark .keep-img img,html.dark .keep-img video,html.dark .keep-img canvas,html.dark .keep-img picture,html.dark .keep-img svg image,' +
    'html.dark .keep-img:hover img,html.dark .keep-img:hover video,html.dark .keep-img :hover{filter:none !important}';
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
  function scan(root) {
    if (!D.body) return;
    root = root || D.body;
    var list = [root], q = root.querySelectorAll("*");
    for (var j = 0; j < q.length; j++) list.push(q[j]);
    for (var i = 0; i < list.length; i++) {
      var el = list[i];
      if (SKIP[el.tagName] || el.closest(".keep-img") && !el.classList.contains("keep-img") || el.closest("svg")) continue;
      if (hasImg(el)) {
        el.classList.add("keep-img");
        var kids = el.querySelectorAll(".keep-img");
        for (var k = 0; k < kids.length; k++) kids[k].classList.remove("keep-img");
      }
    }
  }
  var t = null;
  function later() { clearTimeout(t); t = setTimeout(function () { scan(); }, 250); }
  D.addEventListener("DOMContentLoaded", function () { scan(); new MutationObserver(later).observe(D.documentElement, { childList: true, subtree: true }); });
  window.addEventListener("load", function () { scan(); setTimeout(scan, 800); });
  var ht = null;
  D.addEventListener("mouseover", function (e) {
    var r = e.target && e.target.closest ? e.target.closest(".product,.card,article,li") : null;
    if (!r) return;
    clearTimeout(ht); ht = setTimeout(function () { scan(r); }, 60);
  }, { passive: true });
})();
