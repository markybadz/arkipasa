// Engine for the random-number question templates in generators.js: shared helpers, the template list,
// and flush(), which turns each new template into PER_TEMPLATE fresh questions and adds them to QUESTIONS.
// Templates are registered with GEN.add(id, subject, area, topic, syl, make, level).
(function () {
  const PER_TEMPLATE = 8;
  const SRC = "Random practice (new numbers each session)";
  const rnd = (a, b, step = 1) => { const n = Math.round((b - a) / step); return +(a + step * Math.floor(Math.random() * (n + 1))).toFixed(6); };
  const pickOne = (arr) => arr[Math.floor(Math.random() * arr.length)];
  const f = (x, d = 2) => Number(x).toLocaleString("en-US", { minimumFractionDigits: d, maximumFractionDigits: d });
  const unit = (u) => (!u ? "" : ["%", "°", "″"].includes(u) ? u : " " + u);
  const rad = (deg) => (deg * Math.PI) / 180, deg = (r) => (r * 180) / Math.PI;
  const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  // Numeric choices: correct answer plus distractors from likely mistakes; pads with scaled values if any collide.
  function num(ans, wrongs, d = 2, u = "") {
    const fm = (v) => f(v, d) + unit(u);
    const A = fm(ans), seen = new Set([A]), out = [];
    for (const w of wrongs) { if (!isFinite(w) || w === 0 && ans !== 0 && out.length > 1) continue; const s = fm(w); if (!seen.has(s)) { seen.add(s); out.push(s); } if (out.length === 3) break; }
    const fac = [0.8, 1.25, 1.5, 0.6, 1.75, 2, 0.5, 1.1, 0.9, 3];
    for (let k = 0; out.length < 3 && k < 50; k++) { const s = fm(ans * fac[k % fac.length] + Math.floor(k / fac.length)); if (!seen.has(s)) { seen.add(s); out.push(s); } }
    return text(A, out);
  }
  function text(A, wrongs) { const ch = shuffle([A, ...wrongs.slice(0, 3)]); return { choices: ch, answer: ch.indexOf(A) }; }
  const PA = (i, n) => (1 - Math.pow(1 + i, -n)) / i;
  const fact = (n) => (n <= 1 ? 1 : n * fact(n - 1));
  const UB = "UBMT", AD = "ADSP", SC = "Structural Conceptualization", EST = "Construction Methods & Estimating", ELA = "Electrical, Lighting & Acoustics", BC = "Building Code (PD 1096)";
  const T = [];
  let built = 0;
  const add = (id, subject, area, topic, syl, make, level) => T.push({ id, subject, area, topic, syl, make, level });
  // Fix templates that return a peso amount: prefix the choices.
  function build(t) {
    let g = null;
    for (let tries = 0; !g && tries < 20; tries++) g = t.make();
    if (g.unitPrefix) { g.choices = g.choices.map((c) => g.unitPrefix + c); delete g.unitPrefix; }
    return g;
  }
  const makeGeneratedQuestion = (t, k) => ({ id: `gen-${t.id}-${k}`, subject: t.subject, area: t.area, topic: t.topic, syl: t.syl, srcType: SRC, difficulty: t.difficulty, generated: true, ...build(t) });
  // Build questions for every template added since the last flush.
  function flush(levels) {
    for (; built < T.length; built++) {
      const t = T[built];
      t.difficulty = t.level || (levels && levels.easy.split(" ").includes(t.id) ? "easy" : levels && levels.hard.split(" ").includes(t.id) ? "hard" : "medium");
      if (!window.QUESTIONS) continue;
      for (let k = 1; k <= PER_TEMPLATE; k++) { try { window.QUESTIONS.push(makeGeneratedQuestion(t, k)); } catch (e) { console.warn("generator failed", t.id, e); } }
    }
  }
  window.GENERATORS = T;
  window.makeGeneratedQuestion = makeGeneratedQuestion;
  window.GEN = { add, flush, h: { rnd, pickOne, f, unit, rad, deg, shuffle, num, text, PA, fact, UB, AD, SC, EST, ELA, BC } };
})();
