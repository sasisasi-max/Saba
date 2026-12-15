import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const TOKEN = Deno.env.get("BOT_TOKEN")!;
const SECRET = Deno.env.get("WEBHOOK_SECRET")!;
const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);

async function say(chat_id: number, text: string, reply_markup?: unknown) {
  await fetch(`https://api.telegram.org/bot${TOKEN}/sendMessage`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ chat_id, text, reply_markup }),
  });
}

Deno.serve(async (req) => {
  if (req.headers.get("x-telegram-bot-api-secret-token") !== SECRET) return new Response("no", { status: 401 });
  const u = await req.json().catch(() => null);
  const m = u?.message;
  if (!m) return new Response("ok");
  const chat = m.chat.id, from = m.from.id;

  if (typeof m.text === "string" && m.text.startsWith("/start")) {
    const code = m.text.split(" ")[1]?.trim();
    if (!code) { await say(chat, "Open the verify link from the Saba page."); return new Response("ok"); }
    const { data } = await db.rpc("tg_link", { p_code: code, p_tg: from });
    if (data) {
      await say(chat, "Verified. You can go back to the page. Optional: share your phone number.", {
        keyboard: [[{ text: "Share phone", request_contact: true }]],
        resize_keyboard: true, one_time_keyboard: true,
      });
    } else {
      await say(chat, "This link is invalid or already used. Request a new one on the page.");
    }
  } else if (m.contact && m.contact.user_id === from) {
    await db.rpc("tg_phone", { p_tg: from, p_phone: m.contact.phone_number });
    await say(chat, "Phone saved. Thank you.", { remove_keyboard: true });
  }
  return new Response("ok");
});
