/* secure buyer-seller chat */
(function () {
  var D = document, cur = null, chan = null, fab = null;
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return "&#" + c.charCodeAt(0) + ";"; }); }
  function say(m) { try { toast(m); } catch (e) { alert(m); } }
  function setTick(t, r) { t.textContent = r ? "✓✓" : "✓"; t.style.color = r ? "#4fc3f7" : "inherit"; }
  async function me() { var r = await sb.auth.getUser(); return r.data && r.data.user ? r.data.user : null; }

  function close() {
    if (chan) { try { sb.removeChannel(chan); } catch (e) {} chan = null; }
    cur = null;
    var o = D.getElementById("chatBox"); if (o) o.remove();
  }
  function box(html) {
    close();
    var o = D.createElement("div"); o.id = "chatBox";
    o.style.cssText = "position:fixed;inset:0;background:rgba(0,0,0,.55);z-index:9998;display:flex;align-items:flex-end;justify-content:center";
    o.innerHTML = '<div style="background:#fff;color:#111;width:100%;max-width:460px;height:80vh;border-radius:16px 16px 0 0;display:flex;flex-direction:column;font:15px system-ui"><div style="display:flex;justify-content:space-between;align-items:center;padding:12px 16px;border-bottom:1px solid #eee"><b id="chatTitle"></b><button id="chatX" style="border:0;background:none;font-size:22px;cursor:pointer">×</button></div>' + html + "</div>";
    D.body.appendChild(o);
    o.querySelector("#chatX").onclick = function () { close(); badge(); };
    o.addEventListener("click", function (e) { if (e.target === o) { close(); badge(); } });
    return o;
  }

  async function thread(tid, title) {
    var u = await me(); if (!u) return;
    var o = box('<div id="chatList" style="flex:1;overflow:auto;padding:12px;display:flex;flex-direction:column;gap:6px"></div><div style="display:flex;gap:8px;padding:10px;border-top:1px solid #eee"><input id="chatIn" maxlength="1000" placeholder="Write a message" style="flex:1;padding:10px;border:1px solid #ccc;border-radius:10px;font:inherit"><button id="chatSend" style="padding:10px 16px;border:0;border-radius:10px;background:#111;color:#fff;font:inherit;cursor:pointer">Send</button></div>');
    cur = tid;
    o.querySelector("#chatTitle").textContent = title || "Chat";
    var list = o.querySelector("#chatList"), seen = {}, ticks = {};
    function add(m) {
      if (!m || seen[m.id]) return; seen[m.id] = 1;
      var mine = m.sender_id === u.id, d = D.createElement("div");
      d.style.cssText = "max-width:78%;padding:8px 12px;border-radius:14px;word-break:break-word;" + (mine ? "align-self:flex-end;background:#111;color:#fff" : "align-self:flex-start;background:#eee");
      d.innerHTML = esc(m.body) + '<div style="font-size:10px;opacity:.7;margin-top:2px">' + new Date(m.created_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) + (mine ? ' <span class="tk"></span>' : "") + "</div>";
      var tk = d.querySelector(".tk"); if (tk) { ticks[m.id] = tk; setTick(tk, m.read_at); }
      list.appendChild(d); list.scrollTop = list.scrollHeight;
    }
    var r = await sb.from("chat_messages").select("id,sender_id,body,created_at,read_at").eq("thread_id", tid).order("created_at");
    (r.data || []).forEach(add);
    await sb.rpc("chat_read", { p_thread: tid }); badge();
    chan = sb.channel("chat-" + tid).on("postgres_changes",
      { event: "INSERT", schema: "public", table: "chat_messages", filter: "thread_id=eq." + tid },
      function (p) { add(p.new); if (p.new.sender_id !== u.id) sb.rpc("chat_read", { p_thread: tid }); }).on("postgres_changes", { event: "UPDATE", schema: "public", table: "chat_messages", filter: "thread_id=eq." + tid }, function (p) { var t = ticks[p.new.id]; if (t) setTick(t, p.new.read_at); }).subscribe();
    var inp = o.querySelector("#chatIn"), btn = o.querySelector("#chatSend");
    async function send() {
      var t = inp.value.trim(); if (!t) return;
      if (typeof tgGate === "function" && !(await tgGate())) return say("Verify with Telegram to chat.");
      btn.disabled = true;
      var x = await sb.from("chat_messages").insert({ thread_id: tid, body: t }).select("id,sender_id,body,created_at,read_at").single();
      btn.disabled = false;
      if (x.error) return say(/row-level|policy/i.test(x.error.message) ? "Verify with Telegram to chat." : x.error.message);
      inp.value = ""; add(x.data);
    }
    btn.onclick = send;
    inp.addEventListener("keydown", function (e) { if (e.key === "Enter") send(); });
  }

  window.chatOpen = async function (listingId) {
    var u = await me(); if (!u) { say("Sign in to message the seller."); return; }
    if (typeof tgGate === "function" && !(await tgGate())) return say("Verify with Telegram to chat.");
    var r = await sb.rpc("chat_open", { p_listing: listingId });
    if (r.error) return say(r.error.message);
    var name = "";
    try { var p = products.find(function (x) { return x.id === listingId; }); name = p ? p.name : ""; } catch (e) {}
    try { closeModal(); } catch (e) {}
    thread(r.data, name);
  };

  async function inbox() {
    var u = await me(); if (!u) return say("Sign in to see your messages.");
    var o = box('<div id="chatList" style="flex:1;overflow:auto"></div>');
    o.querySelector("#chatTitle").textContent = "Messages";
    var r = await sb.rpc("chat_inbox"), list = o.querySelector("#chatList"), a = r.data || [];
    if (!a.length) { list.innerHTML = '<p style="padding:16px;opacity:.6">No messages yet.</p>'; return; }
    a.forEach(function (t) {
      var d = D.createElement("div");
      d.style.cssText = "padding:12px 16px;border-bottom:1px solid #eee;cursor:pointer";
      d.innerHTML = "<b>" + esc(t.other_name) + "</b> · " + esc(t.listing_name) +
        (t.unread > 0 ? ' <span style="background:#ed4956;color:#fff;border-radius:9px;padding:0 6px;font-size:11px">' + t.unread + "</span>" : "") +
        '<div style="opacity:.65;font-size:13px">' + esc(t.last_body || "") + "</div>";
      d.onclick = function () { thread(t.thread_id, t.other_name + " · " + t.listing_name); };
      list.appendChild(d);
    });
  }

  async function badge() {
    var u = null; try { u = await me(); } catch (e) {}
    if (!u) { if (fab) fab.style.display = "none"; return; }
    if (!fab) {
      fab = D.createElement("button");
      fab.style.cssText = "position:fixed;right:14px;bottom:14px;z-index:9000;padding:10px 16px;border:0;border-radius:22px;background:rgba(255,105,180,.45);color:#7a1038;border:1px solid rgba(255,105,180,.7);-webkit-backdrop-filter:blur(6px);backdrop-filter:blur(6px);font:600 14px system-ui;cursor:pointer";
      fab.onclick = inbox; D.body.appendChild(fab);
    }
    var r = await sb.rpc("chat_inbox"), n = 0;
    (r.data || []).forEach(function (t) { n += Number(t.unread) || 0; });
    fab.textContent = "Messages (" + n + ")"; fab.style.display = n ? "" : "none";
  }
  setTimeout(badge, 2500);
  setInterval(function () { if (!D.hidden && !cur) badge(); }, 20000);
})();
