/* sign out locked accounts */
(function () {
  var D = document, shown = false;
  function overlay() {
    var o = D.createElement("div");
    o.style.cssText = "position:fixed;inset:0;background:rgba(40,10,25,.85);z-index:99999;display:flex;align-items:center;justify-content:center;padding:24px";
    o.innerHTML = '<div style="background:#fff;color:#111;border-radius:14px;padding:24px;max-width:320px;text-align:center;font:16px system-ui"><h3 style="margin:0 0 8px">Account locked</h3><p style="margin:0 0 16px">Your tester account is locked by the admin. Please contact SABA.</p><button type="button" style="padding:10px 20px;border:0;border-radius:8px;background:#7a3a50;color:#fff;font:inherit;cursor:pointer">OK</button></div>';
    o.querySelector("button").onclick = function () { o.remove(); shown = false; };
    D.body.appendChild(o);
  }
  async function check() {
    try {
      var u = await sb.auth.getUser();
      if (!u.data || !u.data.user) return;
      var r = await sb.rpc("am_i_locked");
      if (r.data === true && !shown) { shown = true; await sb.auth.signOut(); overlay(); }
    } catch (e) {}
  }
  setTimeout(function () {
    check();
    try { sb.auth.onAuthStateChange(function (ev) { if (ev === "SIGNED_IN") setTimeout(check, 500); }); } catch (e) {}
  }, 2500);
  setInterval(check, 20000);
})();
