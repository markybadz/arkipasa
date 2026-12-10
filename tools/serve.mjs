// Local test server: serves dist/ like Cloudflare Pages and runs functions/api/* with a memory KV.
//   node tools/build.mjs && node tools/serve.mjs   ->  http://localhost:8788  (admin password: admin)
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const DIST = path.join(ROOT, "dist");
const PORT = +process.env.PORT || 8788;
const mem = new Map();
const env = {
  CODE_SECRET: process.env.CODE_SECRET || "local-test-secret",
  ADMIN_PASSWORD: process.env.ADMIN_PASSWORD || "admin",
  MAX_DEVICES: process.env.MAX_DEVICES || "3",
  UNLOCKS: { get: async (k, t) => (mem.has(k) ? (t === "json" ? JSON.parse(mem.get(k)) : mem.get(k)) : null), put: async (k, v) => void mem.set(k, v) },
};
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".png": "image/png", ".webmanifest": "application/manifest+json", ".mobileconfig": "application/x-apple-aspen-config" };

http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://localhost:${PORT}`);
  if (url.pathname.startsWith("/api/")) {
    const mod = await import(pathToFileURL(path.join(ROOT, "functions", url.pathname + ".js")).href).catch(() => null);
    const handler = mod && (mod["onRequest" + req.method[0] + req.method.slice(1).toLowerCase()] || mod.onRequest);
    if (!handler) { res.writeHead(404); return res.end("not found"); }
    const body = ["GET", "HEAD"].includes(req.method) ? undefined : await new Promise((r) => { const c = []; req.on("data", (d) => c.push(d)); req.on("end", () => r(Buffer.concat(c))); });
    const out = await handler({ request: new Request(url, { method: req.method, headers: req.headers, body }), env });
    res.writeHead(out.status, Object.fromEntries(out.headers));
    return res.end(Buffer.from(await out.arrayBuffer()));
  }
  let p = path.join(DIST, decodeURIComponent(url.pathname));
  if (!p.startsWith(DIST)) { res.writeHead(403); return res.end(); }
  if (fs.existsSync(p) && fs.statSync(p).isDirectory()) p = path.join(p, "index.html");
  if (!fs.existsSync(p)) { res.writeHead(404); return res.end("not found"); }
  res.writeHead(200, { "Content-Type": TYPES[path.extname(p)] || "application/octet-stream" });
  fs.createReadStream(p).pipe(res);
}).listen(PORT, () => console.log(`http://localhost:${PORT}  (admin password: ${env.ADMIN_PASSWORD})`));
