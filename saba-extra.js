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
