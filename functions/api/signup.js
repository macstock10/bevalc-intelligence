// Signup capture for bevalcintel.com (Cloudflare Pages Function).
// POST /api/signup   {email, name?, business?, type?, source}  -> saves to the LEADS KV namespace
// GET  /api/signup?key=<LEADS_EXPORT_KEY>                      -> downloads every lead as CSV
// Needs two settings in Cloudflare Pages > Settings > Functions / Variables:
//   KV namespace binding  LEADS            (any KV namespace you create)
//   Secret               LEADS_EXPORT_KEY  (a long random string you keep private)

const FIELDS = ["at", "email", "name", "business", "type", "source", "page", "country"];
const EMAIL_RE = /^[^\s@]{1,64}@[^\s@]{1,190}\.[^\s@]{2,24}$/;
const json = (body, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } });
const clip = (v, n) => String(v || "").replace(/[\r\n\t]+/g, " ").trim().slice(0, n);

export async function onRequestPost({ request, env }) {
  if (!env.LEADS) return json({ ok: false, error: "storage not configured" }, 503);
  let data;
  try { data = await request.json(); } catch { return json({ ok: false, error: "bad request" }, 400); }
  if (data.company_url) return json({ ok: true }); // honeypot: pretend success
  const email = clip(data.email, 254).toLowerCase();
  if (!EMAIL_RE.test(email)) return json({ ok: false, error: "invalid email" }, 400);

  const lead = {
    at: new Date().toISOString(),
    email,
    name: clip(data.name, 80),
    business: clip(data.business, 120),
    type: clip(data.type, 60),
    source: clip(data.source, 60) || "site",
    page: clip(request.headers.get("Referer"), 200),
    country: clip(request.cf && request.cf.country, 4),
  };
  // One key per email per source, so repeat signups update rather than duplicate.
  await env.LEADS.put(`lead:${lead.source}:${email}`, JSON.stringify(lead));
  return json({ ok: true });
}

export async function onRequestGet({ request, env }) {
  const key = new URL(request.url).searchParams.get("key") || "";
  if (!env.LEADS || !env.LEADS_EXPORT_KEY || key !== env.LEADS_EXPORT_KEY) return new Response("Not found", { status: 404 });
  const rows = [];
  let cursor;
  do {
    const page = await env.LEADS.list({ prefix: "lead:", cursor });
    for (const k of page.keys) {
      const v = await env.LEADS.get(k.name, "json");
      if (v) rows.push(v);
    }
    cursor = page.list_complete ? undefined : page.cursor;
  } while (cursor);
  rows.sort((a, b) => (a.at < b.at ? 1 : -1));
  const esc = (s) => `"${String(s ?? "").replace(/"/g, '""')}"`;
  const csv = [FIELDS.join(","), ...rows.map((r) => FIELDS.map((f) => esc(r[f])).join(","))].join("\n");
  return new Response(csv, {
    headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": 'attachment; filename="bevalc-signups.csv"', "Cache-Control": "no-store" },
  });
}
