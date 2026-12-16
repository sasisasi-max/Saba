/* SABA language sync: every language shows only its own text */
(function () {
  try { if (typeof D === "undefined" || typeof orig === "undefined" || typeof applyLanguage !== "function") return; } catch (e) { return; }
  var doc = document, NM = {}, RM = {}, ALIAS = {}, EXTRA = {};
  function norm(s) { return String(s).replace(/[\u2018\u2019]/g, "'").replace(/[\u201C\u201D]/g, '"').replace(/\s+/g, " ").trim(); }

  /* new hero wording that reuses an existing translation */
  ALIAS[norm("Discover a carefully curated collection of fashion, beauty, and everyday luxury products — designed to compliment your every look.")] =
    "Discover a considered collection of fashion, beauty and everyday luxuries — curated to celebrate every version of you.";
  /* new wording that needs its own translation: [Amharic, Oromo, Tigrinya, Somali] */
  EXTRA[norm("in every detail.")] = ["በእያንዳንዱ ዝርዝር ውስጥ።", "Bal'ina hundaa keessatti.", "ኣብ ነፍሲ ወከፍ ዝርዝር።", "Faahfaahin kasta ku jirta."];

  function build() {
    NM = {}; RM = {};
    Object.keys(D).forEach(function (k) {
      NM[norm(k)] = k;
      var v = D[k]; if (!v) return;
      [0, 2].forEach(function (i) { if (v[i]) { var nv = norm(v[i]); if (!RM[nv]) RM[nv] = k; } });
    });
  }
  function find(k) {
    if (D[k]) return D[k];
    var n = norm(k);
    if (EXTRA[n]) return EXTRA[n];
    if (ALIAS[n] && D[ALIAS[n]]) return D[ALIAS[n]];
    return NM[n] ? D[NM[n]] : null;
  }

  window.trNode = function (n) {
    var p = n.parentElement;
    if (p && p.closest && p.closest("select")) return;
    var o = orig.has(n) ? orig.get(n) : n.nodeValue, k = o.trim();
    if (!k) return;
    var v = find(k), ek = null;
    if (!v) { ek = RM[norm(k)]; if (ek) v = D[ek]; }
    if (!v) return;
    var base = ek ? o.replace(k, ek) : o, key = ek || k;
    orig.set(n, base);
    n.nodeValue = LANG === "en" ? base : base.replace(key, v[LI[LANG]] || key);
  };

  /* helper: add ?missing=1 to the address to list texts that are still in the wrong language */
  function panel() {
    var list = [], seen = {}, w = doc.createTreeWalker(doc.body, NodeFilter.SHOW_TEXT), n;
    while ((n = w.nextNode())) {
      var p = n.parentElement;
      if (!p || /^(SCRIPT|STYLE|NOSCRIPT|TEXTAREA|OPTION|SELECT)$/.test(p.tagName) || (p.closest && p.closest("#langMiss"))) continue;
      var t = n.nodeValue.replace(/\s+/g, " ").trim();
      if (t.length < 2 || seen[t]) continue;
      var latin = /[A-Za-z]{3,}/.test(t), eth = /[\u1200-\u137F]/.test(t);
      var bad = LANG === "en" ? eth : ((LANG === "am" || LANG === "ti") ? latin : false);
      if (bad) { seen[t] = 1; list.push(t); }
    }
    var o = doc.createElement("div"); o.id = "langMiss";
    o.style.cssText = "position:fixed;left:8px;right:8px;bottom:8px;z-index:100000;background:#fff;color:#111;border:2px solid #7a3a50;border-radius:10px;padding:10px;font:13px system-ui";
    o.innerHTML = '<b>Texts in the wrong language (' + LANG + '): ' + list.length + '</b><textarea readonly style="width:100%;height:120px;margin-top:6px"></textarea><div style="margin-top:6px"><button id="lmCopy" style="padding:6px 12px">Copy</button> <button id="lmX" style="padding:6px 12px">Close</button></div>';
    doc.body.appendChild(o);
    var ta = o.querySelector("textarea"); ta.value = list.join("\n");
    o.querySelector("#lmCopy").onclick = function () { ta.select(); try { doc.execCommand("copy"); } catch (e) {} };
    o.querySelector("#lmX").onclick = function () { o.remove(); };
  }

  build();
  applyLanguage(LANG);
  if (/[?&]missing/.test(location.search)) setTimeout(panel, 3500);
})();
