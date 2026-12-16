/* SABA orders: secure checkout, tracking, payment held by SABA */
(function () {
  var D = document, uid = null, admin = false, fab = null;
  var L = { pending_payment: "Awaiting payment", payment_review: "Payment under review", paid_held: "Paid, preparing", shipped: "Shipped", delivered: "Delivered", released: "Completed", cancelled: "Cancelled", disputed: "Dispute open", refunded: "Refunded" };
  var C = { pending_payment: ["#b26a00", "#fff3e0"], payment_review: ["#1565c0", "#e3f2fd"], paid_held: ["#6a1b9a", "#f3e5f5"], shipped: ["#00796b", "#e0f2f1"], delivered: ["#2e7d32", "#e8f5e9"], released: ["#1b5e20", "#c8e6c9"], cancelled: ["#616161", "#eeeeee"], disputed: ["#c62828", "#ffebee"], refunded: ["#5d4037", "#efebe9"] };
  function col(s) { return C[s] || ["#555555", "#eeeeee"]; }
  function chip(s) { var c = col(s); return "color:" + c[0] + ";background:" + c[1] + ";padding:2px 8px;border-radius:10px;font-weight:600"; }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return "&#" + c.charCodeAt(0) + ";"; }); }
  function say(m) { try { toast(m); } catch (e) { alert(m); } }
  function fmt(n) { try { return money(n); } catch (e) { return n + " ETB"; } }
  async function who() {
    var r = await sb.auth.getUser();
    uid = r.data && r.data.user ? r.data.user.id : null;
    admin = false;
    if (uid) { var a = await sb.rpc("is_admin"); admin = a.data === true; }
    return uid;
  }
  function btn(label, cls, fn) {
    var b = D.createElement("button"); b.className = "btn " + (cls || ""); b.textContent = label;
    b.style.cssText = "margin:6px 6px 0 0;padding:8px 12px;font-size:12px"; b.onclick = fn; return b;
  }
  async function act(p, args, okMsg) {
    var r = await sb.rpc(p, args);
    if (r.error) return say(r.error.message);
    if (okMsg) say(okMsg);
    list(); badge();
  }

  /* no salon items in the bag */
  var oldAdd = window.addCart;
  window.addCart = function (id) {
    try {
      var p = products.find(function (x) { return x.id === id; });
      if (p && p.cat === "Salon") { say("Salon services are booked by phone or message."); return; }
    } catch (e) {}
    return oldAdd.apply(this, arguments);
  };

  /* real checkout */
  window.checkout = async function () {
    if (!(await who())) { try { closeDrawer(); } catch (e) {} accountModal("Please sign in before checkout."); return; }
    if (typeof tgGate === "function" && !(await tgGate())) return say("Verify with Telegram to order.");
    var items = cart.map(function (x) { return { id: x.id, qty: x.qty }; });
    if (!items.length) return;
    var salon = cart.some(function (x) { var p = products.find(function (q) { return q.id === x.id; }); return p && p.cat === "Salon"; });
    if (salon) return say("Remove salon items from the bag. Salon services are booked by phone or message.");
    var total = cart.reduce(function (s, x) { var p = products.find(function (q) { return q.id === x.id; }); return s + (p ? p.price * x.qty : 0); }, 0);
    var nm = ""; try { nm = user.name || ""; } catch (e) {}
    openModal("Delivery details", '<form id="coForm"><div class="label">Full name</div><input class="field" name="name" required value="' + esc(nm) + '"><div class="label">Phone number</div><input class="field" name="phone" required placeholder="09..."><div class="label">Delivery address</div><textarea class="field" name="address" required rows="3" placeholder="City, area and delivery instructions"></textarea><p class="smallnote">Order total: <b>' + fmt(total) + '</b>. You pay SABA, never the seller. The money is held until you confirm delivery.</p><button class="btn">Place order</button></form>');
    D.getElementById("coForm").onsubmit = async function (e) {
      e.preventDefault();
      var f = new FormData(e.target), b = e.target.querySelector("button"); b.disabled = true;
      var r = await sb.rpc("place_order", { p_items: items, p_name: f.get("name"), p_phone: f.get("phone"), p_address: f.get("address"), p_note: null });
      b.disabled = false;
      if (r.error) return say(r.error.message);
      cart = []; try { save(); render(); } catch (x) {}
      try { closeDrawer(); } catch (x) {}
      say("Order placed. Now send the payment.");
      list(); badge();
    };
  };

  function payForm(o) {
    var P = {}; try { P = PAY; } catch (e) {}
    openModal("Pay for " + o.code, '<div class="plan-card featured"><div class="eyebrow">AMOUNT TO PAY</div><h2>' + fmt(o.total) + '</h2><p>Send exactly this amount to SABA, not to the seller:</p><p><b>Telebirr:</b> ' + esc(P.telebirr) + '<br><b>CBE Birr:</b> ' + esc(P.cbe) + '</p></div><form id="opForm"><div class="label">Transaction number</div><input class="field" name="txn" required minlength="6"><div class="label">Payment proof (screenshot)</div><input class="field" name="proof" type="file" accept="image/*" required><p class="smallnote">SABA holds your payment until you confirm delivery. Never pay a seller directly.</p><button class="btn">Submit payment</button></form>');
    D.getElementById("opForm").onsubmit = async function (e) {
      e.preventDefault();
      var f = new FormData(e.target), b = e.target.querySelector("button"); b.disabled = true;
      try {
        var blob = await (await fetch(await shrink(f.get("proof"), 1000))).blob();
        var path = uid + "/" + o.id + "-" + Date.now() + ".jpg";
        var up = await sb.storage.from("order-proofs").upload(path, blob, { contentType: "image/jpeg" });
        if (up.error) throw up.error;
        var r = await sb.rpc("order_pay", { p_order: o.id, p_ref: String(f.get("txn")).trim(), p_proof: path });
        if (r.error) throw r.error;
        say("Submitted. SABA will confirm your payment."); list(); badge();
      } catch (err) {
        b.disabled = false;
        say(/duplicate|unique/i.test(err.message || "") ? "This transaction number was already used." : (err.message || "Could not submit."));
      }
    };
  }

  function card(o) {
    var d = D.createElement("div");
    d.style.cssText = "border:1px solid #eadfe3;border-radius:10px;padding:12px;margin-bottom:12px";
    var mineB = o.buyer_id === uid, mineS = o.seller_id === uid, s = o.status;
    var items = (o.order_items || []).map(function (i) { return esc(i.name) + " × " + i.qty; }).join("<br>");
    var ev = (o.order_events || []).slice().sort(function (a, b) { return new Date(a.at) - new Date(b.at); }).map(function (e) {
      return '<div style="font-size:12px;color:' + col(e.status)[0] + '"><b>' + esc(L[e.status] || e.status) + '</b>' + " · " + new Date(e.at).toLocaleString([], { dateStyle: "short", timeStyle: "short" }) + (e.note ? " · " + esc(e.note) : "") + "</div>";
    }).join("");
    d.innerHTML = '<div style="display:flex;justify-content:space-between;gap:8px"><b>' + esc(o.code) + '</b><span class="status" style="' + chip(s) + '">' + esc(L[s] || s) + '</span></div><div class="smallnote" style="margin:4px 0">' + items + "<br><b>" + fmt(o.total) + "</b></div>" + ev;
    if ((mineS || admin) && o.ship_address) d.insertAdjacentHTML("beforeend", '<div class="smallnote" style="margin-top:6px">Ship to: ' + esc(o.ship_name) + " · " + esc(o.ship_phone) + "<br>" + esc(o.ship_address) + "</div>");
    if (o.track_note) d.insertAdjacentHTML("beforeend", '<div class="smallnote">Tracking: ' + esc(o.track_note) + "</div>");
    if (o.status === "released" && (mineS || admin)) d.insertAdjacentHTML("beforeend", '<div class="smallnote"><b>Payout sent to the seller</b>' + (o.payout_ref ? " · ref " + esc(o.payout_ref) : "") + "</div>");
    var row = D.createElement("div"); d.appendChild(row);
    if (mineB) {
      if (s === "pending_payment") {
        row.appendChild(btn("Pay now", "", function () { payForm(o); }));
        row.appendChild(btn("Cancel", "light", function () { if (confirm("Cancel this order?")) act("order_cancel", { p_order: o.id }, "Order cancelled"); }));
      }
      if (s === "payment_review") row.insertAdjacentHTML("beforeend", '<div class="smallnote">SABA is checking your payment.</div>');
      if (s === "shipped") row.appendChild(btn("I received my order", "", function () { if (confirm("Confirm you received the item?")) act("order_confirm", { p_order: o.id }, "Delivery confirmed"); }));
      if (s === "paid_held" || s === "shipped" || s === "delivered") row.appendChild(btn("Report a problem", "light", function () { var t = prompt("What is the problem?"); if (t) act("order_dispute", { p_order: o.id, p_reason: t }, "Dispute opened"); }));
    }
    if (mineS && s === "paid_held") row.appendChild(btn("Mark as shipped", "", function () { if (confirm("Mark this order as shipped?")) act("order_ship", { p_order: o.id, p_track: "TRK-" + String(o.code).replace(/^SB-/, "") + " · shipped " + new Date().toLocaleDateString() }, "Marked as shipped. Tracking number created."); }));
    if (admin) {
      if (s === "payment_review") {
        row.insertAdjacentHTML("beforeend", '<div class="smallnote">Transaction: <b>' + esc(o.pay_ref) + "</b></div>");
        row.appendChild(btn("View proof", "light", async function () {
          var u = await sb.storage.from("order-proofs").createSignedUrl(o.pay_proof, 300);
          if (u.data) window.open(u.data.signedUrl, "_blank"); else say("Could not open the proof.");
        }));
        row.appendChild(btn("Confirm payment", "", function () { if (confirm("Confirm that " + fmt(o.total) + " arrived in the SABA account?")) act("admin_confirm_payment", { p_order: o.id, p_ok: true }, "Payment confirmed"); }));
        row.appendChild(btn("Reject", "light", function () { var t = prompt("Reason:", "Payment not found"); if (t !== null) act("admin_confirm_payment", { p_order: o.id, p_ok: false, p_note: t }, "Payment rejected"); }));
      }
      if (s === "delivered") { var dv = (o.order_events || []).filter(function (e) { return e.status === "delivered"; })[0]; row.insertAdjacentHTML("beforeend", '<div class="smallnote">Buyer confirmed receiving the order' + (dv ? " on " + new Date(dv.at).toLocaleDateString() : "") + ".</div>"); }
      if (s === "delivered") row.appendChild(btn("Release payout", "", function () { if (confirm("Send the payout to the seller?")) act("admin_release", { p_order: o.id }, "Payout released"); }));
      if (s === "disputed") {
        row.appendChild(btn("Refund buyer", "light", function () { if (confirm("Refund the buyer?")) act("admin_resolve", { p_order: o.id, p_refund: true }, "Refunded"); }));
        row.appendChild(btn("Pay seller", "", function () { if (confirm("Close the dispute and pay the seller?")) act("admin_resolve", { p_order: o.id, p_refund: false }, "Seller paid"); }));
      }
    }
    return d;
  }

  async function list() {
    if (!(await who())) return say("Sign in to see your orders.");
    openModal("My orders", '<div id="ordBox"><p class="smallnote">Loading...</p></div>');
    var box = D.getElementById("ordBox");
    if (window.sabaBookings) { var bk = D.createElement("div"); box.parentNode.insertBefore(bk, box); window.sabaBookings(bk); }
    var r = await sb.from("orders").select("id,code,buyer_id,seller_id,status,total,ship_name,ship_phone,ship_address,pay_ref,pay_proof,track_note,payout_ref,created_at,order_items(name,price,qty),order_events(status,note,at)").order("created_at", { ascending: false }).limit(60);
    if (r.error) { box.textContent = r.error.message; return; }
    var a = r.data || [];
    if (!a.length) { box.innerHTML = '<p class="smallnote">No orders yet.</p>'; return; }
    box.innerHTML = ""; a.forEach(function (o) { box.appendChild(card(o)); });
  }

  function place() {
    var s = D.querySelector(".search"), i = s && s.querySelector("input"), st = fab.style;
    if (s && i) {
      if (fab.parentNode !== s) {
        s.style.display = "flex"; s.style.alignItems = "center"; s.style.gap = "8px";
        i.style.flex = "1 1 auto"; i.style.minWidth = "0";
        s.appendChild(fab);
      }
      var h = i.offsetHeight || 40;
      Object.assign(st, { position: "static", left: "", bottom: "", zIndex: "", flex: "none", height: h + "px", padding: "0 14px", border: "1px solid #e8a3b8", borderRadius: Math.round(h / 2) + "px", background: "#f4c2d0", color: "#5a2338", font: "600 13px system-ui", cursor: "pointer", whiteSpace: "nowrap" });
    } else {
      if (fab.parentNode !== D.body) D.body.appendChild(fab);
      Object.assign(st, { position: "fixed", left: "14px", bottom: "14px", zIndex: "9000", height: "", padding: "10px 16px", border: "1px solid #e8a3b8", borderRadius: "22px", background: "#f4c2d0", color: "#5a2338", font: "600 14px system-ui", cursor: "pointer", flex: "none" });
    }
  }
  async function badge() {
    var u = null; try { u = await who(); } catch (e) {}
    if (!u) { if (fab) fab.style.display = "none"; return; }
    if (!fab) {
      fab = D.createElement("button");
      
      fab.onclick = list;
    }
    place(); fab.style.display = "";
    var r = await sb.from("orders").select("buyer_id,seller_id,status").limit(200), n = 0;
    (r.data || []).forEach(function (o) {
      var s = o.status;
      if (o.buyer_id === u && (s === "pending_payment" || s === "shipped")) n++;
      else if (o.seller_id === u && s === "paid_held") n++;
      else if (admin && (s === "payment_review" || s === "delivered" || s === "disputed")) n++;
    });
    if (window.sabaBookingCount) { try { n += await window.sabaBookingCount(); } catch (e) {} }
    fab.textContent = n ? "Orders (" + n + ")" : "Orders";
  }
  window.addEventListener("resize", function () { if (fab) place(); });
  setTimeout(badge, 3000);
  setInterval(function () { if (!D.hidden) badge(); }, 30000);
})();

/* autoTrack: automatic tracking number */
(function () {
  var realPrompt = window.prompt;
  window.prompt = function (msg, def) {
    if (/^Tracking note/i.test(String(msg || ""))) {
      if (!confirm("Mark this order as shipped?")) return null;
      var id = "";
      try {
        var a = new Uint8Array(4); crypto.getRandomValues(a);
        id = Array.prototype.map.call(a, function (x) { return ("0" + x.toString(16)).slice(-2); }).join("").toUpperCase();
      } catch (e) { id = Date.now().toString(36).toUpperCase(); }
      return "TRK-" + id + " · shipped " + new Date().toLocaleDateString();
    }
    return realPrompt.apply(this, arguments);
  };
})();
