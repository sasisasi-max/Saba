/* PIN gate and ban */
(function () {
  var D = document, box = null, banned = false;
  function say(m) { try { toast(m); } catch (e) {} }
  function close() { if (box) { box.remove(); box = null; } }
  function ui(html) {
    close(); box = D.createElement("div");
    box.style.cssText = "visibility:visible;position:fixed;inset:0;background:#2a0a19;z-index:99999;display:flex;align-items:center;justify-content:center;padding:24px";
    box.innerHTML = '<div style="background:#fff;color:#111;border-radius:14px;padding:22px;max-width:320px;width:100%;text-align:center;font:16px system-ui">' + html + "</div>";
    D.body.appendChild(box); return box;
  }
  var BTN = "padding:10px 20px;border:0;border-radius:8px;background:#7a3a50;color:#fff;font:inherit;cursor:pointer;width:100%";
  function pin() {
    if (box) return;
    var o = ui('<div style="font-size:13px;letter-spacing:.2em;font-weight:700;color:#7a3a50;margin-bottom:6px">SABA · ሳባ</div><h3 style="margin:0 0 8px">Enter access PIN</h3><p style="margin:0 0 12px;font-size:14px">Ask SABA for your PIN to use the app.</p><input id="lkPin" inputmode="numeric" maxlength="12" autocomplete="off" style="width:100%;padding:10px;border:1px solid #ccc;border-radius:8px;font:inherit;text-align:center;box-sizing:border-box"><p id="lkMsg" style="color:#b71c1c;font-size:13px;min-height:18px;margin:8px 0"></p><button id="lkGo" type="button" style="' + BTN + '">Unlock</button><a href="request.html" style="display:block;margin-top:12px;font-size:13px;color:#7a3a50">Request access from admin</a><button id="lkOut" type="button" style="margin-top:10px;background:none;border:0;color:#555;text-decoration:underline;font:inherit;font-size:13px;cursor:pointer">Sign out</button>');
    var inp = o.querySelector("#lkPin"), msg = o.querySelector("#lkMsg"), go = o.querySelector("#lkGo");
    async function send() {
      var v = inp.value.trim(); if (!v) return;
      go.disabled = true; msg.textContent = "";
      var r = await sb.rpc("redeem_pin", { p_pin: v });
      go.disabled = false;
      if (r.error) { msg.textContent = r.error.message; return; }
      if (r.data) { close(); say("Access unlocked"); location.reload(); }
      else msg.textContent = "Wrong PIN.";
    }
    go.onclick = send;
    inp.addEventListener("keydown", function (e) { if (e.key === "Enter") send(); });
    o.querySelector("#lkOut").onclick = async function () { await sb.auth.signOut(); close(); location.reload(); };
    inp.focus();
  }
  async function check() {
    try {
      var u = await sb.auth.getUser();
      if (!u.data || !u.data.user) { if (box && !banned) close(); return; }
      var r = await sb.rpc("am_status");
      if (r.data === "banned") {
        if (banned) return; banned = true;
        await sb.auth.signOut();
        var o = ui('<div style="font-size:13px;letter-spacing:.2em;font-weight:700;color:#7a3a50;margin-bottom:6px">SABA · ሳባ</div><h3 style="margin:0 0 8px">Account banned</h3><p style="margin:0 0 16px">Your account was banned by the admin. Please contact SABA.</p><button type="button" style="' + BTN + '">OK</button>');
        o.querySelector("button").onclick = function () { banned = false; close(); location.reload(); };
      } else if (r.data === "pin") pin();
      else if (!banned) close();
    } catch (e) {}
  }
  setTimeout(function () {
    check();
    try { sb.auth.onAuthStateChange(function (ev) { if (ev === "SIGNED_IN") setTimeout(check, 500); }); } catch (e) {}
  }, 500);
  setInterval(check, 20000);
})();
