/* Pushes supabase-schema.sql to your Supabase database from the terminal.
   Usage:  node push-schema.js
           node push-schema.js --admin you@example.com   (makes that account admin) */
const fs = require("fs"), path = require("path"), { Client } = require("pg");
function env() {
  if (process.env.DATABASE_URL) return process.env.DATABASE_URL;
  try {
    const m = fs.readFileSync(path.join(__dirname, ".env"), "utf8").match(/^DATABASE_URL=(.+)$/m);
    if (m) return m[1].trim().replace(/^["']|["']$/g, "");
  } catch (e) {}
  return "";
}
(async () => {
  const url = env();
  if (!url) { console.error("Missing DATABASE_URL. Copy .env.example to .env and fill it in."); process.exit(1); }
  const c = new Client({ connectionString: url, ssl: { rejectUnauthorized: false } });
  await c.connect();
  const i = process.argv.indexOf("--admin");
  if (i > -1 && process.argv[i + 1]) {
    const r = await c.query("update public.profiles set role = 'admin' where email = $1", [process.argv[i + 1]]);
    console.log(r.rowCount ? "Admin set for " + process.argv[i + 1] : "No account with that email. Sign up on the site first.");
  } else {
    await c.query(fs.readFileSync(path.join(__dirname, "supabase-schema.sql"), "utf8"));
    console.log("Schema pushed to Supabase.");
  }
  await c.end();
})().catch(e => { console.error("Failed: " + e.message); process.exit(1); });
