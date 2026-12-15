/* full-screen lock at app start */
(function () {
  var D = document;
  var INP = "padding:12px;border:1px solid #ccc;border-radius:8px;font:inherit;font-size:16px;box-sizing:border-box;width:100%";
  function reveal() {
    var s = D.getElementById("gate-css"); if (s) s.remove();
    var g = D.getElementById("gate"); if (g) g.remove();
  }
  function gate(note) {
    var old = D.getElementById("gate");
    if (old) { var m0 = old.querySelector("#gMsg"); if (m0 && note) m0.textContent = note; return; }
    var g = D.createElement("div"); g.id = "gate";
    g.style.cssText = "visibility:visible;position:fixed;inset:0;z-index:100000;background:#fffdfa;color:#2a1a22;display:flex;align-items:center;justify-content:center;padding:24px;font:16px system-ui,Arial,sans-serif";
    g.innerHTML = '<form id="gForm" style="width:100%;max-width:320px;display:flex;flex-direction:column;gap:10px;text-align:center">' +
      '<div style="font-size:34px;letter-spacing:.2em;font-weight:700;color:#7a3a50">SABA <span style="font-family:Noto Sans Ethiopic,Abyssinica SIL,Nyala,sans-serif;font-size:1em;font-weight:600;letter-spacing:.03em">ሳባ</span></div>' +
      '<p style="margin:0 0 6px;font-size:14px;opacity:.75">This app is locked. Log in with the login the admin gave you.</p>' +
      '<input id="gEm" type="email" placeholder="Email" required autocomplete="username" style="' + INP + '">' +
      '<input id="gPw" type="password" placeholder="Password" required autocomplete="current-password" style="' + INP + '">' +
      '<p id="gMsg" style="margin:0;min-height:18px;font-size:13px;color:#b71c1c"></p>' +
      '<button id="gGo" style="padding:12px;border:0;border-radius:8px;background:#7a3a50;color:#fff;font:inherit;cursor:pointer">Log in</button>' +
      '<a href="request.html" style="font-size:13px;color:#7a3a50;margin-top:6px">Request access from admin</a></form>';
    D.body.appendChild(g);
    var msg = g.querySelector("#gMsg"); if (note) msg.textContent = note;
    g.querySelector("#gForm").onsubmit = async function (e) {
      e.preventDefault(); msg.textContent = ""; var b = g.querySelector("#gGo"); b.disabled = true;
      try {
        var r = await sb.auth.signInWithPassword({ email: g.querySelector("#gEm").value.trim(), password: g.querySelector("#gPw").value });
        if (r.error) { msg.textContent = r.error.message; b.disabled = false; return; }
        location.reload();
      } catch (x) { msg.textContent = "Cannot connect. Try again."; b.disabled = false; }
    };
  }
  async function check() {
    try {
      var s = await sb.auth.getSession();
      if (!s.data || !s.data.session) return gate();
      var r = await sb.rpc("am_status");
      if (r.error) return gate("Cannot verify your account. Log in again.");
      if (r.data === "ok") reveal();
      /* "pin" or "banned": stays hidden, saba-lock.js shows its own screen */
    } catch (e) { gate("Cannot connect. Check your internet and reload."); }
  }
  function start(n) {
    if (typeof sb !== "undefined") return check();
    if (n > 80) return gate("Cannot connect. Reload the page.");
    setTimeout(function () { start(n + 1); }, 100);
  }
  start(0);
})();
