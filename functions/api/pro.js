// GET /api/pro   (Authorization: Bearer <token>)  ->  the full-version bundle (JavaScript)
// The paid questions are built into this function by tools/build.mjs and are never a public file.
import bundle, { PRO_VERSION } from "../../build/pro-bundle.mjs";
import { json, preflight, readToken, getRecord, CORS } from "../../server/lib.js";

export const onRequestOptions = preflight;

export async function onRequestGet({ request, env }) {
  if (!env.CODE_SECRET) return json({ error: "The unlock server is not set up yet." }, 500);
  const auth = request.headers.get("Authorization") || "";
  const tok = await readToken(env.CODE_SECRET, auth.replace(/^Bearer\s+/i, ""));
  if (!tok) return json({ error: "Not unlocked." }, 401);
  const rec = await getRecord(env, tok.k);
  if (rec && (rec.revoked || (rec.devices && !rec.devices.some((x) => x.d === tok.d)))) {
    return json({ error: "This code has been turned off or moved to another phone." }, 403);
  }
  return new Response(bundle, { headers: { ...CORS, "Content-Type": "application/javascript; charset=utf-8", "X-Pro-Version": PRO_VERSION, "Access-Control-Expose-Headers": "X-Pro-Version" } });
}
