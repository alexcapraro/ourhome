// Supabase Edge Function: capture
// Receives a link from the iPhone "Add to House" Shortcut and drops it into the Inbox.
// Deploy with JWT verification OFF (the Shortcut authenticates with a capture code instead).
// Body: { "token": "...", "url": "https://...", "title": "optional", "note": "optional" }
import { createClient } from "jsr:@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });

async function sha256hex(s: string) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
  return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, "0")).join("");
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: cors });
  if (req.method !== "POST") return json({ error: "POST only" }, 405);

  let body: Record<string, string> = {};
  try { body = await req.json(); } catch { return json({ error: "Send JSON" }, 400); }
  const token = String(body.token || "").trim();
  if (!token) return json({ error: "Missing capture code" }, 401);

  // Pull the first link out of whatever the Shortcut sent (URL, text or both).
  const raw = [body.url, body.title, body.note].filter(Boolean).join(" ");
  const url = (raw.match(/https?:\/\/[^\s]+/i) || [""])[0];
  const title = String(body.title || "").replace(url, "").trim();
  const note = String(body.note || "").replace(url, "").trim();
  if (!url && !title && !note) return json({ error: "Nothing to add" }, 400);

  const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
  const { data: tok, error: tErr } = await sb.from("capture_tokens")
    .select("id, household_id, user_id")
    .eq("token_hash", await sha256hex(token))
    .is("revoked_at", null).is("deleted_at", null)
    .maybeSingle();
  if (tErr) return json({ error: tErr.message }, 500);
  if (!tok) return json({ error: "That capture code isn't valid. Create a new one in Settings." }, 401);

  let host = "";
  try { host = new URL(url).hostname.replace(/^www\./, ""); } catch { /* no url */ }
  const { error } = await sb.from("tasks").insert({
    household_id: tok.household_id,
    created_by: tok.user_id,
    title: (title || note || (host ? host + " link" : "Shared item")).slice(0, 200),
    type: "diy",
    status: "todo",
    in_inbox: true,
    notes: [url, title && note ? note : ""].filter(Boolean).join("\n") || null,
  });
  if (error) return json({ error: error.message }, 500);
  await sb.from("capture_tokens").update({ last_used_at: new Date().toISOString() }).eq("id", tok.id);
  return json({ ok: true, message: "Added to the House inbox" });
});
