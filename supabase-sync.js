/* SABA <-> Supabase. Loaded after the main page script. It keeps the design and swaps the demo storage for the real database. */
const SUPABASE_URL = "https://dzdrtnvxcezlauaoxpll.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_jUwuKnqvwD8naDO-_SpTBA_4mRcGUUg"; /* anon key only. NEVER the service_role key */
const sb = supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
const ADMIN_PANELS = ["pending", "approved", "rejected", "sellers", "reports", "suspicious"];
let isAdmin = false, myId = null;

/* max 4 photos per post */
document.addEventListener("change", e => {
  if (e.target && e.target.name === "photos" && e.target.files.length > 5) {
    toast("Maximum 5 photos per post."); e.target.value = "";
  }
});

function applyRole() {
  document.querySelectorAll("[data-panel]").forEach(b => {
    if (ADMIN_PANELS.indexOf(b.dataset.panel) > -1) b.style.display = isAdmin ? "" : "none";
  });
}

async function loadAll() {
  const { data: { session } } = await sb.auth.getSession();
  if (session) {
    myId = session.user.id;
    const { data: pr } = await sb.from("profiles").select("*").eq("id", myId).single();
    user = { name: (pr && pr.full_name) || "", email: (pr && pr.email) || session.user.email, phone: (pr && pr.phone) || "" };
    isAdmin = !!pr && pr.role === "admin";
  } else { myId = null; user = null; isAdmin = false; }
  const { data, error } = await sb.from("listings").select("*").order("created_at", { ascending: false });
  if (error) { toast(SUPABASE_ANON_KEY.indexOf("PASTE") === 0 ? "Demo mode: paste your Supabase anon key in supabase-sync.js" : "Could not load listings: " + error.message); applyRole(); render(); return; }
  products = data.map(r => ({
    id: Number(r.id), name: r.name, cat: r.category, price: Number(r.price),
    img: r.photos[0], imgs: r.photos, tag: "SELLER LISTING", seller: r.seller_name || "Seller",
    owner: r.seller_id === myId ? user.email : r.seller_id, status: r.status, desc: r.description, avatar: r.seller_avatar || "", delivery: !!r.delivery, dfee: Number(r.delivery_fee) || 0, addr: r.seller_address || "", store: r.store_no || "", lat: r.seller_lat, lng: r.seller_lng, phone: r.seller_phone || ""
  })).concat(seed);
  applyRole(); render();
}

async function pullAdmin() {
  if (!myId) return;
  const pay = await sb.from("payments").select("*, profiles(full_name, phone)").order("created_at", { ascending: false });
  payments = await Promise.all((pay.data || []).map(async x => {
    let proof = "";
    if (x.status === "pending") {
      const sg = await sb.storage.from("payment-proofs").createSignedUrl(x.proof_path, 3600);
      proof = (sg.data && sg.data.signedUrl) || "";
    }
    return { id: String(x.id), pid: Number(x.listing_id), owner: x.seller_id,
      seller: (x.profiles && x.profiles.full_name) || "", phone: (x.profiles && x.profiles.phone) || "",
      txn: x.txn_number, proof: proof, amount: Number(x.amount), status: x.status,
      date: new Date(x.created_at).toLocaleDateString() };
  }));
  if (isAdmin) {
    const ac = await sb.from("profiles").select("*").order("created_at", { ascending: false });
    accounts = (ac.data || []).map(p => ({ id: p.id, name: p.full_name || "", email: p.email || "", phone: p.phone || "", suspended: p.suspended }));
    const rp = await sb.from("reports").select("*, profiles(email)").order("created_at", { ascending: false });
    reports = (rp.data || []).map(r => ({ id: r.id, pid: Number(r.listing_id), by: (r.profiles && r.profiles.email) || "guest", date: new Date(r.created_at).toLocaleDateString() }));
  }
}

/* dashboard: refresh real data first, then draw with the existing panels */
const _dash = dash; let dashTok = 0;
dash = async function (panel) { const t = ++dashTok; await pullAdmin(); if (t === dashTok) _dash(panel); };

/* account: real email + password sign in */
function accountModal(message = "") {
  openModal("Your SABA account", `${message ? `<p class="smallnote">${esc(message)}</p>` : ""}
  ${user ? `<p>Signed in as <b>${esc(user.email)}</b></p>
    <form id="phoneForm"><div class="label">Phone number</div><input class="field" name="phone" value="${esc(user.phone)}" placeholder="09..." required><button class="btn">Save phone number</button></form>
    <div class="label" style="margin-top:12px">Profile picture</div><div style="display:flex;align-items:center;gap:12px"><img id="avPrev" alt="" style="width:56px;height:56px;border-radius:50%;object-fit:cover;background:#ddd"><input type="file" id="avFile" accept="image/*"></div>
    <button class="btn light" id="outBtn" style="margin-top:12px">Sign out</button>`
  : `<form id="authForm"><div class="label">Your name (new accounts)</div><input class="field" name="name" placeholder="Full name">
    <div class="label">Phone number (new accounts)</div><input class="field" name="phone" placeholder="09...">
    <div class="label">Email address</div><input class="field" name="email" type="email" required placeholder="you@example.com">
    <div class="label">Password (8 or more characters)</div><input class="field" name="password" type="password" minlength="8" required>
    <div style="display:flex;gap:8px;margin-top:12px"><button class="btn">Create account</button><button type="button" class="btn light" id="signinBtn">Sign in</button></div></form>`}
  <button class="btn light" style="margin-top:12px" onclick="closeModal();showDashboard()">Open seller tools</button>`);
  if (user) {
    $("outBtn").onclick = async () => { await sb.auth.signOut(); closeModal(); await loadAll(); toast("Signed out"); };
    const av = $("avFile");
    if (av) {
      sb.from("profiles").select("avatar_url").eq("id", myId).single().then(function (r) { if (r.data && r.data.avatar_url) $("avPrev").src = r.data.avatar_url; });
      av.onchange = async function () {
        const file = av.files[0]; if (!file) return;
        try {
          const blob = await (await fetch(await shrink(file, 400))).blob();
          const path = myId + "/avatar-" + Date.now() + ".jpg";
          const up = await sb.storage.from("avatars").upload(path, blob, { contentType: "image/jpeg" });
          if (up.error) throw up.error;
          const url = sb.storage.from("avatars").getPublicUrl(path).data.publicUrl;
          const u2 = await sb.from("profiles").update({ avatar_url: url }).eq("id", myId);
          if (u2.error) throw u2.error;
          $("avPrev").src = url; toast("Profile picture saved"); await loadAll();
        } catch (err) { toast(err.message || "Could not save the picture."); }
      };
    }
    $("phoneForm").onsubmit = async e => {
      e.preventDefault();
      const r = await sb.from("profiles").update({ phone: new FormData(e.target).get("phone") }).eq("id", myId);
      if (r.error) { toast(r.error.message); return; }
      closeModal(); await loadAll(); toast("Phone number saved");
    };
  } else {
    $("authForm").onsubmit = async e => {
      e.preventDefault(); const f = new FormData(e.target);
      const r = await sb.auth.signUp({ email: f.get("email"), password: f.get("password"),
        options: { data: { full_name: f.get("name"), phone: f.get("phone") } } });
      if (r.error) { toast(r.error.message); return; }
      if (!r.data.session) { toast("Check your email to confirm your account, then sign in."); return; }
      await tgGate(); closeModal(); await loadAll(); toast("Welcome to SABA");
    };
    $("signinBtn").onclick = async () => {
      const f = new FormData($("authForm"));
      const r = await sb.auth.signInWithPassword({ email: f.get("email"), password: f.get("password") });
      if (r.error) { toast(r.error.message); return; }
      await tgGate(); closeModal(); await loadAll(); toast("Signed in");
    };
  }
}

/* Telegram verification gate */
async function tgGate() {
  try {
    const me = await sb.auth.getUser();
    if (!me.data || !me.data.user) return false;
    const r = await sb.from("tg_verify").select("verified_at").maybeSingle();
    if (r.data && r.data.verified_at) return true;
    const st = await sb.rpc("tg_start");
    if (st.error || !st.data) { toast(st.error ? st.error.message : "Could not start verification."); return false; }
    const url = "https://t.me/sasisaba_bot?start=" + st.data;
    const web = "https://web.telegram.org/k/?tgaddr=" + encodeURIComponent("tg://resolve?domain=sasisaba_bot&start=" + st.data);
    return await new Promise(function (res) {
      const box = document.createElement("div");
      box.style.cssText = "position:fixed;inset:0;background:rgba(0,0,0,.6);z-index:9999;display:flex;align-items:center;justify-content:center;padding:20px";
      box.innerHTML = "<div style=\"background:#fff;color:#111;border-radius:14px;padding:24px;max-width:340px;text-align:center;font:16px system-ui\"><h3 style=\"margin:0 0 8px\">Verify with Telegram</h3><p style=\"margin:0 0 16px\">Open the bot and press Start to confirm your account.</p><a href=\"" + url + "\" target=\"_blank\" style=\"display:block;padding:12px;background:#229ED9;color:#fff;border-radius:8px;text-decoration:none\">Open Telegram bot</a><a href=\"" + web + "\" target=\"_blank\" style=\"display:block;margin-top:8px;padding:10px;border:1px solid #229ED9;color:#229ED9;border-radius:8px;text-decoration:none\">Open in Telegram Web</a><p style=\"margin:10px 0 0;font-size:12px;opacity:.7\">Or send this message to the bot:<br><b>/start " + st.data + "</b></p><p style=\"margin:14px 0 6px;font-size:13px;opacity:.7\">Waiting for verification...</p><button type=\"button\" id=\"tgLater\" style=\"background:none;border:0;color:#555;text-decoration:underline;font-size:13px\">Later</button></div>";
      document.body.appendChild(box);
      const done = function (ok) { clearInterval(t); box.remove(); res(ok); };
      const t = setInterval(async function () {
        const v = await sb.from("tg_verify").select("verified_at").maybeSingle();
        if (v.data && v.data.verified_at) { toast("Telegram verified"); done(true); }
      }, 3000);
      box.querySelector("#tgLater").onclick = function () { done(false); };
    });
  } catch (e) { return false; }
}

/* seller: create listing (up to 5 photos), then pay */

async function submitListing(e) {
  e.preventDefault();
  if (!user) { accountModal("Create an account or sign in to sell."); return; }
  if (!user.phone) { accountModal("Add your phone number to start selling."); return; }
  if (!(await tgGate())) { toast("Verify with Telegram to sell."); return; }
  const f = new FormData(e.target), files = f.getAll("photos").filter(x => x && x.size);
  if (!files.length || files.length > 5) { toast("Upload 1 to 5 photos."); return; }
  try {
    const urls = [];
    for (const file of files) {
      const blob = await (await fetch(await shrink(file, 1600, .88))).blob();
      const path = myId + "/" + Date.now() + "-" + Math.random().toString(36).slice(2) + ".jpg";
      const up = await sb.storage.from("listing-photos").upload(path, blob, { contentType: "image/jpeg" });
      if (up.error) throw up.error;
      urls.push(sb.storage.from("listing-photos").getPublicUrl(path).data.publicUrl);
    }
    const ins = await sb.from("listings").insert({ seller_id: myId, name: f.get("name"), category: f.get("cat"),
      price: Number(f.get("price")), description: f.get("desc"), photos: urls, delivery: f.get("delivery") === "yes", delivery_fee: f.get("delivery") === "yes" ? Math.max(0, Number(f.get("dfee")) || 0) : 0, seller_address: (f.get("addr") || "").trim() || null, store_no: (f.get("store") || "").trim() || null, seller_lat: f.get("lat") ? Number(f.get("lat")) : null, seller_lng: f.get("lng") ? Number(f.get("lng")) : null }).select().single();
    if (ins.error) throw ins.error;
    await loadAll(); payModal(Number(ins.data.id));
  } catch (err) { toast(err.message || "Could not save the listing."); }
}

/* seller: show payment details, take transaction number and proof */
async function payModal(pid) {
  const p = products.find(x => x.id === pid); if (!p) return;
  const st = await sb.from("app_settings").select("value").eq("key", "listing_fee").single();
  const fee = Number((st.data && st.data.value) || FEE);
  openModal("Pay to publish", `<p class="smallnote">Listing: <b>${esc(p.name)}</b></p>
  <div class="plan-card featured"><div class="eyebrow">AMOUNT TO PAY</div><h2>${money(fee)}</h2>
  <p>Send exactly this amount to either account, then enter the transaction number and upload your payment proof.</p>
  <p><b>Telebirr:</b> ${PAY.telebirr}<br><b>CBE Birr:</b> ${PAY.cbe}</p></div>
  <form id="payForm"><div class="label">Paid with</div><select class="field" name="method"><option value="telebirr">Telebirr</option><option value="cbe_birr">CBE Birr</option></select>
  <div class="label">Transaction number</div><input class="field" name="txn" required minlength="4">
  <div class="label">Payment proof (screenshot)</div><input class="field" name="proof" type="file" accept="image/*" required>
  <p class="smallnote">Your listing stays private until SABA checks your payment and approves it.</p><button class="btn">Submit for verification</button></form>`);
  $("payForm").onsubmit = async e => {
    e.preventDefault(); const f = new FormData(e.target);
    try {
      const blob = await (await fetch(await shrink(f.get("proof"), 1000))).blob();
      const path = myId + "/" + Date.now() + ".jpg";
      const up = await sb.storage.from("payment-proofs").upload(path, blob, { contentType: "image/jpeg" });
      if (up.error) throw up.error;
      const r = await sb.rpc("submit_payment", { p_listing: pid, p_method: f.get("method"), p_txn: String(f.get("txn")).trim(), p_proof_path: path });
      if (r.error) throw r.error;
      closeModal(); await loadAll(); showDashboard(); dash("myproducts");
      toast("Submitted. Waiting for SABA to verify your payment.");
    } catch (err) { toast(err.message || "Could not submit the payment."); }
  };
}

/* admin actions (the database refuses them for anyone who is not admin) */
async function payDecision(id, ok) {
  const r = await sb.rpc("review_payment", { p_payment: Number(id), p_approve: ok });
  if (r.error) { toast(r.error.message); return; }
  await loadAll(); dash("pending");
  toast(ok ? "Payment approved. Listing is now public." : "Payment rejected. Listing stays private.");
}
async function setListing(id, st) {
  const r = await sb.rpc("set_listing_status", { p_listing: id, p_status: st });
  if (r.error) toast(r.error.message);
  await loadAll(); dash(curPanel);
}
async function toggleSeller(i) {
  const a = accounts[i];
  const r = await sb.rpc("set_seller_suspended", { p_user: a.id, p_suspended: !a.suspended });
  if (r.error) toast(r.error.message);
  await loadAll(); dash("sellers");
}
async function reportListing(id) {
  if (!myId) { accountModal("Sign in to report a listing."); return; }
  const r = await sb.from("reports").insert({ listing_id: id, reporter_id: myId });
  toast(r.error ? r.error.message : "Report sent to SABA");
}
async function dismissReport(id) { await sb.from("reports").delete().eq("id", id); dash("reports"); }

sb.auth.onAuthStateChange(ev => { if (ev === "SIGNED_IN" || ev === "SIGNED_OUT") loadAll(); });
loadAll();
