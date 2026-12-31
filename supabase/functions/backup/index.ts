// Read-only door for the Google Drive backup. Every call needs the key an admin created in Settings.
import { createClient } from "npm:@supabase/supabase-js@2";

const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
const reply = (body: unknown, status = 200) => Response.json(body, { status, headers: { "Cache-Control": "no-store" } });

Deno.serve(async (request) => {
  if (request.method !== "POST") return reply({ error: "POST only" }, 405);
  const { key, action, paths } = await request.json().catch(() => ({}));
  if (typeof key !== "string" || key.length !== 64) return reply({ error: "Wrong key" }, 401);

  const { data: allowed, error } = await db.rpc("backup_check", { given_key: key, finished: action === "finished" });
  if (error) { console.error(error); return reply({ error: "Try again later" }, 500); }
  if (!allowed) return reply({ error: "Wrong key" }, 401);

  if (action === "finished") return reply({ ok: true });
  if (action === "data") {
    const { data, error } = await db.rpc("backup_export");
    if (error) { console.error(error); return reply({ error: "Could not read the data" }, 500); }
    return reply(data);
  }
  if (action === "links" && Array.isArray(paths) && paths.length > 0 && paths.length <= 100) {
    const { data, error } = await db.storage.from("files").createSignedUrls(paths, 900);
    if (error) { console.error(error); return reply({ error: "Could not read the files" }, 500); }
    return reply(data.map(({ path, signedUrl }) => ({ path, url: signedUrl })));
  }
  return reply({ error: "Unknown action" }, 400);
});
