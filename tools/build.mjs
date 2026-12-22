// Builds the public site into dist/ and the paid bundle into build/pro-bundle.mjs.
//
//   node tools/build.mjs
//
// dist/ holds only the FREE content plus the app itself. It is what Cloudflare Pages serves as static
// files and what goes into the Android APK, so anything in it can be copied by anyone.
// build/pro-bundle.mjs holds the PAID questions and templates as a string. Only the Pages Function
// /api/pro imports it, and it sends it only to phones with a valid unlock token.
//
// Settings come from environment variables (GitHub repo variables in the deploy workflow):
//   SITE_URL          e.g. https://arkipasa.pages.dev  (used by the Android app to reach the server)
//   BUY_GUMROAD_URL   link to the Gumroad product page (optional)
//   BUY_FACEBOOK_URL  link to the Facebook page for GCash / Maya orders (optional)
//   PRICE_TEXT        e.g. "₱499, one-time" (optional)
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const DIST = path.join(ROOT, "dist");
const BUILD = path.join(ROOT, "build");
const read = (p) => fs.readFileSync(path.join(ROOT, p), "utf8");

// ---------- what is free ----------
// Free: the original starter set (ids mste-*, hge-*, psad-*) plus every third Easy item of the
// board-style syllabus set in each area, and a handful of Easy random-number templates.
// Everything else, including all Hard items, every board-type problem and every new question
// added later, is paid unless it is listed here.
const FREE_FIXED = (q, i) => /^[abc]-/.test(q.id) && (q.difficulty || "medium") === "easy" && i % 3 === 0;
const FREE_TEMPLATES = new Set("maca gfa ramp occload scale slope udl chb tank tr".split(" "));

// ---------- load everything ----------
const ctx = { window: { QUESTIONS: [] }, console };
ctx.self = ctx.window;
vm.createContext(ctx);
for (const f of ["data/questions.js", "data/questions-web.js"]) vm.runInContext(read(f), ctx, { filename: f });
const SUBJECTS = ctx.window.SUBJECTS;
const fixed = ctx.window.QUESTIONS.slice();
ctx.window.QUESTIONS = null; // templates only, no generated questions
for (const f of ["data/gen-engine.js", "data/generators.js"]) vm.runInContext(read(f), ctx, { filename: f });
const templates = ctx.window.GENERATORS;

const ids = new Set();
for (const q of fixed) { if (ids.has(q.id)) throw new Error("duplicate id " + q.id); ids.add(q.id); }

// Every third easy w-item per area, in id order.
const counter = {};
const freeFixed = [], proFixed = [];
for (const q of fixed) {
  const key = (q.area || q.topic.split(" – ")[0]) + "|" + q.subject;
  let i = 0;
  if (/^w-/.test(q.id) && (q.difficulty || "medium") === "easy") { i = counter[key] = (counter[key] ?? -1) + 1; }
  (FREE_FIXED(q, i) && (q.difficulty || "medium") !== "hard" ? freeFixed : proFixed).push(q);
}
const freeT = templates.filter((t) => FREE_TEMPLATES.has(t.id) && t.difficulty !== "hard");
const proT = templates.filter((t) => !freeT.includes(t));
for (const id of FREE_TEMPLATES) if (!templates.some((t) => t.id === id)) throw new Error("unknown free template " + id);

// Templates are re-emitted from their own source text; helpers come from GEN.h at runtime.
const HELPERS = "rnd, pickOne, f, unit, rad, deg, shuffle, num, text, PA, fact, UB, AD, SC, EST, ELA, BC";
const emitTemplates = (list) => `(function () {
  const { ${HELPERS} } = window.GEN.h;
  const add = window.GEN.add;
${list.map((t) => `  add(${[t.id, t.subject, t.area, t.topic, t.syl].map((s) => JSON.stringify(s)).join(", ")}, ${t.make.toString()}, ${JSON.stringify(t.difficulty)});`).join("\n")}
  window.GEN.flush();
})();
`;
const emitQuestions = (list) => list.map((q) => "  " + JSON.stringify(q)).join(",\n");

// ---------- dist/ ----------
fs.rmSync(DIST, { recursive: true, force: true });
fs.mkdirSync(path.join(DIST, "data"), { recursive: true });
const COPY = ["index.html", "app.js", "styles.css", "sw.js", "version.js", "manifest.webmanifest", "icons", "install", "privacy", "admin",
  "data/gen-engine.js", "data/notes.js", "data/diagrams.js", "data/notes-view.js", "data/studio.js", "data/donate.js", "data/pro-loader.js", "assets/donate", "_headers"];
for (const p of COPY) if (fs.existsSync(path.join(ROOT, p))) fs.cpSync(path.join(ROOT, p), path.join(DIST, p), { recursive: true });

fs.writeFileSync(path.join(DIST, "data/questions.js"),
  `// Free question set (built by tools/build.mjs). The full bank is unlocked with a code.\n` +
  `window.SUBJECTS = ${JSON.stringify(SUBJECTS)};\nwindow.QUESTIONS = [\n${emitQuestions(freeFixed)}\n];\n`);
fs.writeFileSync(path.join(DIST, "data/questions-web.js"), "// Merged into questions.js by the build.\n");
fs.writeFileSync(path.join(DIST, "data/generators.js"), "// Free random-number templates (built by tools/build.mjs).\n" + emitTemplates(freeT));

const env = (k) => (process.env[k] || "").trim();
const counts = { fixed: proFixed.length, templates: proT.length, freeFixed: freeFixed.length, freeTemplates: freeT.length };
fs.writeFileSync(path.join(DIST, "config.js"), `// Written by tools/build.mjs from the deploy settings.
self.FULL_BUILD = false;
self.SITE_URL = ${JSON.stringify(env("SITE_URL").replace(/\/+$/, ""))};
self.BUY_GUMROAD_URL = ${JSON.stringify(env("BUY_GUMROAD_URL"))};
self.BUY_FACEBOOK_URL = ${JSON.stringify(env("BUY_FACEBOOK_URL"))};
self.PRICE_TEXT = ${JSON.stringify(env("PRICE_TEXT"))};
self.PRO_COUNTS = ${JSON.stringify(counts)};
self.STORE_BUILD = false;
`);

// The install page links the APK on this site (all-free mode links GitHub Releases instead).
const inst = path.join(DIST, "install/index.html");
if (fs.existsSync(inst)) fs.writeFileSync(inst, fs.readFileSync(inst, "utf8").replace(/https:\/\/github\.com\/markybadz\/arkipasa\/releases\/latest\/download\/ArkiPasa\.apk/g, "ArkiPasa.apk"));

// The iPhone profile opens the site, so point it at the live address.
const mc = path.join(DIST, "install/ArkiPasa-iOS.mobileconfig");
if (env("SITE_URL") && fs.existsSync(mc)) {
  fs.writeFileSync(mc, fs.readFileSync(mc, "utf8").replace(/https:\/\/markybadz\.github\.io\/arkipasa\/?/g, env("SITE_URL").replace(/\/+$/, "") + "/"));
}

// ---------- paid bundle (server only) ----------
const version = (read("version.js").match(/APP_VERSION\s*=\s*"([^"]+)"/) || [])[1] || "0";
const bundle = `// ArkiPasa full version, v${version}\nwindow.QUESTIONS.push(\n${emitQuestions(proFixed)}\n);\n${emitTemplates(proT)}`;
// Check the bundle runs on top of the free build before shipping it.
const check = { window: { QUESTIONS: [] }, console };
check.self = check.window;
vm.createContext(check);
for (const f of ["data/questions.js", "data/gen-engine.js", "data/generators.js"]) vm.runInContext(fs.readFileSync(path.join(DIST, f), "utf8"), check);
const freeCount = check.window.QUESTIONS.length;
vm.runInContext(bundle, check);
const fullCount = check.window.QUESTIONS.length;
if (check.window.GENERATORS.length !== templates.length) throw new Error("template count mismatch");

fs.mkdirSync(BUILD, { recursive: true });
fs.writeFileSync(path.join(BUILD, "pro-bundle.mjs"),
  `// Generated by tools/build.mjs. Not served as a file: only /api/pro sends it, after checking the token.\n` +
  `export const PRO_VERSION = ${JSON.stringify(version)};\nexport default ${JSON.stringify(bundle)};\n`);

console.log(`Free: ${freeFixed.length} fixed + ${freeT.length} templates (${freeCount} questions per load)`);
console.log(`Paid: ${proFixed.length} fixed + ${proT.length} templates (${fullCount} questions per load when unlocked)`);
