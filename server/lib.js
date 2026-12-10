// Shared code for the Cloudflare Pages Functions in functions/api/.
//
// Settings (Cloudflare dashboard > the Pages project > Settings > Variables and Secrets):
//   CODE_SECRET        long random text. Signs the unlock codes and the phone tokens. Never share it.
//   ADMIN_PASSWORD     password for the /admin page where you make codes.
//   GUMROAD_PRODUCT_ID optional. The Gumroad product id, so Gumroad license keys work as codes.
//   MAX_DEVICES        optional, default 3. How many phones one code can unlock.
// Binding (Settings > Bindings > KV namespace):
//   UNLOCKS            KV namespace. Remembers which phones used each code, and revoked codes.
//                      Without it codes still work, but with no phone limit and no revoking.

const enc = new TextEncoder();
// No 0/O, 1/I: easy to read out over chat.
export const ALPHABET = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";

export function json(data, status = 200, extra = {}) {
  return new Response(JSON.stringify(data), { status, headers: { "Content-Type": "application/json", ...CORS, ...extra } });
}
// The Android app runs from its own origin, so the API allows any origin. Access is by token, not cookies.
export const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization",
  "Cache-Control": "no-store",
};
export const preflight = () => new Response(null, { status: 204, headers: CORS });

const b64url = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const fromB64url = (s) => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));

async function hmac(secret, msg) {
  const key = await crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return new Uint8Array(await crypto.subtle.sign("HMAC", key, enc.encode(msg)));
}
export async function sha256hex(s) {
  const d = new Uint8Array(await crypto.subtle.digest("SHA-256", enc.encode(s)));
  return [...d].map((b) => b.toString(16).padStart(2, "0")).join("");
}
export function safeEqual(a, b) {
  a = String(a); b = String(b);
  let diff = a.length ^ b.length;
  for (let i = 0; i < Math.max(a.length, b.length); i++) diff |= (a.charCodeAt(i) || 0) ^ (b.charCodeAt(i) || 0);
  return diff === 0;
}
const toAlpha = (bytes, n) => { let s = ""; for (let i = 0; i < n; i++) s += ALPHABET[bytes[i] % 32]; return s; };

// ---------- own codes (sold by GCash / Maya) ----------
// AP-XXXX-XXXX-XXXX-XXXX: 10 random characters + 6 characters of signature.
export function normalizeCode(code) {
  return String(code || "").toUpperCase().replace(/[\s-]/g, "");
}
export function isOwnFormat(code) {
  const c = normalizeCode(code);
  return /^AP[23456789A-HJ-NP-Z]{16}$/.test(c);
}
export async function makeCode(secret) {
  const rand = toAlpha(crypto.getRandomValues(new Uint8Array(10)), 10);
  const sig = toAlpha(await hmac(secret, "code:" + rand), 6);
  const body = rand + sig;
  return "AP-" + body.match(/.{4}/g).join("-");
}
export async function checkOwnCode(secret, code) {
  const c = normalizeCode(code);
  if (!/^AP[23456789A-HJ-NP-Z]{16}$/.test(c)) return false;
  const rand = c.slice(2, 12), sig = c.slice(12);
  return safeEqual(toAlpha(await hmac(secret, "code:" + rand), 6), sig);
}

// ---------- Gumroad license keys ----------
export async function checkGumroad(productId, key, fetchFn = fetch) {
  if (!productId) return { ok: false, reason: "not-configured" };
  const body = new URLSearchParams({ product_id: productId, license_key: String(key).trim(), increment_uses_count: "false" });
  let r;
  try { r = await fetchFn("https://api.gumroad.com/v2/licenses/verify", { method: "POST", body }); }
  catch (_) { return { ok: false, reason: "gumroad-unreachable" }; }
  const d = await r.json().catch(() => ({}));
  if (!d.success) return { ok: false, reason: "invalid" };
  const p = d.purchase || {};
  if (p.refunded || p.chargebacked || p.disputed) return { ok: false, reason: "refunded" };
  if (p.subscription_ended_at || p.subscription_cancelled_at || p.subscription_failed_at) return { ok: false, reason: "ended" };
  return { ok: true, email: p.email || "" };
}

// ---------- tokens kept on the phone ----------
// v1.<payload>.<signature>; payload = { k: code id, d: device id, t: issued (ms) }
export async function makeToken(secret, payload) {
  const p = b64url(enc.encode(JSON.stringify(payload)));
  return `v1.${p}.${b64url(await hmac(secret, "token:" + p))}`;
}
export async function readToken(secret, token) {
  const m = /^v1\.([\w-]+)\.([\w-]+)$/.exec(String(token || ""));
  if (!m) return null;
  if (!safeEqual(b64url(await hmac(secret, "token:" + m[1])), m[2])) return null;
  try { return JSON.parse(new TextDecoder().decode(fromB64url(m[1]))); } catch (_) { return null; }
}
export const codeId = async (code) => (await sha256hex("ark-code:" + normalizeCode(code))).slice(0, 24);

// ---------- KV records ----------
// code:<id> = { kind, note, created, devices: [{ d, t }], revoked }
export async function getRecord(env, id) {
  if (!env.UNLOCKS) return null;
  return (await env.UNLOCKS.get("code:" + id, "json")) || null;
}
export async function putRecord(env, id, rec) {
  if (env.UNLOCKS) await env.UNLOCKS.put("code:" + id, JSON.stringify(rec));
}
export const maxDevices = (env) => Math.max(1, parseInt(env.MAX_DEVICES || "3", 10) || 3);
