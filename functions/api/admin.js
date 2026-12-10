// POST /api/admin  { password, action, ... }  for the /admin page.
//   make   { count, note }  -> { codes }        new AP-… codes to sell by GCash / Maya
//   check  { code }         -> { record }       is it valid, which phones use it
//   revoke { code }                             turn a code off (refunds, leaks)
//   reset  { code }                             clear its phones so the buyer can move to a new phone
import { json, preflight, safeEqual, makeCode, checkOwnCode, isOwnFormat, codeId, getRecord, putRecord, maxDevices } from "../../server/lib.js";

export const onRequestOptions = preflight;

export async function onRequestPost({ request, env }) {
  if (!env.CODE_SECRET || !env.ADMIN_PASSWORD) return json({ error: "Set CODE_SECRET and ADMIN_PASSWORD in Cloudflare first." }, 500);
  let b;
  try { b = await request.json(); } catch (_) { return json({ error: "Bad request." }, 400); }
  if (!safeEqual(b.password || "", env.ADMIN_PASSWORD)) {
    await new Promise((r) => setTimeout(r, 800)); // slow down guessing
    return json({ error: "Wrong password." }, 401);
  }
  const kv = !!env.UNLOCKS;
  if (b.action === "make") {
    const n = Math.min(200, Math.max(1, parseInt(b.count, 10) || 1));
    const note = String(b.note || "").slice(0, 200);
    const codes = [];
    for (let i = 0; i < n; i++) {
      const code = await makeCode(env.CODE_SECRET);
      codes.push(code);
      await putRecord(env, await codeId(code), { kind: "own", note, created: Date.now(), devices: [] });
    }
    return json({ codes, kv, maxDevices: maxDevices(env) });
  }
  const code = String(b.code || "").trim();
  if (!code) return json({ error: "Enter a code." }, 400);
  const id = await codeId(code);
  const valid = isOwnFormat(code) ? await checkOwnCode(env.CODE_SECRET, code) : null; // null = Gumroad key, checked at unlock
  const rec = await getRecord(env, id);
  if (b.action === "check") return json({ valid, record: rec, kv, maxDevices: maxDevices(env) });
  if (!kv) return json({ error: "Revoking and resetting need the UNLOCKS KV binding." }, 400);
  if (b.action === "revoke" || b.action === "restore") {
    const r = rec || { kind: isOwnFormat(code) ? "own" : "gumroad", created: Date.now(), devices: [] };
    r.revoked = b.action === "revoke";
    await putRecord(env, id, r);
    return json({ ok: true, record: r });
  }
  if (b.action === "reset") {
    if (!rec) return json({ error: "This code has not been used yet." }, 404);
    rec.devices = [];
    await putRecord(env, id, rec);
    return json({ ok: true, record: rec });
  }
  return json({ error: "Unknown action." }, 400);
}
