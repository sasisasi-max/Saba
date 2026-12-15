/* SABA salon reservations */
(function () {
  var D = document;
  var L = { requested: "Waiting for the salon", confirmed: "Confirmed", declined: "Declined", cancelled: "Cancelled", completed: "Completed", no_show: "Missed" };
  var C = { requested: ["#b26a00", "#fff3e0"], confirmed: ["#2e7d32", "#e8f5e9"], declined: ["#c62828", "#ffebee"], cancelled: ["#616161", "#eeeeee"], completed: ["#1b5e20", "#c8e6c9"], no_show: ["#5d4037", "#efebe9"] };
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return "&#" + c.charCodeAt(0) + ";"; }); }
  function say(m) { try { toast(m); } catch (e) { alert(m); } }
  function chip(s) { var c = C[s] || ["#555555", "#eeeeee"]; return "color:" + c[0] + ";background:" + c[1] + ";padding:2px 8px;border-radius:10px;font-weight:600;font-size:11px;white-space:nowrap"; }
  function pad(n) { return n < 10 ? "0" + n : "" + n; }
  function ymd(d) { return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()); }
  function slots() { var a = []; for (var m = 480; m <= 1200; m += 30) a.push(pad(Math.floor(m / 60)) + ":" + pad(m % 60)); return a; }
  async function me() { var r = await sb.auth.getUser(); return r.data && r.data.user ? r.data.user.id : null; }
  function isSalon(id) { try { var p = products.find(function (x) { return x.id === id; }); return !!p && p.cat === "Salon"; } catch (e) { return false; } }

  /* reservation form */
  window.reserveOpen = async function (id) {
    var uid = await me();
    if (!uid) { try { closeModal(); } catch (e) {} try { accountModal("Please sign in to reserve."); } catch (e) {} return; }
    if (typeof tgGate === "function" && !(await tgGate())) return say("Verify with Telegram to reserve.");
    var p; try { p = products.find(function (x) { return x.id === id; }); } catch (e) {}
    if (!p) return;
    var nm = "", ph = "";
    try { nm = user.name || ""; } catch (e) {}
    try { ph = user.phone || ""; } catch (e) {}
    var g = ""; for (var i = 1; i <= 5; i++) g += '<option value="' + i + '">' + i + (i > 1 ? " people" : " person") + "</option>";
    openModal("Reserve · " + p.name,
      '<form id="rsForm">' +
      '<div class="label">Service</div><input class="field" name="service" required maxlength="120" placeholder="e.g. haircut, braids, makeup">' +
      '<div class="label">Date</div><input class="field" name="date" type="date" required min="' + ymd(new Date()) + '" max="' + ymd(new Date(Date.now() + 90 * 864e5)) + '">' +
      '<div class="label">Time</div><select class="field" name="time" required></select>' +
      '<div class="label">Number of people</div><select class="field" name="guests">' + g + "</select>" +
      '<div class="label">Your name</div><input class="field" name="name" required value="' + esc(nm) + '">' +
      '<div class="label">Phone number</div><input class="field" name="phone" required value="' + esc(ph) + '" placeholder="09...">' +
      '<div class="label">Other details (optional)</div><textarea class="field" name="note" rows="2" maxlength="500" placeholder="Hair length, allergies, special requests"></textarea>' +
      '<p class="smallnote">The salon will confirm your request. You pay the salon directly for the service.</p>' +
      '<button class="btn">Request reservation</button></form>');
    var f = D.getElementById("rsForm"), sel = f.elements.time, dt = f.elements.date;
    async function fill() {
      sel.innerHTML = '<option value="">Choose a time</option>';
      var taken = [];
      if (dt.value) { var r = await sb.rpc("salon_taken", { p_listing: id, p_date: dt.value }); taken = r.data || []; }
      var now = new Date(), isToday = dt.value === ymd(now), cur = pad(now.getHours()) + ":" + pad(now.getMinutes());
      slots().forEach(function (t) {
        var o = D.createElement("option"), tk = taken.indexOf(t) > -1;
        o.value = t; o.textContent = t + (tk ? " (taken)" : ""); o.disabled = tk || (isToday && t <= cur);
        sel.appendChild(o);
      });
    }
    dt.onchange = fill; fill();
    f.onsubmit = async function (e) {
      e.preventDefault();
      var b = f.querySelector("button"); b.disabled = true;
      var r = await sb.rpc("reserve_salon", {
        p_listing: id, p_service: f.elements.service.value.trim(), p_date: dt.value, p_time: sel.value + ":00",
        p_guests: Number(f.elements.guests.value), p_name: f.elements.name.value.trim(),
        p_phone: f.elements.phone.value.trim(), p_note: f.elements.note.value.trim() || null
      });
      b.disabled = false;
      if (r.error) return say(/duplicate|unique/i.test(r.error.message) ? "This time is already taken." : r.error.message);
      try { closeModal(); } catch (x) {}
      say("Reservation sent. Code " + r.data + ". The salon will confirm.");
    };
  };

  /* reservations list, shown inside the Orders window */
  window.sabaBookings = async function (box) {
    var uid = await me(); if (!uid) return;
    var r = await sb.from("reservations").select("id,code,listing_id,customer_id,salon_owner,service,res_date,res_time,guests,customer_name,customer_phone,note,status,reply")
      .order("res_date", { ascending: false }).order("res_time", { ascending: false }).limit(100);
    var a = r.data || []; if (r.error || !a.length) return;
    var ids = a.map(function (x) { return x.listing_id; }).filter(function (v, i, s) { return s.indexOf(v) === i; });
    var lr = await sb.from("listings").select("id,name,seller_phone").in("id", ids), LM = {};
    (lr.data || []).forEach(function (x) { LM[x.id] = x; });
    box.innerHTML = '<h4 style="margin:0 0 8px">Salon reservations</h4>';
    function reload() { box.textContent = ""; window.sabaBookings(box); }
    async function act(fn, args, ok) { var q = await sb.rpc(fn, args); if (q.error) return say(q.error.message); say(ok); reload(); }
    function tel(n) { return String(n || "").replace(/[^0-9+]/g, ""); }
    a.forEach(function (x) {
      var l = LM[x.listing_id] || {}, owner = x.salon_owner === uid, mine = x.customer_id === uid;
      var d = D.createElement("div"); d.style.cssText = "border:1px solid #eadfe3;border-radius:10px;padding:12px;margin-bottom:12px";
      var when = new Date(x.res_date + "T00:00:00").toLocaleDateString([], { weekday: "short", day: "numeric", month: "short" }) + " · " + String(x.res_time).slice(0, 5);
      var h = '<div style="display:flex;justify-content:space-between;gap:8px"><b>' + esc(x.code) + " · " + esc(l.name || "Salon") + '</b><span style="' + chip(x.status) + '">' + esc(L[x.status] || x.status) + "</span></div>" +
        '<div class="smallnote" style="margin:4px 0"><b>' + esc(when) + "</b> · " + esc(x.service) + " · " + x.guests + (x.guests > 1 ? " people" : " person") + "</div>";
      if (owner) h += '<div class="smallnote">Customer: ' + esc(x.customer_name) + ' · <a href="tel:' + esc(tel(x.customer_phone)) + '">' + esc(x.customer_phone) + "</a></div>";
      if (x.note) h += '<div class="smallnote">Details: ' + esc(x.note) + "</div>";
      if (x.reply) h += '<div class="smallnote">Salon reply: ' + esc(x.reply) + "</div>";
      if (mine && l.seller_phone) h += '<div class="smallnote">Salon phone: <a href="tel:' + esc(tel(l.seller_phone)) + '">' + esc(l.seller_phone) + "</a></div>";
      d.innerHTML = h;
      var row = D.createElement("div"); d.appendChild(row);
      function b(label, cls, fn) {
        var k = D.createElement("button"); k.className = "btn " + (cls || ""); k.textContent = label;
        k.style.cssText = "margin:6px 6px 0 0;padding:8px 12px;font-size:12px"; k.onclick = fn; row.appendChild(k);
      }
      if (owner && x.status === "requested") {
        b("Confirm", "", function () { act("salon_respond", { p_res: x.id, p_ok: true, p_reply: null }, "Reservation confirmed"); });
        b("Decline", "light", function () { var t = prompt("Reason (optional):", ""); if (t !== null) act("salon_respond", { p_res: x.id, p_ok: false, p_reply: t }, "Reservation declined"); });
      }
      if (owner && x.status === "confirmed" && x.res_date <= ymd(new Date())) {
        b("Completed", "", function () { act("salon_finish", { p_res: x.id, p_status: "completed" }, "Marked as completed"); });
        b("Customer did not come", "light", function () { act("salon_finish", { p_res: x.id, p_status: "no_show" }, "Marked as missed"); });
      }
      if ((owner || mine) && (x.status === "requested" || x.status === "confirmed")) {
        b("Cancel", "light", function () { if (confirm("Cancel this reservation?")) act("reservation_cancel", { p_res: x.id }, "Reservation cancelled"); });
      }
      box.appendChild(d);
    });
  };

  /* counter: new requests for salon owners */
  window.sabaBookingCount = async function () {
    var uid = await me(); if (!uid) return 0;
    var r = await sb.from("reservations").select("salon_owner,status").limit(200), n = 0;
    (r.data || []).forEach(function (o) { if (o.salon_owner === uid && o.status === "requested") n++; });
    return n;
  };

  /* salon posts: Reserve instead of Add to bag */
  var oldAdd = window.addCart;
  window.addCart = function (id) {
    if (isSalon(id)) { try { showDetail(id); } catch (e) {} return; }
    return oldAdd.apply(this, arguments);
  };
  var oldDet = window.showDetail;
  window.showDetail = function (id) {
    var r = oldDet.apply(this, arguments);
    if (isSalon(id)) setTimeout(function () { decorate(id); }, 0);
    return r;
  };
  function decorate(id) {
    var rep = null;
    D.querySelectorAll("#modalBody button").forEach(function (b) {
      var o = b.getAttribute("onclick") || "";
      if (o.indexOf("addCart(") > -1) b.remove();
      if (o.indexOf("reportListing(") > -1) rep = b;
    });
    if (!rep || D.getElementById("rsBtn")) return;
    var b = D.createElement("button"); b.id = "rsBtn"; b.className = "btn"; b.type = "button"; b.textContent = "Reserve";
    b.onclick = function () { window.reserveOpen(id); };
    rep.parentNode.insertBefore(b, rep);
  }
  setInterval(function () {
    D.querySelectorAll('button[onclick*="addCart("]').forEach(function (b) {
      var m = /addCart\((\d+)\)/.exec(b.getAttribute("onclick") || "");
      if (m && isSalon(Number(m[1])) && b.textContent !== "Reserve") b.textContent = "Reserve";
    });
  }, 1200);
})();
