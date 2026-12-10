// POST /api/unlock  { code, device }  ->  { token }
// Checks an unlock code (own AP-… code or Gumroad license key), counts the phone against the
// code's device limit, and returns a token the phone uses to download the full version.
import { json, preflight, isOwnFormat, checkOwnCode, checkGumroad, makeToken, codeId, getRecord, putRecord, maxDevices } from "../../server/lib.js";

export const onRequestOptions = preflight;

export async function onRequestPost({ request, env }) {
  if (!env.CODE_SECRET) return json({ error: "The unlock server is not set up yet (CODE_SECRET missing)." }, 500);
  let body;
  try { body = await request.json(); } catch (_) { return json({ error: "Bad request." }, 400); }
  const code = String(body.code || "").trim();
  const device = String(body.device || "").slice(0, 64);
  if (!code || !device) return json({ error: "Enter your code." }, 400);

  let kind;
  if (isOwnFormat(code)) {
    if (!(await checkOwnCode(env.CODE_SECRET, code))) return json({ error: "That code is not valid. Check for typos." }, 403);
    kind = "own";
  } else {
    const g = await checkGumroad(env.GUMROAD_PRODUCT_ID, code);
    if (!g.ok) {
      const msg = { refunded: "This purchase was refunded.", ended: "This subscription has ended.", "gumroad-unreachable": "Could not reach Gumroad. Try again in a minute." }[g.reason];
      return json({ error: msg || "That code is not valid. Check for typos." }, g.reason === "gumroad-unreachable" ? 503 : 403);
    }
    kind = "gumroad";
  }

  const id = await codeId(code);
  const rec = (await getRecord(env, id)) || { kind, created: Date.now(), devices: [] };
  if (rec.revoked) return json({ error: "This code has been turned off. Contact the seller." }, 403);
  if (!rec.devices.some((x) => x.d === device)) {
    if (env.UNLOCKS && rec.devices.length >= maxDevices(env)) {
      return json({ error: `This code is already used on ${rec.devices.length} phones, the limit. Contact the seller to move it.` }, 403);
    }
    rec.devices.push({ d: device, t: Date.now() });
    await putRecord(env, id, rec);
  }
  const token = await makeToken(env.CODE_SECRET, { k: id, d: device, t: Date.now() });
  return json({ token });
}
