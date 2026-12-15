/* seller location button */
window.getLoc = function (b) {
  var f = b.closest("form"), n = document.getElementById("locNote");
  if (!navigator.geolocation) { if (n) n.textContent = "Location is not supported on this device."; return; }
  b.disabled = true; if (n) n.textContent = "Getting location...";
  navigator.geolocation.getCurrentPosition(function (p) {
    f.elements.lat.value = p.coords.latitude.toFixed(6);
    f.elements.lng.value = p.coords.longitude.toFixed(6);
    if (n) n.textContent = "Location saved with this post.";
    b.disabled = false;
  }, function () {
    if (n) n.textContent = "Could not get location. Allow location access and try again.";
    b.disabled = false;
  }, { enableHighAccuracy: true, timeout: 15000 });
};

/* header profile picture */
(function () {
  var D = document;
  var PH = "data:image/svg+xml;utf8," + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" fill="#e7d6dc"/><circle cx="16" cy="12" r="6" fill="#a8808e"/><path d="M4 32c1-8 7-12 12-12s11 4 12 12z" fill="#a8808e"/></svg>');
  function paint(id, url) {
    var old = D.getElementById("hdrAvatar");
    if (!id) { if (old) old.remove(); return; }
    if (old && old.dataset.u === url) return;
    if (old) old.remove();
    var a = D.createElement("img");
    a.id = "hdrAvatar"; a.alt = ""; a.dataset.u = url; a.src = url || PH;
    a.onerror = function () { a.onerror = null; a.src = PH; };
    a.style.cssText = "width:30px;height:30px;min-width:30px;aspect-ratio:1/1;border-radius:50%;object-fit:cover;cursor:pointer;flex:none;border:1px solid #7a3a50;vertical-align:middle;margin-right:6px";
    a.onclick = function () { try { accountModal(); } catch (e) {} };
    var t = D.querySelector('header [onclick*="accountModal"]');
    if (t && t.parentNode) { t.parentNode.insertBefore(a, t); return; }
    var h = D.querySelector("header .head-actions") || D.querySelector(".head-actions");
    if (h) h.insertBefore(a, h.firstChild);
  }
  async function refresh() {
    try {
      var u = await sb.auth.getUser(), id = u.data && u.data.user ? u.data.user.id : null, url = "";
      if (id) { var r = await sb.from("profiles").select("avatar_url").eq("id", id).maybeSingle(); url = (r.data && r.data.avatar_url) || ""; }
      paint(id, url);
    } catch (e) {}
  }
  if (typeof window.loadAll === "function") {
    var old = window.loadAll;
    window.loadAll = async function () { var r = await old.apply(this, arguments); refresh(); return r; };
  }
  try { sb.auth.onAuthStateChange(function () { setTimeout(refresh, 400); }); } catch (e) {}
  setTimeout(refresh, 1500);
  setInterval(function () { if (!D.hidden) refresh(); }, 20000);
})();

/* amSabaFix: Amharic SABA closer to English SABA */
(function () {
  var D = document;
  var st = D.createElement("style");
  st.textContent = ".amSaba{display:inline-block;margin-left:-.3em!important;margin-right:.1em;letter-spacing:0!important;white-space:nowrap}";
  D.head.appendChild(st);
  function fix() {
    var root = D.querySelector(".header");
    if (!root) return;
    var w = D.createTreeWalker(root, NodeFilter.SHOW_TEXT), n, list = [];
    while ((n = w.nextNode())) {
      if (n.nodeValue.indexOf("ሳባ") > -1 && !(n.parentNode.classList && n.parentNode.classList.contains("amSaba"))) list.push(n);
    }
    list.forEach(function (t) {
      var i = t.nodeValue.indexOf("ሳባ");
      var mid = t.splitText(i);
      mid.splitText(2);
      var sp = D.createElement("span");
      sp.className = "amSaba";
      mid.parentNode.insertBefore(sp, mid);
      sp.appendChild(mid);
    });
  }
  function start() {
    fix();
    var h = D.querySelector(".header");
    if (h && window.MutationObserver) new MutationObserver(function () { fix(); }).observe(h, { childList: true, subtree: true, characterData: true });
  }
  if (D.readyState === "loading") D.addEventListener("DOMContentLoaded", start); else start();
  setTimeout(fix, 1500);
})();

/* langAll: many languages through automatic translation */
(function () {
  var D = document, NATIVE = ["am", "en", "om", "ti", "so"];
  var MORE = [["af","Afrikaans"],["sq","Shqip"],["ar","العربية"],["hy","Հայերեն"],["az","Azərbaycan"],["eu","Euskara"],["be","Беларуская"],["bn","বাংলা"],["bs","Bosanski"],["bg","Български"],["my","မြန်မာ"],["ca","Català"],["ceb","Cebuano"],["zh-CN","中文 (简体)"],["zh-TW","中文 (繁體)"],["hr","Hrvatski"],["cs","Čeština"],["da","Dansk"],["nl","Nederlands"],["et","Eesti"],["fil","Filipino"],["fi","Suomi"],["fr","Français"],["gl","Galego"],["ka","ქართული"],["de","Deutsch"],["el","Ελληνικά"],["gu","ગુજરાતી"],["ht","Kreyòl ayisyen"],["ha","Hausa"],["he","עברית"],["hi","हिन्दी"],["hu","Magyar"],["is","Íslenska"],["ig","Igbo"],["id","Bahasa Indonesia"],["ga","Gaeilge"],["it","Italiano"],["ja","日本語"],["kn","ಕನ್ನಡ"],["kk","Қазақша"],["km","ខ្មែរ"],["rw","Kinyarwanda"],["ko","한국어"],["ku","Kurdî"],["ky","Кыргызча"],["lo","ລາວ"],["lv","Latviešu"],["lt","Lietuvių"],["lg","Luganda"],["mk","Македонски"],["mg","Malagasy"],["ms","Bahasa Melayu"],["ml","മലയാളം"],["mt","Malti"],["mi","Māori"],["mr","मराठी"],["mn","Монгол"],["ne","नेपाली"],["no","Norsk"],["ny","Chichewa"],["ps","پښتو"],["fa","فارسی"],["pl","Polski"],["pt","Português"],["pa","ਪੰਜਾਬੀ"],["ro","Română"],["ru","Русский"],["sm","Samoan"],["sr","Српски"],["st","Sesotho"],["sn","Shona"],["sd","سنڌي"],["si","සිංහල"],["sk","Slovenčina"],["sl","Slovenščina"],["es","Español"],["su","Sundanese"],["sw","Kiswahili"],["sv","Svenska"],["tg","Тоҷикӣ"],["ta","தமிழ்"],["te","తెలుగు"],["th","ไทย"],["tr","Türkçe"],["uk","Українська"],["ur","اردو"],["uz","Oʻzbek"],["vi","Tiếng Việt"],["cy","Cymraeg"],["xh","isiXhosa"],["yo","Yorùbá"],["zu","isiZulu"]];
  var sel = D.getElementById("language");
  if (!sel) return;

  function getCk() { return /(?:^|;\s*)googtrans=([^;]*)/.test(D.cookie) ? RegExp.$1 : ""; }
  function setCk(v) {
    var host = location.hostname;
    D.cookie = "googtrans=" + v + "; path=/";
    if (host.indexOf(".") > -1) D.cookie = "googtrans=" + v + "; path=/; domain=" + host;
  }
  function clearCk() {
    var past = "=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/";
    D.cookie = "googtrans" + past;
    D.cookie = "googtrans" + past + "; domain=" + location.hostname;
  }

  /* no translation of the logo, language names and credit */
  [".header .logo", ".footer .logo", "#language", "#hdrAvatar", "#credit"].forEach(function (q) {
    D.querySelectorAll(q).forEach(function (e) { e.setAttribute("translate", "no"); e.classList.add("notranslate"); });
  });

  /* build grouped menu */
  var g1 = D.createElement("optgroup"); g1.label = "Full translation";
  Array.prototype.slice.call(sel.options).forEach(function (o) { g1.appendChild(o); });
  sel.appendChild(g1);
  var g2 = D.createElement("optgroup"); g2.label = "More languages (auto-translate)";
  MORE.forEach(function (l) {
    var o = D.createElement("option"); o.value = l[0]; o.textContent = l[1]; g2.appendChild(o);
  });
  sel.appendChild(g2);

  var saved = "";
  try { saved = localStorage.getItem("sabaGT") || ""; } catch (e) {}
  if (saved && !getCk()) saved = "";

  if (saved) {
    setTimeout(function () { sel.value = saved; }, 400);
    var holder = D.createElement("div");
    holder.id = "gt_el"; holder.style.cssText = "position:absolute;left:-9999px;top:0;width:1px;height:1px;overflow:hidden";
    D.body.appendChild(holder);
    window.sabaGTInit = function () {
      try { new google.translate.TranslateElement({ pageLanguage: "en", autoDisplay: false }, "gt_el"); } catch (e) {}
    };
    var sc = D.createElement("script");
    sc.src = "https://translate.google.com/translate_a/element.js?cb=sabaGTInit";
    sc.async = true; D.head.appendChild(sc);
  }

  sel.addEventListener("change", function (e) {
    var v = sel.value;
    if (NATIVE.indexOf(v) < 0) {
      e.stopImmediatePropagation();
      try { localStorage.setItem("sabaGT", v); } catch (x) {}
      setCk("/en/" + v);
      location.reload();
    } else if (getCk() || saved) {
      try { localStorage.removeItem("sabaGT"); } catch (x) {}
      clearCk();
      setTimeout(function () { location.reload(); }, 200);
    }
  }, true);
})();
