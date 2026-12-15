/* back arrow for popups and workspace */
(function () {
  var D = document, b = D.createElement("button");
  b.type = "button"; b.textContent = "\u2190"; b.setAttribute("aria-label", "Back");
  b.style.cssText = "position:fixed;top:calc(env(safe-area-inset-top,0px) + 10px);left:10px;z-index:99990;width:40px;height:40px;border-radius:50%;border:1px solid rgba(122,58,80,.35);background:rgba(255,255,255,.92);color:#7a3a50;font:22px/1 system-ui,Arial,sans-serif;cursor:pointer;display:none;padding:0;margin:0;box-shadow:0 2px 8px rgba(0,0,0,.18)";
  function open(id) { var e = D.getElementById(id); return !!(e && e.classList.contains("show")); }
  function upd() { b.style.display = (open("modal") || open("dashboard")) ? "block" : "none"; }
  b.onclick = function () {
    if (open("modal")) { try { closeModal(); } catch (e) { D.getElementById("modal").classList.remove("show"); } }
    else if (open("dashboard")) { D.getElementById("dashboard").classList.remove("show"); window.scrollTo({ top: 0, behavior: "smooth" }); }
    upd();
  };
  D.body.appendChild(b);
  new MutationObserver(upd).observe(D.documentElement, { attributes: true, attributeFilter: ["class"], subtree: true });
  setInterval(upd, 500); upd();
})();
