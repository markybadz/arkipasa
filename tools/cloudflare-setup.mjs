// Sets up Cloudflare for the deploy workflow, so nothing has to be clicked in the Cloudflare dashboard:
//   1. creates the Pages project (first run only) and finds its address (https://<name>.pages.dev),
//   2. creates the KV namespace "ark-unlocks" and binds it to the project as UNLOCKS,
//   3. sets the server secrets: CODE_SECRET (made once, at random, and never changed after),
//      ADMIN_PASSWORD (from the GitHub secret), GUMROAD_PRODUCT_ID and MAX_DEVICES (from repo variables).
// Writes SITE_URL to $GITHUB_ENV for the build when the repo variable SITE_URL is not set.
//
// Env: CLOUDFLARE_API_TOKEN, CLOUDFLARE_ACCOUNT_ID, PROJECT, ADMIN_PASSWORD, GUMROAD_PRODUCT_ID, MAX_DEVICES, SITE_URL
// The API token needs: Account > Cloudflare Pages > Edit, and Account > Workers KV Storage > Edit.
import fs from "node:fs";
import crypto from "node:crypto";

const { CLOUDFLARE_API_TOKEN: TOKEN, CLOUDFLARE_ACCOUNT_ID: ACCOUNT, PROJECT = "arkipasa" } = process.env;
const API = `https://api.cloudflare.com/client/v4/accounts/${ACCOUNT}`;
const env = (k) => (process.env[k] || "").trim();

async function cf(method, path, body) {
  const r = await fetch(API + path, {
    method,
    headers: { Authorization: `Bearer ${TOKEN}`, "Content-Type": "application/json" },
    body: body ? JSON.stringify(body) : undefined,
  });
  const d = await r.json().catch(() => ({}));
  return { status: r.status, ok: r.ok && d.success !== false, result: d.result, errors: d.errors || [] };
}
const fail = (what, res) => {
  const msg = res.errors.map((e) => `${e.code}: ${e.message}`).join("; ") || `HTTP ${res.status}`;
  if (res.status === 403 || res.status === 401) console.log(`::error::${what} was refused (${msg}). Check that the API token has Cloudflare Pages: Edit and Workers KV Storage: Edit.`);
  else console.log(`::error::${what} failed: ${msg}`);
  process.exit(1);
};

// 1. Pages project
let p = await cf("GET", `/pages/projects/${PROJECT}`);
if (p.status === 404) {
  console.log(`Creating Pages project ${PROJECT}`);
  p = await cf("POST", `/pages/projects`, { name: PROJECT, production_branch: "main" });
  if (!p.ok) fail("Creating the Pages project", p);
} else if (!p.ok) fail("Reading the Pages project", p);
const site = `https://${p.result.subdomain}`;
console.log(`Site address: ${site}`);

// 2. KV namespace
const TITLE = "ark-unlocks";
const list = await cf("GET", `/storage/kv/namespaces?per_page=100`);
if (!list.ok) fail("Listing KV namespaces", list);
let ns = (list.result || []).find((n) => n.title === TITLE);
if (!ns) {
  console.log(`Creating KV namespace ${TITLE}`);
  const c = await cf("POST", `/storage/kv/namespaces`, { title: TITLE });
  if (!c.ok) fail("Creating the KV namespace", c);
  ns = c.result;
}

// 3. Binding and secrets (only the keys sent here change; others stay as they are)
const prod = (p.result.deployment_configs && p.result.deployment_configs.production) || {};
const have = prod.env_vars || {};
const vars = {};
if (!have.CODE_SECRET) {
  console.log("Making CODE_SECRET (first run only)");
  vars.CODE_SECRET = { type: "secret_text", value: crypto.randomBytes(32).toString("base64url") };
}
if (env("ADMIN_PASSWORD")) vars.ADMIN_PASSWORD = { type: "secret_text", value: env("ADMIN_PASSWORD") };
else if (!have.ADMIN_PASSWORD) console.log("::warning::GitHub secret ADMIN_PASSWORD is not set, so the seller page (/admin/) won't work yet.");
if (env("GUMROAD_PRODUCT_ID")) vars.GUMROAD_PRODUCT_ID = { type: "plain_text", value: env("GUMROAD_PRODUCT_ID") };
if (env("MAX_DEVICES")) vars.MAX_DEVICES = { type: "plain_text", value: env("MAX_DEVICES") };
const production = { kv_namespaces: { UNLOCKS: { namespace_id: ns.id } }, env_vars: vars };
if (!prod.compatibility_date) production.compatibility_date = "2026-01-01";
const u = await cf("PATCH", `/pages/projects/${PROJECT}`, { deployment_configs: { production } });
if (!u.ok) fail("Saving the project settings", u);
console.log(`KV bound as UNLOCKS; settings saved: ${Object.keys(vars).join(", ") || "(no changes to secrets)"}`);

if (process.env.GITHUB_ENV && !env("SITE_URL")) fs.appendFileSync(process.env.GITHUB_ENV, `SITE_URL=${site}\n`);
if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, `Site: ${env("SITE_URL") || site}\n\nSeller page: ${env("SITE_URL") || site}/admin/\n`);
