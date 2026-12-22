(() => {
  "use strict";

  const QUESTIONS = window.QUESTIONS || [];
  const SUBJECTS = window.SUBJECTS || {};
  const STORE_KEY = "arkipasa-v1";
  const PASSING = 70; // PRC passing general average, in percent
  const LETTERS = ["A", "B", "C", "D", "E"];
  const app = document.getElementById("app");
  const IS_APK = !!(window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform());
  // The website talks to its own server; the Android app uses the site address from config.js.
  const SITE = IS_APK ? (self.SITE_URL || "") : "";
  const API = SITE + "/api";
  // All-free mode (no SITE_URL): the APK lives in GitHub Releases. Paid mode: on the Cloudflare site.
  const RELEASES_API = "https://api.github.com/repos/markybadz/arkipasa/releases/latest";
  const APK_URL = self.SITE_URL ? self.SITE_URL + "/install/ArkiPasa.apk" : "https://github.com/markybadz/arkipasa/releases/latest/download/ArkiPasa.apk";
  // Full version: unlocked on this phone (data/pro-loader.js) or running from the repo with every question.
  const PRO = window.PRO || { active: true, full: true };
  const isPro = () => PRO.active;
  const LOCK = "🔒";
  const SUBJ_ICON = { HTPP: "🏛️", UBMT: "🏗️", ADSP: "📐" };
  const icon = (c) => (SUBJ_ICON[c] ? `<span class="subj-icon" aria-hidden="true">${SUBJ_ICON[c]}</span>` : "");
  // Everything unlocked (all-free build): no Unlock button in the menu.
  if (PRO.full) { const nu = document.getElementById("navUnlock"); if (nu) nu.remove(); }
  // Google Play build (config.js STORE_BUILD = true, set by the deploy workflow for the .aab only):
  // Play updates the app itself and does not allow in-app donation links outside Play billing,
  // so the APK update check and the Donate screen are left out.
  const STORE_BUILD = !!self.STORE_BUILD;
  if (STORE_BUILD) document.querySelectorAll('[data-go="donate"]').forEach((el) => el.remove());

  // ---------- storage ----------
  function load() {
    try {
      const s = JSON.parse(localStorage.getItem(STORE_KEY));
      if (s && s.attempts && s.sessions) { s.weekly = s.weekly || {}; s.daily = s.daily || {}; s.board = s.board || {}; s.quest = s.quest || null; s.saved = s.saved || {}; s.prefs = s.prefs || {}; return s; }
    } catch (_) { /* ignore */ }
    return { attempts: {}, sessions: [], weekly: {}, daily: {}, board: {}, quest: null, saved: {}, prefs: {} };
  }
  function save() { localStorage.setItem(STORE_KEY, JSON.stringify(store)); }
  let store = load();
  // Theme: "system" (default), "light" or "dark". Applied on the <html> element.
  function applyTheme() {
    const t = store.prefs.theme;
    if (t === "light" || t === "dark") document.documentElement.setAttribute("data-theme", t); else document.documentElement.removeAttribute("data-theme");
  }
  applyTheme();

  // In-progress session, saved after every tap so it survives the phone closing the app.
  const QUIZ_KEY = "arkipasa-quiz";
  const BY_ID = new Map(QUESTIONS.map((q) => [q.id, q]));
  function saveQuiz() {
    if (!quiz) return;
    try {
      localStorage.setItem(QUIZ_KEY, JSON.stringify(Object.assign({}, quiz, {
        items: quiz.items.map((it) => ({ id: it.q.id, gq: it.q.generated ? it.q : undefined, order: it.order, picked: it.picked, checked: !!it.checked, flag: !!it.flag, recorded: !!it.recorded })),
      })));
    } catch (_) { /* storage full: ignore */ }
  }
  function loadQuiz() {
    try {
      const s = JSON.parse(localStorage.getItem(QUIZ_KEY));
      if (!s || !Array.isArray(s.items)) return null;
      // Random-number questions change on every load, so a saved session keeps its own copy of them.
      s.items = s.items.filter((it) => it.gq || BY_ID.has(it.id)).map((it) => Object.assign({}, it, { q: it.gq || BY_ID.get(it.id) }));
      if (!s.items.length) return null;
      s.i = Math.min(s.i || 0, s.items.length - 1);
      return s;
    } catch (_) { return null; }
  }
  const clearQuiz = () => localStorage.removeItem(QUIZ_KEY);

  // ---------- helpers ----------
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  function shuffle(a) {
    const arr = a.slice();
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  }
  const fmtTime = (sec) => `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, "0")}`;
  const pct = (a, b) => (b ? Math.round((a / b) * 100) : 0);
  // ---------- weekly challenge ----------
  const WEEKLY_PER_SUBJECT = 5; // 3 subjects -> 15 items on the All track
  const WEEKLY_MIN_PER_ITEM = 2;
  function isoWeek(d = new Date()) {
    const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
    const day = t.getUTCDay() || 7;
    t.setUTCDate(t.getUTCDate() + 4 - day);
    const y = t.getUTCFullYear();
    const w = Math.ceil(((t - Date.UTC(y, 0, 1)) / 86400000 + 1) / 7);
    return { year: y, week: w, key: `${y}-W${String(w).padStart(2, "0")}` };
  }
  function prevWeekKey(key) {
    const [y, w] = key.split("-W").map(Number);
    // Monday of ISO week w, minus 7 days
    const jan4 = new Date(Date.UTC(y, 0, 4));
    const mon = new Date(jan4); mon.setUTCDate(jan4.getUTCDate() - ((jan4.getUTCDay() || 7) - 1) + (w - 1) * 7 - 7);
    return isoWeek(new Date(mon.getUTCFullYear(), mon.getUTCMonth(), mon.getUTCDate())).key;
  }
  function seededRandom(seedStr) {
    let h = 1779033703 ^ seedStr.length;
    for (let i = 0; i < seedStr.length; i++) { h = Math.imul(h ^ seedStr.charCodeAt(i), 3432918353); h = (h << 13) | (h >>> 19); }
    let a = h >>> 0;
    return () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }
  // Tracks: "ALL" (5 per subject) or one subject (10 items), each at Easy / Medium / Hard.
  // Saved under "<week>[:<SUBJ>]@<diff>". Old records without "@diff" count as medium.
  const WEEKLY_SUBJECT_ITEMS = 10;
  const DIFFS = { easy: ["Easy", 1], medium: ["Medium", 1.5], hard: ["Hard", 2] };
  const DIFF_FALLBACK = { easy: ["medium", "hard"], medium: ["easy", "hard"], hard: ["medium", "easy"] };
  const diffOf = (q) => (DIFFS[q.difficulty] ? q.difficulty : "medium");
  let weeklyTrack = "ALL";
  let weeklyDiff = "medium";
  const trackKey = (weekKey, track) => (track === "ALL" ? weekKey : `${weekKey}:${track}`);
  const recKey = (weekKey, track, diff) => `${trackKey(weekKey, track)}@${diff}`;
  function parseKey(k) {
    const [wt, diff] = k.split("@");
    const [week, track] = wt.split(":");
    return { week, track: track || "ALL", diff: diff || "medium" };
  }
  const getRec = (weekKey, track, diff) =>
    store.weekly[recKey(weekKey, track, diff)] || (diff === "medium" ? store.weekly[trackKey(weekKey, track)] : undefined);
  const trackDoneInWeek = (weekKey, track) => Object.keys(DIFFS).some((d) => getRec(weekKey, track, d));
  function shuffledPool(sub, rnd) {
    const pool = QUESTIONS.filter((q) => q.subject === sub && !q.generated).sort((a, b) => (a.id < b.id ? -1 : 1));
    for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [pool[i], pool[j]] = [pool[j], pool[i]]; }
    return pool;
  }
  // Take n items of the chosen difficulty; if a subject runs short, top up from the nearest difficulty.
  function pickByDiff(pool, diff, n) {
    const out = pool.filter((q) => diffOf(q) === diff).slice(0, n);
    for (const d of DIFF_FALLBACK[diff]) { if (out.length >= n) break; out.push(...pool.filter((q) => diffOf(q) === d).slice(0, n - out.length)); }
    return out;
  }
  function weeklyQuestions(weekKey, track = "ALL", diff = "medium") {
    const rnd = seededRandom("ark-weekly-" + recKey(weekKey, track, diff));
    if (track !== "ALL") return pickByDiff(shuffledPool(track, rnd), diff, WEEKLY_SUBJECT_ITEMS);
    const pick = [];
    Object.keys(SUBJECTS).forEach((sub) => pick.push(...pickByDiff(shuffledPool(sub, rnd), diff, WEEKLY_PER_SUBJECT)));
    return pick;
  }
  function weeklyStreak(track = "ALL") {
    let key = isoWeek().key;
    if (!trackDoneInWeek(key, track)) key = prevWeekKey(key); // this week not done yet: streak can still continue
    let n = 0;
    while (trackDoneInWeek(key, track)) { n++; key = prevWeekKey(key); }
    return n;
  }
  function startWeekly() {
    const wk = isoWeek();
    startSession(weeklyQuestions(wk.key, weeklyTrack, weeklyDiff), "exam", WEEKLY_MIN_PER_ITEM,
      { weekly: recKey(wk.key, weeklyTrack, weeklyDiff), weeklyTrack, weeklyDiff });
  }

  // ---------- daily lesson ----------
  // One NOTES card per day (rotating through the subjects) plus DAILY_ITEMS fixed questions on that topic.
  // Everyone on the same date and app version gets the same lesson. store.daily["YYYY-MM-DD"] = best result.
  const DAILY_ITEMS = 5;
  const NOTES = window.NOTES || [];
  const dayKey = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  const dayNum = (key) => { const [y, m, d] = key.split("-").map(Number); return Math.round(Date.UTC(y, m - 1, d) / 86400000); };
  const prevDayKey = (key) => { const [y, m, d] = key.split("-").map(Number); return dayKey(new Date(y, m - 1, d - 1)); };
  // Interleave the notes by subject so consecutive days change subject: A1, B1, C1, A2, B2, C2, ...
  const LESSONS = (() => {
    const by = Object.keys(SUBJECTS).map((s) => NOTES.filter((n) => n.subject === s));
    const out = [];
    for (let i = 0; i < Math.max(0, ...by.map((l) => l.length)); i++) by.forEach((l) => { if (l[i]) out.push(l[i]); });
    return out;
  })();
  function dailyLesson(key = dayKey()) {
    if (!LESSONS.length) return null;
    const n = LESSONS[((dayNum(key) % LESSONS.length) + LESSONS.length) % LESSONS.length];
    const rnd = seededRandom("ark-daily-" + key);
    const pool = QUESTIONS.filter((q) => q.subject === n.subject && !q.generated).sort((a, b) => (a.id < b.id ? -1 : 1));
    for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [pool[i], pool[j]] = [pool[j], pool[i]]; }
    let re = null; try { re = n.match ? new RegExp(n.match, "i") : null; } catch (_) { re = null; }
    const onTopic = pool.filter((q) => (re ? re.test(q.topic) : areaOf(q) === n.area));
    const sameArea = pool.filter((q) => !onTopic.includes(q) && areaOf(q) === n.area);
    const rest = pool.filter((q) => !onTopic.includes(q) && !sameArea.includes(q));
    return { key, note: n, questions: [...onTopic, ...sameArea, ...rest].slice(0, DAILY_ITEMS) };
  }
  function dailyStreak() {
    let key = dayKey();
    if (!store.daily[key]) key = prevDayKey(key); // today not done yet: the streak can still continue
    let n = 0;
    while (store.daily[key]) { n++; key = prevDayKey(key); }
    return n;
  }
  function startDaily() {
    const L = dailyLesson();
    if (L && L.questions.length) startSession(L.questions, "practice", 0, { daily: L.key });
  }
  const figure = (k) => (k && window.DIAGRAMS && window.DIAGRAMS[k] ? `<figure class="diagram">${window.DIAGRAMS[k]}</figure>` : "");
  function renderDaily() {
    stopTimer();
    const L = dailyLesson();
    if (!L) { app.innerHTML = "<p>No lessons yet.</p>"; return; }
    const n = L.note, done = store.daily[L.key], streak = dailyStreak();
    const days = []; for (let k = dayKey(), i = 0; i < 7; i++, k = prevDayKey(k)) days.unshift([k, store.daily[k]]);
    app.innerHTML = `
      <div class="card daily-hero">
        <div class="daily-top">
          <div>
            <div class="muted small">Daily lesson · ${new Date().toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" })}</div>
            <h2 style="margin:4px 0">${esc(n.topic)}</h2>
            <span class="tag">${n.subject}</span> <span class="tag">${esc(n.area)}</span>
          </div>
          <div class="streak-badge" title="Days in a row">🔥<strong>${streak}</strong><span class="small">day${streak === 1 ? "" : "s"}</span></div>
        </div>
        <div class="week-dots">${days.map(([k, r]) => `<span class="dot ${r ? "on" : ""} ${k === L.key ? "today" : ""}" title="${k}">${["S", "M", "T", "W", "T", "F", "S"][new Date(dayNum(k) * 86400000).getUTCDay()]}</span>`).join("")}</div>
      </div>
      <div class="card note-lesson">
        <h3 class="grp">1 · Read</h3>
        ${figure(n.fig)}
        <ul>${n.points.map((p) => `<li>${esc(p)}</li>`).join("")}</ul>
        ${n.formulas.length ? `<div class="formulas">${n.formulas.map((f) => `<div class="formula">${esc(f)}</div>`).join("")}</div>` : ""}
      </div>
      <div class="card">
        <h3 class="grp">2 · Exercise</h3>
        <p>${L.questions.length} questions on today's topic, with the answer and explanation after each one.</p>
        ${done ? `<p class="ok">✓ Done today: ${done.correct}/${done.total} (${pct(done.correct, done.total)}%). You can retake it for a better score.</p>` : ""}
        <button class="btn" id="dailyGo">${done ? "Retake exercise" : "Start exercise"}</button>
      </div>`;
    app.querySelector("#dailyGo").addEventListener("click", startDaily);
  }

  // ---------- board exam, per subject ----------
  // The ALE is taken as three separate subject exams. Each mock here covers one subject only,
  // spread evenly over that subject's topic areas. store.board[code] = { last, best, date } in percent.
  const BOARD = [
    { code: "HTPP", letter: "A", weight: 30, when: "Day 1 · 8:00 AM – 1:00 PM", tools: "No calculator" },
    { code: "UBMT", letter: "B", weight: 30, when: "Day 1 · 2:00 PM – 7:00 PM", tools: "No calculator" },
    { code: "ADSP", letter: "C", weight: 40, when: "Day 2 · 8:00 AM – 6:00 PM", tools: "Non-programmable calculator, scales, clean Rules VII & VIII",
      note: "The real Subject C is a design and drawing exam. This mock drills the code, site and computation knowledge you need for the plate." },
  ].filter((b) => SUBJECTS[b.code]);
  const BOARD_LENGTHS = { short: [25, "Short"], half: [50, "Half"], full: [100, "Full"] };
  const BOARD_MIN_PER_ITEM = 3; // 100 items in 5 hours, the length of a Subject A or B session
  let boardLen = "half";
  function boardQuestions(code, n) {
    const areas = (AREAS[code] || []).map(([a]) => shuffle(QUESTIONS.filter((q) => q.subject === code && areaOf(q) === a))).filter((l) => l.length);
    const out = [], seen = new Set();
    // Round-robin over the areas so every topic area shows up, like the real exam.
    for (let k = 0; out.length < n && areas.some((l) => l.length > k); k++) {
      areas.forEach((l) => { const q = l[k]; if (q && out.length < n && !seen.has(q.id)) { seen.add(q.id); out.push(q); } });
    }
    return shuffle(out);
  }
  function startBoard(code) {
    if (!isPro()) return go("unlock");
    const qs = boardQuestions(code, BOARD_LENGTHS[boardLen][0]);
    if (!qs.length) { alertBox("No questions for this subject yet."); return; }
    startSession(qs, "exam", BOARD_MIN_PER_ITEM, { board: code });
  }
  // Weighted general average from the latest mock of each subject (RA 9266: 70% average, no subject below 50%).
  function boardStanding() {
    const rows = BOARD.map((b) => [b, store.board[b.code]]);
    const done = rows.filter(([, r]) => r);
    if (done.length < rows.length) return { complete: false, missing: rows.filter(([, r]) => !r).map(([b]) => "Subject " + b.letter) };
    const avg = Math.round(rows.reduce((a, [b, r]) => a + r.last * b.weight, 0) / rows.reduce((a, [b]) => a + b.weight, 0) * 100) / 100;
    const low = rows.filter(([, r]) => r.last < 50).map(([b]) => "Subject " + b.letter);
    return { complete: true, avg, low, pass: avg >= PASSING && !low.length };
  }
  function renderBoard() {
    stopTimer();
    const st = boardStanding();
    const [n] = BOARD_LENGTHS[boardLen];
    app.innerHTML = `
      <h2>Board exam by subject</h2>
      <p class="sub">The ALE is three separate exams over two days. Take each subject on its own, then see your weighted average below.</p>
      <div class="chips">${Object.entries(BOARD_LENGTHS).map(([k, [m, label]]) => `<button class="chip ${k === boardLen ? "on" : ""}" data-blen="${k}">${label} · ${m} items · ${m * BOARD_MIN_PER_ITEM >= 60 ? (m * BOARD_MIN_PER_ITEM / 60) + " h" : m * BOARD_MIN_PER_ITEM + " min"}</button>`).join("")}</div>
      ${BOARD.map((b) => { const r = store.board[b.code]; const avail = QUESTIONS.filter((q) => q.subject === b.code).length; return `
        <div class="card board-card">
          <div class="board-letter">${b.letter}</div>
          <div class="board-body">
            <div class="muted small">Subject ${b.letter} · ${b.weight}% of the grade · ${b.when}</div>
            <strong>${icon(b.code)}${esc(SUBJECTS[b.code])}</strong>
            <div class="muted small">${esc(b.tools)}${b.note ? ` · ${esc(b.note)}` : ""}</div>
            <div class="muted small">${r ? `Last mock: <span class="${r.last >= PASSING ? "ok" : r.last < 50 ? "no" : ""}">${r.last}%</span> · best ${r.best}%` : "Not taken yet"} · ${Math.min(n, avail)} items from ${avail} in the bank</div>
          </div>
          <button class="btn" data-board="${b.code}">Start ${b.letter}</button>
        </div>`; }).join("")}
      <div class="card board-standing">
        <h3 class="grp">Board standing</h3>
        ${st.complete ? `
          <div class="score ${st.pass ? "pass" : "fail"}">${st.avg}%</div>
          <p>${BOARD.map((b) => `${b.letter}: ${store.board[b.code].last}% × ${b.weight}%`).join(" · ")}</p>
          <p class="${st.pass ? "ok" : "no"}">${st.pass ? "Passing: weighted average 70% or more and no subject below 50%."
            : st.avg < PASSING ? `Below the 70% weighted average.${st.low.length ? ` Also below 50% in ${st.low.join(", ")}.` : ""}` : `Average is fine, but ${st.low.join(", ")} is below 50%.`}</p>`
          : `<p class="muted">Take a mock of each subject to see your weighted average. Still to take: ${st.missing.join(", ")}.</p>`}
        <p class="muted small">Weights A 30%, B 30%, C 40%. Uses your latest mock of each subject (RA 9266, Sec. 15).</p>
      </div>`;
    app.querySelectorAll("[data-blen]").forEach((b) => b.addEventListener("click", () => { boardLen = b.dataset.blen; renderBoard(); }));
    app.querySelectorAll("[data-board]").forEach((b) => b.addEventListener("click", () => startBoard(b.dataset.board)));
  }

  // ---------- side quest: 90-day review plan ----------
  // Month 1 Foundation (every topic area once), Month 2 Strengthen (harder sets and weak spots),
  // Month 3 Simulation (mixed sets and board mocks). Every 7th day is a boss fight: a timed subject mock.
  // store.quest = { start: "YYYY-MM-DD", done: { [day]: { correct, total, date } } }
  const QUEST_DAYS = 90;
  const PHASES = [[1, "Month 1 · Foundation", "Go through every topic area once."], [31, "Month 2 · Strengthen", "Harder sets and your weak spots."], [61, "Month 3 · Simulation", "Mixed sets and timed board mocks."]];
  const phaseOf = (d) => PHASES.filter(([from]) => d >= from).pop();
  let questPlanCache = null;
  const questPlan = () => questPlanCache || (questPlanCache = (() => {
    const areas = []; Object.keys(SUBJECTS).forEach((c) => (AREAS[c] || []).forEach(([a]) => areas.push([c, a])));
    const codes = Object.keys(SUBJECTS); const plan = []; let ai = 0, boss = 0;
    for (let d = 1; d <= QUEST_DAYS; d++) {
      const L = (c) => (BOARD.find((b) => b.code === c) || {}).letter || c;
      if (d >= 88) { const c = codes[d - 88]; plan.push({ d, kind: "boss", code: c, n: 100, title: `Final boss: full Subject ${L(c)} mock` }); continue; }
      if (d % 7 === 0) { const c = codes[boss++ % codes.length]; const n = d <= 30 ? 25 : d <= 60 ? 50 : 100;
        plan.push({ d, kind: "boss", code: c, n, title: `Boss fight: Subject ${L(c)} mock (${n} items)` }); continue; }
      if (d <= 30) { const [c, a] = areas[ai++ % areas.length]; plan.push({ d, kind: "area", code: c, area: a, n: 15, diff: ["easy", "medium"], title: `Learn: ${a}` }); continue; }
      if (d <= 60) {
        if (d % 5 === 0) { plan.push({ d, kind: "weak", n: 20, title: "Weak spots: retry what you missed" }); continue; }
        const [c, a] = areas[ai++ % areas.length]; plan.push({ d, kind: "area", code: c, area: a, n: 25, diff: ["medium", "hard"], title: `Level up: ${a}` }); continue;
      }
      if (d % 3 === 0) { const c = codes[(d / 3) % codes.length]; plan.push({ d, kind: "subject", code: c, n: 40, title: `Drill: all of Subject ${L(c)} (40 items)` }); continue; }
      plan.push({ d, kind: "mixed", n: 30, title: "Mixed set: all subjects, medium and hard" });
    }
    return plan;
  })());
  const questDay = () => (store.quest ? Math.min(QUEST_DAYS, Math.max(1, dayNum(dayKey()) - dayNum(store.quest.start) + 1)) : 0);
  const questDoneCount = () => (store.quest ? Object.keys(store.quest.done).length : 0);
  function questQuestions(t) {
    const pick = (pool) => shuffle(pool).slice(0, t.n);
    if (t.kind === "boss") return boardQuestions(t.code, t.n);
    if (t.kind === "area") {
      const base = QUESTIONS.filter((q) => q.subject === t.code && areaOf(q) === t.area);
      const pref = base.filter((q) => t.diff.includes(diffOf(q)));
      const out = pick(pref); if (out.length < t.n) out.push(...pick(base.filter((q) => !out.includes(q))).slice(0, t.n - out.length));
      return out;
    }
    if (t.kind === "weak") { const m = new Set(missedIds()); const w = QUESTIONS.filter((q) => m.has(q.id)); const out = pick(w);
      if (out.length < t.n) out.push(...pick(QUESTIONS.filter((q) => diffOf(q) !== "easy" && !m.has(q.id))).slice(0, t.n - out.length)); return out; }
    if (t.kind === "subject") return pick(QUESTIONS.filter((q) => q.subject === t.code));
    return pick(QUESTIONS.filter((q) => diffOf(q) !== "easy"));
  }
  function startQuest(d) {
    const t = questPlan()[d - 1]; const qs = questQuestions(t);
    if (!qs.length) { alertBox("No questions for this quest yet."); return; }
    if (t.kind === "boss" && !isPro()) return go("unlock");
    startSession(qs, t.kind === "boss" ? "exam" : "practice", BOARD_MIN_PER_ITEM, t.kind === "boss" ? { quest: d, board: t.code } : { quest: d });
  }
  const questIcon = (t) => ({ boss: "🐉", area: "📜", weak: "🩹", subject: "⚔️", mixed: "🎲" }[t.kind]);
  function renderQuest() {
    stopTimer();
    if (!store.quest) {
      app.innerHTML = `
        <div class="card quest-hero">
          <div class="muted small">Side quest</div>
          <h2 style="margin:4px 0">🗺️ The 90-Day Board Exam Campaign</h2>
          <p>A three-month review plan with one quest a day. Each quest is a short set of questions, and every 7th day is a timed boss fight.</p>
          <ul>${PHASES.map(([from, n, why]) => `<li><strong>${n}</strong> (days ${from}–${from + 29}): ${why}</li>`).join("")}</ul>
          <p class="muted small">Quests earn 50 XP, plus 25 for 70% or more. Boss fights earn 150 XP. Missed days stay open, so you can catch up.</p>
          ${X_NEXT() ? `<p class="small">Tip: start about 90 days before your exam. ${esc(X_NEXT())}</p>` : ""}
          <button class="btn" id="qStart">Start the campaign today</button>
        </div>`;
      app.querySelector("#qStart").addEventListener("click", () => { store.quest = { start: dayKey(), done: {} }; save(); renderQuest(); });
      return;
    }
    const today = questDay(), done = store.quest.done, n = questDoneCount();
    const next = questPlan().find((t) => t.d <= today && !done[t.d]) || null;
    const ph = phaseOf(today);
    app.innerHTML = `
      <div class="card quest-hero">
        <div class="muted small">Side quest · started ${esc(store.quest.start)} · day ${today} of ${QUEST_DAYS}</div>
        <h2 style="margin:4px 0">🗺️ ${esc(ph[1])}</h2>
        <div class="progress xp"><div style="width:${Math.round(n / QUEST_DAYS * 100)}%"></div></div>
        <div class="muted small">${n}/${QUEST_DAYS} quests cleared${n === QUEST_DAYS ? " · Campaign complete! 🏆" : ""}</div>
      </div>
      ${next ? `<div class="card weekly quest-today">
        <div><div class="muted small">${next.d === today ? "Today's quest" : `Catch up · day ${next.d}`}</div>
          <strong>${questIcon(next)} ${esc(next.title)}</strong>
          <div class="muted small">${next.n} items${next.kind === "boss" ? ` · timed, ${next.n * BOARD_MIN_PER_ITEM} min` : ""} · +${next.kind === "boss" ? 150 : 50} XP</div></div>
        <button class="btn" data-quest="${next.d}">Start</button></div>`
        : `<div class="card"><p class="ok">✓ All quests up to today are cleared. Come back tomorrow.</p></div>`}
      ${PHASES.map(([from, name]) => `<details class="card quest-month" ${today >= from && today < from + 30 ? "open" : ""}>
        <summary><strong>${esc(name)}</strong> <span class="muted small">${questPlan().slice(from - 1, from + 29).filter((t) => done[t.d]).length}/30</span></summary>
        <div class="quest-grid">${questPlan().slice(from - 1, from + 29).map((t) => { const r = done[t.d], open = t.d <= today;
          return `<button class="quest-cell ${r ? "done" : ""} ${t.kind === "boss" ? "boss" : ""} ${open ? "" : "locked"}" ${open ? `data-quest="${t.d}"` : "disabled"} title="${esc(t.title)}">
            <span class="qd">Day ${t.d}</span><span class="qi">${r ? "✓" : open ? questIcon(t) : "🔒"}</span><span class="qt">${esc(t.title)}</span>${r ? `<span class="qs">${pct(r.correct, r.total)}%</span>` : ""}</button>`; }).join("")}</div>
      </details>`).join("")}
      <div class="actions"><button class="btn ghost" id="qReset">Restart the campaign</button></div>`;
    app.querySelectorAll("[data-quest]").forEach((b) => b.addEventListener("click", () => startQuest(+b.dataset.quest)));
    app.querySelector("#qReset").addEventListener("click", (e) => {
      if (e.target.dataset.confirm) { store.quest = null; save(); renderQuest(); }
      else { e.target.dataset.confirm = "1"; e.target.textContent = "Tap again to restart from day 1"; }
    });
  }
  function X_NEXT() {
    const X = window.EXAM_INFO || {}; const today = new Date(); today.setHours(0, 0, 0, 0);
    const nx = (X.next || []).map(([nm, d]) => { const [y, m, dd] = d.split("-").map(Number); return [nm, Math.round((new Date(y, m - 1, dd) - today) / 86400000)]; }).find(([, k]) => k >= 0);
    return nx ? `${nx[0]} is ${nx[1]} days away.` : "";
  }

  // ---------- RPG levels, XP and badges ----------
  // XP comes from everything you do (store.xp keeps the running totals per subject):
  //   correct answer: 10 XP × difficulty (Easy ×1, Medium ×1.5, Hard ×2) the first time, 2 XP on a repeat
  //   daily lesson: 40 XP, +20 for 4 or more correct · board mock: 100 XP, +100 if 70% or more
  //   weekly challenge: (50 + 10 per correct) × difficulty, best attempt per week (computed from store.weekly)
  // Level L needs 50 × L × (L − 1) XP in total: Lv2 100, Lv5 1,000, Lv10 4,500, Lv20 19,000, Lv30 43,500.
  const MAX_LEVEL = 50;
  const lvlFloor = (L) => 50 * L * (L - 1);
  const RANKS = [ // [from level, title, emblem]
    [1, "Reviewee", "📓"], [5, "Draftsman", "✏️"], [10, "Junior Designer", "📏"], [15, "Code Master", "📐"],
    [20, "Project Architect", "🏛️"], [25, "Board Ready", "🎓"], [30, "Board Passer", "🏅"], [40, "Topnotcher", "🏆"],
  ];
  const STAT_NAME = { HTPP: "Lore", UBMT: "Craft", ADSP: "Design" };
  const LEVELS = RANKS.map(([L, name]) => [lvlFloor(L), name]);
  const challengeXp = (r, diff) => Math.round((50 + 10 * (r.correct || 0)) * DIFFS[diff][1]);
  const answerXp = (q, firstCorrect) => (firstCorrect ? Math.round(10 * DIFFS[diffOf(q)][1]) : 2);
  // Older saves had no XP yet: rebuild it from the answers already on this phone.
  function ensureXp() {
    if (store.xp) return;
    store.xp = {};
    Object.entries(store.attempts).forEach(([id, a]) => {
      const q = BY_ID.get(id); if (!q || !a.correct) return;
      store.xp[q.subject] = (store.xp[q.subject] || 0) + answerXp(q, true) + 2 * (a.correct - 1);
    });
    store.xp.bonus = Object.values(store.daily || {}).reduce((t, r) => t + 40 + ((r.correct || 0) >= 4 ? 20 : 0), 0);
  }
  function addXp(key, n) { ensureXp(); store.xp[key] = (store.xp[key] || 0) + n; }
  function rankOf(level) { let r = RANKS[0]; RANKS.forEach((x) => { if (level >= x[0]) r = x; }); return r; }
  // track = "ALL" for the overall level, or a subject code for that subject's own level (its "stat").
  function levelInfo(track = "ALL") {
    ensureXp();
    const wk = Object.entries(store.weekly || {}).map(([k, r]) => [parseKey(k), r]).filter(([k]) => track === "ALL" || k.track === track);
    const fromWeekly = wk.reduce((a, [k, r]) => a + challengeXp(r, k.diff), 0);
    const own = track === "ALL" ? Object.values(store.xp).reduce((a, b) => a + b, 0) : store.xp[track] || 0;
    return Object.assign(levelInfoFor(own + fromWeekly), { done: wk.length });
  }
  function levelInfoFor(xp) {
    let level = 1;
    while (level < MAX_LEVEL && xp >= lvlFloor(level + 1)) level++;
    const [, name, emblem] = rankOf(level);
    const next = level < MAX_LEVEL ? lvlFloor(level + 1) : null;
    const nextRank = RANKS.find(([L]) => L > level);
    return { xp, level, name, emblem, next, nextName: nextRank ? nextRank[1] : null, nextRankAt: nextRank ? nextRank[0] : null,
      progress: next ? (xp - lvlFloor(level)) / (next - lvlFloor(level)) : 1 };
  }
  // Badges are worked out from what is saved, so they also appear for progress made before this version.
  function badgeList() {
    const correct = Object.values(store.attempts).reduce((a, x) => a + x.correct, 0);
    const best = (o) => Math.max(0, ...Object.values(o || {}).map((r) => pct(r.correct, r.total)));
    const perfect = store.sessions.some((x) => x.total >= 10 && x.correct === x.total);
    const hardWeekly = Object.entries(store.weekly || {}).some(([k, r]) => parseKey(k).diff === "hard" && pct(r.correct, r.total) >= PASSING);
    const bs = boardStanding();
    const sub = (c) => store.board[c] && store.board[c].best >= PASSING;
    const lv = levelInfo("ALL").level;
    return [
      ["🌱", "First step", "Get your first answer right", correct >= 1],
      ["💯", "Century", "100 correct answers", correct >= 100],
      ["📚", "Bookworm", "500 correct answers", correct >= 500],
      ["🧠", "Walking codebook", "1,500 correct answers", correct >= 1500],
      ["🔥", "On fire", "7-day daily lesson streak", dailyStreak() >= 7],
      ["☀️", "Habit formed", "30-day daily lesson streak", dailyStreak() >= 30],
      ["🗓️", "Weekly regular", "4-week weekly challenge streak", weeklyStreak("ALL") >= 4],
      ["⚔️", "Hard mode", "Pass a Hard weekly challenge", hardWeekly],
      ["⭐", "Flawless", "100% on a session of 10 or more", perfect],
      ["🏛️", "Subject A cleared", "70% or more on a Subject A mock", sub("HTPP")],
      ["🏗️", "Subject B cleared", "70% or more on a Subject B mock", sub("UBMT")],
      ["📐", "Subject C cleared", "70% or more on a Subject C mock", sub("ADSP")],
      ["🎓", "Board passer (mock)", "Passing weighted average on all three subjects", bs.complete && bs.pass],
      ["🗺️", "Campaign: Month 1", "Clear the first 30 side quests", store.quest && questPlan().slice(0, 30).every((t) => store.quest.done[t.d])],
      ["🐉", "Dragon slayer", "Win a side-quest boss fight with 70% or more", store.quest && Object.entries(store.quest.done).some(([d, r]) => questPlan()[d - 1].kind === "boss" && pct(r.correct, r.total) >= PASSING)],
      ["👑", "90-day hero", "Clear all 90 side quests", store.quest && questDoneCount() >= QUEST_DAYS],
      ["🏆", "Topnotcher", "Reach level 40", lv >= 40],
    ].map(([e, name, how, got]) => ({ e, name, how, got: !!got }));
  }
  function levelCard(lv, big) {
    return `<div class="card level rpg ${big ? "big" : ""}">
        <div class="lvl-badge"><span class="emblem">${lv.emblem}</span><span class="lv">Lv ${lv.level}</span></div>
        <div class="lvl-body">
          <strong>${lv.name} · Level ${lv.level}</strong>
          <div class="progress xp"><div style="width:${Math.round(lv.progress * 100)}%"></div></div>
          <div class="muted small">${lv.xp.toLocaleString()} XP${lv.next ? ` · ${(lv.next - lv.xp).toLocaleString()} XP to Lv ${lv.level + 1}` : " · Max level!"}${lv.nextName ? ` · ${lv.nextName} at Lv ${lv.nextRankAt}` : ""}</div>
        </div>
      </div>`;
  }
  function renderHero() {
    stopTimer();
    const lv = levelInfo("ALL"), badges = badgeList(), got = badges.filter((b) => b.got).length;
    app.innerHTML = `
      <h2>Your character</h2>
      ${levelCard(lv, true)}
      <div class="card">
        <h3 class="grp">Stats</h3>
        ${Object.keys(SUBJECTS).map((c) => { const l = levelInfo(c); return `<div class="stat-row">
          <span class="stat-name">${icon(c)}${STAT_NAME[c] || c} <span class="muted small">${c}</span></span>
          <span class="stat-lv">Lv ${l.level}</span>
          <div class="progress xp"><div style="width:${Math.round(l.progress * 100)}%"></div></div>
          <span class="muted small">${l.xp.toLocaleString()} XP</span></div>`; }).join("")}
      </div>
      <div class="card">
        <h3 class="grp">Badges · ${got}/${badges.length}</h3>
        <div class="badges">${badges.map((b) => `<div class="badge ${b.got ? "got" : ""}" title="${esc(b.how)}"><span class="b-e">${b.got ? b.e : "🔒"}</span><strong>${esc(b.name)}</strong><span class="muted small">${esc(b.how)}</span></div>`).join("")}</div>
      </div>
      <div class="card">
        <h3 class="grp">Ranks</h3>
        <div class="ranks">${RANKS.map(([L, n, e]) => `<span class="rank ${lv.level >= L ? "on" : ""}">${e} ${n} <span class="muted small">Lv ${L}</span></span>`).join("")}</div>
        <h3 class="grp">How to earn XP</h3>
        <ul class="small">
          <li>Correct answer: 10 XP (Medium 15, Hard 20) the first time, 2 XP on repeats</li>
          <li>Daily lesson: 40 XP, plus 20 for 4 or more correct</li>
          <li>Weekly challenge: 50 XP + 10 per correct, × difficulty</li>
          <li>Board mock: 100 XP, plus 100 for 70% or more</li>
          <li>Side quest: 50 XP, plus 25 for 70% or more; boss fights 150 XP</li>
        </ul>
      </div>`;
  }


  // ---------- sub-subjects ----------
  // Each board subject splits into the areas reviewees study separately. A question's area comes from
  // q.area when set, otherwise from its topic; anything unmatched falls into the subject's first area.
  const AREAS = {
    HTPP: [
      ["History of Architecture", /history|ancient|egypt|greek|roman|byzantin|romanesque|gothic|renaissance|baroque|asian|islamic|philippine architecture|heritage|national artist/i],
      ["Theory of Architecture", /theory|design principle|elements of design|proportion|perception|anthropometr|proxemic|tropical|masters|modern|style/i],
      ["Professional Practice & Laws", /practice|ra 9266|law|ethic|fee|contract|specification|code of|professional|liabilit|regulation|procurement/i],
      ["Planning & Urban Design", /planning|urban|city|regional|land use|zoning|density|theor(y|ies) of urban|census|population/i],
      ["Housing & Site Planning", /housing|human settlement|subdivision|landscape|site planning|bp 220|pd 957/i],
    ],
    UBMT: [
      ["Structural Conceptualization", /structur|beam|column|truss|load|seismic|wind|footing|foundation|slab|arch|shell|frame|stress/i],
      ["Building Materials", /material|concrete|cement|aggregate|steel|timber|wood|masonry|glass|paint|finish|plastic|waterproof|insulation|chb/i],
      ["Construction Methods & Estimating", /construction|method|formwork|estimat|quantity|specification/i],
      ["Plumbing & Sanitary", /plumbing|sanitary|water supply|drain|sewer|septic|fixture|trap|vent/i],
      ["Mechanical & Fire Protection", /mechanical|hvac|air.?condition|cooling|ventilat|elevator|escalator|fire|sprinkler/i],
      ["Electrical, Lighting & Acoustics", /electric|lighting|illumin|lumen|power|acoustic|sound|noise|reverberat|communication|smart/i],
    ],
    ADSP: [
      ["Building Code (PD 1096)", /pd 1096|building code|rule vii|rule viii|occupancy|setback|pso|isa|maca|gfa|flar|light and ventilation|open space|height/i],
      ["Accessibility (BP 344)", /accessib|bp 344|ramp|disab/i],
      ["Fire Code & Egress", /fire code|egress|exit|ra 9514/i],
      ["Space Planning & Programming", /space|program|anthropometr|circulation|stair|parking|room|area per/i],
      ["Site Planning", /site|grading|slope|contour|orientation|sun|landscape/i],
    ],
  };
  const FALLBACK = {};
  const areaCache = new Map();
  function areaOf(q) {
    if (areaCache.has(q.id)) return areaCache.get(q.id);
    const list = AREAS[q.subject] || [];
    let a = q.area && list.some(([n]) => n === q.area) ? q.area : null;
    // Check the topic's first part ("Surveying – Curves" -> "Surveying") before the whole topic.
    const head = String(q.topic || "").split(/\s[–-]\s/)[0];
    if (!a) { const m = list.find(([, re]) => re.test(head)) || list.find(([, re]) => re.test(q.topic || "")); a = m ? m[0] : FALLBACK[q.subject] || (list[0] ? list[0][0] : "General"); }
    areaCache.set(q.id, a);
    return a;
  }
  function tally(qs) {
    const t = { total: qs.length, seen: 0, attempts: 0, correct: 0 };
    qs.forEach((q) => { const a = store.attempts[q.id]; if (a) { t.seen++; t.attempts += a.seen; t.correct += a.correct; } });
    return t;
  }
  const accText = (t) => (t.attempts ? pct(t.correct, t.attempts) + "%" : "–");

  const missedIds = () => Object.keys(store.attempts).filter((id) => store.attempts[id].lastCorrect === false);

  // ---------- state ----------
  let setup = { closed: [], subjects: Object.keys(SUBJECTS), mode: "practice", count: 10, minutesPerItem: 3, missedOnly: false, source: "all", difficulty: "any" };
  const SOURCE_FILTERS = {
    all: ["All questions", () => true],
    fixed: ["Fixed set (same every session)", (q) => !q.generated],
    syllabus: ["Board-style syllabus set", (q) => q.srcType === "Board-style practice"],
    random: ["Random numbers (new every session)", (q) => !!q.generated],
    drills: ["Computed drills (10,000-item bank)", (q) => /^[abc]x-/.test(q.id)],
    concepts: ["Concept questions only", (q) => !q.generated && !/^[abc]x-/.test(q.id)],
  };
  let quiz = null;
  let timerId = null;

  function stopTimer() { if (timerId) { clearInterval(timerId); timerId = null; } }
  const secondsLeft = () => Math.max(0, Math.round((quiz.deadline - Date.now()) / 1000));
  function startTimer() {
    stopTimer();
    if (!quiz || quiz.mode !== "exam") return;
    const tick = () => {
      const left = secondsLeft();
      const t = document.querySelector(".timer");
      if (t) { t.textContent = fmtTime(left); t.classList.toggle("low", left < 60); }
      if (left <= 0) finishQuiz();
    };
    timerId = setInterval(tick, 1000);
  }
  function resumeQuiz() {
    const s = loadQuiz();
    if (!s) { clearQuiz(); return renderHome(); }
    quiz = s;
    if (quiz.pausedLeft != null) { quiz.deadline = Date.now() + quiz.pausedLeft * 1000; delete quiz.pausedLeft; }
    if (quiz.mode === "exam" && secondsLeft() <= 0) return finishQuiz();
    pushView("quiz");
    startTimer();
    renderQuestion(true);
  }

  // ---------- views ----------
  function heroCard() {
    const X = window.EXAM_INFO || {};
    const today = new Date(); today.setHours(0, 0, 0, 0);
    const nx = (X.next || []).map(([n, d]) => { const [y, m, dd] = d.split("-").map(Number); return [n, Math.round((new Date(y, m - 1, dd) - today) / 86400000)]; }).find(([, k]) => k >= 0);
    const hr = new Date().getHours();
    const hello = hr < 12 ? "Magandang umaga" : hr < 18 ? "Magandang hapon" : "Magandang gabi";
    return `<div class="hero">
      <svg class="skyline" viewBox="0 0 400 90" preserveAspectRatio="xMidYMax slice" aria-hidden="true" xmlns="http://www.w3.org/2000/svg">
        <path d="M0 90 V62 h22 V40 h18 v22 h14 V30 l12 -10 12 10 v32 h16 V48 h26 v14 h10 V18 h20 v44 h14 V52 l18 -14 18 14 v10 h12 V34 h8 V24 h8 v10 h8 v28 h20 V44 h30 v18 h14 V28 h24 v34 h22 V54 h26 v36 Z" />
      </svg>
      <div class="hero-text">
        <div class="small">${hello}, future Architect! 👷</div>
        <strong>${nx ? (nx[1] === 0 ? `${esc(nx[0])} starts today. Laban!` : `${nx[1]} day${nx[1] === 1 ? "" : "s"} to the ${esc(nx[0])}`) : "Keep the streak going"}</strong>
      </div>
    </div>`;
  }

  function renderHome() {
    stopTimer();
    const counts = {};
    QUESTIONS.forEach((q) => { counts[q.subject] = (counts[q.subject] || 0) + 1; });
    const missed = missedIds().length;

    const wk = isoWeek();
    const wkDone = getRec(wk.key, weeklyTrack, weeklyDiff);
    const streak = weeklyStreak(weeklyTrack);
    const wkCount = weeklyQuestions(wk.key, weeklyTrack, weeklyDiff).length;
    const tracks = ["ALL", ...Object.keys(SUBJECTS)];
    const lv = levelInfo("ALL");
    const subjLv = Object.keys(SUBJECTS).map((c) => [c, levelInfo(c), weeklyStreak(c)]);
    const paused = loadQuiz();
    const pausedAnswered = paused ? paused.items.filter((it) => it.picked !== null).length : 0;
    app.innerHTML = `
      ${heroCard()}
      ${isPro() ? "" : freeBanner()}
      ${paused ? `<div class="card weekly resume">
        <div>
          <strong>Continue where you left off</strong>
          <div class="muted small">${paused.weekly ? "Weekly challenge" : paused.daily ? "Daily lesson" : paused.quest ? `Side quest · day ${paused.quest}` : paused.board ? `Board mock · ${esc(paused.board)}` : paused.mode === "exam" ? "Mock exam" : "Practice"} · item ${paused.i + 1} of ${paused.items.length} · ${pausedAnswered} answered${paused.mode === "exam" ? ` · ${fmtTime(paused.pausedLeft != null ? paused.pausedLeft : Math.max(0, Math.round((paused.deadline - Date.now()) / 1000)))} left` : ""}</div>
        </div>
        <div class="actions tight">
          <button class="btn" id="resume">Continue</button>
          <button class="link" id="discard">Discard</button>
        </div>
      </div>` : ""}
      ${reviewDueIds().length ? `<div class="card weekly resume" id="reviewCard">
        <div>
          <strong>🔁 Review due today: ${reviewDueIds().length} item${reviewDueIds().length === 1 ? "" : "s"}</strong>
          <div class="muted small">Missed items come back after 1, 3 and 7 days until you get them right.</div>
        </div>
        <div class="actions tight"><button class="btn" id="reviewGo">Review now</button></div>
      </div>` : ""}
      <button class="card-link" id="heroLink" aria-label="Open your character">${levelCard(lv)}</button>
      <div class="grid subj-levels">
        ${subjLv.map(([c, l, st]) => `
          <div class="card level small-level">
            <div class="lvl-badge sm">${l.level}</div>
            <div class="lvl-body">
              <strong>${STAT_NAME[c] || c}</strong> <span class="muted small">· ${c}</span>
              <div class="progress"><div style="width:${Math.round(l.progress * 100)}%"></div></div>
              <div class="muted small">${l.xp.toLocaleString()} XP · streak ${st} wk${l.next ? ` · ${(l.next - l.xp).toLocaleString()} to Lv ${l.level + 1}` : ""}</div>
            </div>
          </div>`).join("")}
      </div>

      <div class="card weekly">
        <div class="chips">${tracks.map((t) => `<button class="chip ${t === weeklyTrack ? "on" : ""}" data-track="${t}">${t === "ALL" ? "All subjects" : t}${trackDoneInWeek(wk.key, t) ? " ✓" : ""}</button>`).join("")}</div>
        <div class="chips">${Object.entries(DIFFS).map(([d, [label, mult]]) => `<button class="chip diff-${d} ${d === weeklyDiff ? "on" : ""}" data-wdiff="${d}">${label} ×${mult}${getRec(wk.key, weeklyTrack, d) ? " ✓" : ""}${d === "hard" && !isPro() ? " " + LOCK : ""}</button>`).join("")}</div>
        <div>
          <div class="muted small">Weekly challenge · Week ${wk.week}, ${wk.year}</div>
          <strong>${DIFFS[weeklyDiff][0]} · ${wkCount} items · ${wkCount * WEEKLY_MIN_PER_ITEM} minutes · ${weeklyTrack === "ALL" ? "all subjects" : esc(SUBJECTS[weeklyTrack])}</strong>
          <div class="muted small">${wkDone ? `Your best: ${wkDone.correct}/${wkDone.total} (${pct(wkDone.correct, wkDone.total)}%)` : "Not taken yet this week"} · Streak: ${streak} week${streak === 1 ? "" : "s"}</div>
        </div>
        <button class="btn" id="weekly">${wkDone ? "Retake" : "Start"}</button>
      </div>

      ${(() => { const L = dailyLesson(); if (!L) return ""; const d = store.daily[L.key], st = dailyStreak(); return `
      <div class="card weekly daily-card">
        <div>
          <div class="muted small">📘 Today's lesson · ${L.note.subject} · streak ${st} day${st === 1 ? "" : "s"}</div>
          <strong>${esc(L.note.topic)}</strong>
          <div class="muted small">${d ? `Done: ${d.correct}/${d.total}` : `Short read + ${L.questions.length}-item exercise`}</div>
        </div>
        <button class="btn" id="dailyHome">${d ? "Review" : "Open"}</button>
      </div>`; })()}

      <div class="card weekly quest-home">
        <div>
          <div class="muted small">🗺️ Side quest · 90-day campaign</div>
          <strong>${store.quest ? (() => { const d = questDay(), t = questPlan().find((x) => x.d <= d && !store.quest.done[x.d]); return t ? `Day ${t.d}: ${esc(t.title)}` : "All caught up for today"; })() : "A 3-month review plan, one quest a day"}</strong>
          <div class="muted small">${store.quest ? `${questDoneCount()}/${QUEST_DAYS} cleared · day ${questDay()}` : "Boss fights every 7th day"}</div>
        </div>
        <button class="btn" id="questHome">${store.quest ? "Play" : "Start"}</button>
      </div>
      <div class="card weekly board-home">
        <div>
          <div class="muted small">🎯 Board exam by subject · A 30% · B 30% · C 40%</div>
          <strong>${(() => { const st = boardStanding(); return st.complete ? `Weighted average ${st.avg}% · ${st.pass ? "passing" : "not yet passing"}` : "Take Subject A, B and C as separate mocks"; })()}</strong>
          <div class="muted small">${BOARD.map((b) => `${b.letter}: ${store.board[b.code] ? store.board[b.code].last + "%" : "–"}`).join(" · ")}</div>
        </div>
        <button class="btn" id="boardHome">Open</button>
      </div>

      <div class="card weekly">
        <div>
          <div class="muted small">🧭 Smart drill</div>
          <strong>20 items from your weakest topics</strong>
          <div class="muted small">Picks topics where your accuracy is lowest and items you have not got right yet.</div>
        </div>
        <button class="btn" id="smartGo">Start</button>
      </div>
      <div class="card weekly">
        <div>
          <div class="muted small">★ Saved questions</div>
          <strong>${savedList().length} saved</strong>
          <div class="muted small">Tap ☆ Save on any question to keep it here.</div>
        </div>
        <button class="btn" id="savedHome">${savedList().length ? "Open" : "View"}</button>
      </div>

      <h2>Study by subject</h2>
      <p class="sub">Tap a subject or topic to start. Uses ${setup.mode === "exam" ? "Mock exam" : "Practice"} · ${setup.count} items <a href="#settings" class="inline-link">(change)</a></p>
      ${Object.entries(SUBJECTS).map(([code, name]) => {
        const qs = QUESTIONS.filter((q) => q.subject === code);
        const t = tally(qs);
        const areas = (AREAS[code] || []).map(([a]) => [a, qs.filter((q) => areaOf(q) === a)]).filter(([, l]) => l.length);
        return `<details class="card subj-block" ${setup.closed.includes(code) ? "" : "open"} data-block="${code}">
          <summary>
            <span>${icon(code)}<span class="code">${code}</span> <span class="subj-name">${esc(name)}</span></span>
            <span class="muted small">${t.total} questions · ${t.seen} done · ${accText(t)}</span>
          </summary>
          <button class="area-row all" data-area="${code}|">
            <span class="area-name">All ${code} topics</span>
            <span class="meter" aria-hidden="true"><span style="width:${pct(t.seen, t.total)}%"></span></span>
            <span class="muted small">${t.total}</span>
          </button>
          ${areas.map(([a, l]) => { const at = tally(l); return `
          <button class="area-row" data-area="${code}|${esc(a)}" aria-label="${esc(a)}: ${at.total} questions, ${at.seen} done, accuracy ${accText(at)}">
            <span class="area-name">${esc(a)}</span>
            <span class="meter" aria-hidden="true"><span style="width:${pct(at.seen, at.total)}%"></span></span>
            <span class="muted small">${at.seen}/${at.total} · ${accText(at)}</span>
          </button>`; }).join("")}
        </details>`;
      }).join("")}

      <h2 id="settings">Session settings</h2>
      <p class="sub">For a mixed session, pick subjects here and tap Start.</p>
      <div class="grid">
        ${Object.entries(SUBJECTS).map(([code, name]) => `
          <button class="card subject ${setup.subjects.includes(code) ? "sel" : ""}" data-subj="${code}" aria-pressed="${setup.subjects.includes(code)}">
            <div class="code">${icon(code)}${code}</div>
            <div>${esc(name)}</div>
            <div class="count">${counts[code] || 0} questions</div>
          </button>`).join("")}
      </div>

      <div class="card">
        <label class="row">Mode
          <select id="mode">
            <option value="practice" ${setup.mode === "practice" ? "selected" : ""}>Practice: answer shown after each item</option>
            <option value="exam" ${setup.mode === "exam" ? "selected" : ""}>${isPro() ? "" : LOCK + " "}Mock exam: timed, answers at end</option>
          </select>
        </label>
        <label class="row">Number of items
          <input id="count" type="number" inputmode="numeric" min="1" max="${QUESTIONS.length}" value="${setup.count}" />
        </label>
        <label class="row">Questions from
          <select id="source">
            ${Object.entries(SOURCE_FILTERS).map(([k, [label, fn]]) => `<option value="${k}" ${setup.source === k ? "selected" : ""}>${label} (${QUESTIONS.filter(fn).length})</option>`).join("")}
          </select>
        </label>
        <label class="row">Difficulty
          <select id="difficulty">
            <option value="any" ${setup.difficulty === "any" ? "selected" : ""}>Any</option>
            ${Object.entries(DIFFS).map(([d, [label]]) => `<option value="${d}" ${setup.difficulty === d ? "selected" : ""}>${d === "hard" && !isPro() ? LOCK + " " + label + " (full version)" : `${label} (${QUESTIONS.filter((q) => diffOf(q) === d && setup.subjects.includes(q.subject)).length})`}</option>`).join("")}
          </select>
        </label>
        <label class="row" id="timeRow" ${setup.mode === "exam" ? "" : "hidden"}>Minutes per item
          <input id="mpi" type="number" inputmode="numeric" min="1" max="10" value="${setup.minutesPerItem}" />
        </label>
        <label class="row">
          <input id="missedOnly" type="checkbox" ${setup.missedOnly ? "checked" : ""} ${missed ? "" : "disabled"} />
          Only items I got wrong last time <span class="muted">(${missed})</span>
        </label>
        <div class="actions">
          <button class="btn" id="start">Start</button>
        </div>
      </div>

      ${IS_APK ? "" : `<div class="card apk">
        <div><strong>Get the app</strong><div class="muted small">Android (.apk) and iPhone versions. Free, works offline.</div></div>
        <a class="btn" href="install/">Install on your phone</a>
      </div>`}`;

    app.querySelectorAll("[data-subj]").forEach((el) => el.addEventListener("click", () => {
      const c = el.dataset.subj;
      setup.subjects = setup.subjects.includes(c) ? setup.subjects.filter((x) => x !== c) : [...setup.subjects, c];
      renderHome();
    }));
    app.querySelector("#mode").addEventListener("change", (e) => {
      if (e.target.value === "exam" && !isPro()) { e.target.value = "practice"; return go("unlock"); }
      setup.mode = e.target.value; renderHome();
    });
    app.querySelector("#difficulty").addEventListener("change", (e) => {
      if (e.target.value === "hard" && !isPro()) { e.target.value = setup.difficulty; return go("unlock"); }
      setup.difficulty = e.target.value;
    });
    const fb = app.querySelector("#goUnlock");
    if (fb) fb.addEventListener("click", () => go("unlock"));
    app.querySelector("#source").addEventListener("change", (e) => { setup.source = e.target.value; });
    app.querySelector("#count").addEventListener("change", (e) => { setup.count = Math.max(1, parseInt(e.target.value, 10) || 1); });
    app.querySelector("#mpi").addEventListener("change", (e) => { setup.minutesPerItem = Math.max(1, parseInt(e.target.value, 10) || 1); });
    app.querySelector("#missedOnly").addEventListener("change", (e) => { setup.missedOnly = e.target.checked; });
    app.querySelector("#start").addEventListener("click", () => startQuiz());
    app.querySelector("#weekly").addEventListener("click", startWeekly);
    const dh = app.querySelector("#dailyHome"); if (dh) dh.addEventListener("click", () => go("daily"));
    app.querySelector("#boardHome").addEventListener("click", () => go("board"));
    app.querySelector("#heroLink").addEventListener("click", () => go("hero"));
    app.querySelector("#smartGo").addEventListener("click", startSmart);
    app.querySelector("#savedHome").addEventListener("click", () => go("saved"));
    app.querySelector("#questHome").addEventListener("click", () => go("quest"));
    app.querySelectorAll("[data-area]").forEach((el) => el.addEventListener("click", () => {
      const [subj, area] = el.dataset.area.split("|");
      startQuiz((q) => q.subject === subj && (!area || areaOf(q) === area));
    }));
    app.querySelectorAll("[data-block]").forEach((d) => d.addEventListener("toggle", () => {
      const c = d.dataset.block;
      setup.closed = d.open ? setup.closed.filter((x) => x !== c) : [...new Set([...setup.closed, c])];
    }));
    const cl = app.querySelector(".inline-link");
    if (cl) cl.addEventListener("click", (e) => { e.preventDefault(); app.querySelector("#settings").scrollIntoView({ behavior: "smooth" }); });
    const r = app.querySelector("#resume");
    if (r) {
      r.addEventListener("click", resumeQuiz);
      app.querySelector("#discard").addEventListener("click", (e) => {
        if (!e.target.dataset.confirm) { e.target.dataset.confirm = "1"; e.target.textContent = "Tap again to discard"; return; }
        clearQuiz(); renderHome();
      });
    }
    const rv = app.querySelector("#reviewGo");
    if (rv) rv.addEventListener("click", () => {
      const due = new Set(reviewDueIds());
      startSession(shuffle(QUESTIONS.filter((q) => due.has(q.id))).slice(0, 20), "practice", setup.minutesPerItem, {});
    });
    app.querySelectorAll("[data-wdiff]").forEach((b) => b.addEventListener("click", () => {
      if (b.dataset.wdiff === "hard" && !isPro()) return go("unlock");
      weeklyDiff = b.dataset.wdiff; renderHome();
    }));
    app.querySelectorAll("[data-track]").forEach((b) => b.addEventListener("click", () => { weeklyTrack = b.dataset.track; renderHome(); }));
  }

  function startQuiz(match) {
    let pool = QUESTIONS.filter((q) => (match ? match(q) : setup.subjects.includes(q.subject)) && SOURCE_FILTERS[setup.source][1](q)
      && (setup.difficulty === "any" || diffOf(q) === setup.difficulty));
    if (setup.missedOnly) {
      const m = new Set(missedIds());
      pool = pool.filter((q) => m.has(q.id));
    }
    if (!match && !setup.subjects.length) { alertBox("Pick at least one subject first."); return; }
    if (!pool.length) { alertBox("No questions match. Try another subject or source."); return; }

    startSession(shuffle(pool).slice(0, setup.count), setup.mode, setup.minutesPerItem, {});
  }

  function startSession(questions, mode, minutesPerItem, extra) {
    const items = questions.map((q) => {
      const order = shuffle(q.choices.map((_, i) => i));
      return { q, order, picked: null, checked: false };
    });
    quiz = Object.assign({
      mode, items, i: 0,
      deadline: mode === "exam" ? Date.now() + items.length * minutesPerItem * 60000 : null,
      startedAt: Date.now(),
      xpStart: levelInfo("ALL").xp, badgesStart: badgeList().filter((b) => b.got).map((b) => b.name),
    }, extra);
    pushView("quiz");
    startTimer();
    renderQuestion(true);
  }

  function alertBox(msg) {
    const p = document.createElement("p");
    p.className = "card no";
    p.textContent = msg;
    p.setAttribute("role", "alert");
    app.prepend(p);
    window.scrollTo(0, 0);
  }

  function renderQuestion(newItem) {
    saveQuiz();
    const it = quiz.items[quiz.i];
    const n = quiz.items.length;
    const reveal = quiz.mode === "practice" && !!it.checked;
    const answered = quiz.items.filter((x) => x.picked !== null).length;
    const flagged = quiz.items.filter((x) => x.flag).length;

    app.innerHTML = `
      <div class="progress" role="progressbar" aria-label="Session progress" aria-valuemin="0" aria-valuemax="${n}" aria-valuenow="${quiz.i}"><div style="width:${pct(quiz.i, n)}%"></div></div>
      <div class="card">
        <div class="qhead">
          <span>${quiz.weekly ? "🏆 Weekly · " : ""}Item ${quiz.i + 1} of ${n} · <span class="tag">${it.q.subject}</span> <span class="tag diff-${diffOf(it.q)}">${DIFFS[diffOf(it.q)][0]}</span> <span class="tag">${esc(it.q.topic)}</span>${it.q.source ? ` <span class="tag">${esc(it.q.source)}</span>` : ""}</span>
          ${quiz.mode === "exam" ? `<span class="timer" role="timer" aria-label="Time left">${fmtTime(secondsLeft())}</span>` : ""}
        </div>
        <p class="stem">${esc(it.q.q)}</p>
        <div class="star-row"><button class="btn ghost star-btn ${store.saved[it.q.id] ? "on" : ""}" id="star" aria-pressed="${!!store.saved[it.q.id]}">${store.saved[it.q.id] ? "★ Saved" : "☆ Save"}</button></div>
        ${it.order.map((ci, pos) => {
          let cls = "choice";
          if (reveal) {
            if (ci === it.q.answer) cls += " right";
            else if (ci === it.picked) cls += " wrong";
          } else if (ci === it.picked) cls += " picked";
          return `<button class="${cls}" data-ci="${ci}" aria-pressed="${ci === it.picked}" ${reveal ? "disabled" : ""}><span class="key">${LETTERS[pos]}.</span>${esc(it.q.choices[ci])}</button>`;
        }).join("")}
        ${reveal ? `<div class="solution" role="status"><strong>${it.picked === it.q.answer ? "Correct." : "Not quite."}</strong> ${store.prefs.noExplain && !it.showSol ? `<button class="btn ghost" id="showSol">Show explanation</button>` : esc(it.q.solution)}</div>` : ""}
        <div class="actions">
          ${quiz.i > 0 && quiz.mode === "exam" ? `<button class="btn ghost" id="prev">Previous</button>` : ""}
          ${quiz.mode === "exam" ? `<button class="btn ghost flag-btn ${it.flag ? "on" : ""}" id="flag" aria-pressed="${!!it.flag}">${it.flag ? "⚑ Flagged" : "⚑ Flag"}</button>` : ""}
          ${quiz.mode === "practice" && !reveal ? `<span class="muted small hint">Tap a choice to see the answer</span>` : ""}
          ${quiz.mode === "exam" || reveal ? `<button class="btn" id="next">${quiz.i === n - 1 ? "Finish" : "Next"}</button>` : ""}
          <button class="btn ghost" id="quit">End session</button>
        </div>
      </div>
      ${quiz.mode === "exam" ? `<div class="card qgrid-card">
        <div class="muted small">${answered} of ${n} answered${flagged ? ` · ${flagged} flagged` : ""} · tap a number to jump</div>
        <div class="qgrid">${quiz.items.map((x, k) => `<button class="qnum${k === quiz.i ? " cur" : ""}${x.picked !== null ? " ans" : ""}${x.flag ? " flag" : ""}" data-jump="${k}" aria-label="Item ${k + 1}${x.picked !== null ? ", answered" : ""}${x.flag ? ", flagged" : ""}"${k === quiz.i ? ' aria-current="true"' : ""}>${k + 1}</button>`).join("")}</div>
      </div>` : ""}`;
    if (newItem) window.scrollTo(0, 0);

    app.querySelectorAll("[data-ci]").forEach((el) => el.addEventListener("click", () => {
      it.picked = parseInt(el.dataset.ci, 10);
      if (quiz.mode === "practice") {
        // Practice: show the answer right away and save the result to progress.
        it.checked = true;
        recordAttempt(it);
        renderQuestion();
        const sol = app.querySelector(".solution");
        if (sol) sol.scrollIntoView({ block: "nearest", behavior: "smooth" });
        return;
      }
      renderQuestion();
      const nx = app.querySelector("#next");
      if (nx) nx.scrollIntoView({ block: "nearest", behavior: "smooth" });
    }));
    const on = (id, fn) => { const el = app.querySelector(id); if (el) el.addEventListener("click", fn); };
    on("#flag", () => { it.flag = !it.flag; renderQuestion(); });
    on("#showSol", () => { it.showSol = true; renderQuestion(); });
    on("#star", () => { if (store.saved[it.q.id]) delete store.saved[it.q.id]; else store.saved[it.q.id] = Date.now(); save(); renderQuestion(); });
    app.querySelectorAll("[data-jump]").forEach((b) => b.addEventListener("click", () => {
      quiz.i = parseInt(b.dataset.jump, 10); renderQuestion(true);
    }));
    on("#next", () => {
      if (quiz.i === n - 1) {
        const left = quiz.mode === "exam" ? n - answered : 0;
        const warn = [left ? `${left} unanswered` : "", quiz.mode === "exam" && flagged ? `${flagged} flagged` : ""].filter(Boolean).join(", ");
        if (warn && !confirmTap(app.querySelector("#next"), `${warn}. Tap again to finish`)) return;
        return finishQuiz();
      }
      quiz.i++; renderQuestion(true);
    });
    on("#prev", () => { quiz.i--; renderQuestion(true); });
    on("#quit", () => {
      const left = n - answered;
      if (confirmTap(app.querySelector("#quit"), quiz.mode === "exam" && left ? `${left} unanswered. Tap again to end` : "Tap again to end")) finishQuiz();
    });
  }

  // Two-tap confirm: first tap changes the label, second tap within 4 s goes ahead.
  function confirmTap(btn, label) {
    if (btn.dataset.confirm) return true;
    btn.dataset.confirm = "1";
    const old = btn.textContent;
    btn.textContent = label;
    setTimeout(() => { if (btn.isConnected) { delete btn.dataset.confirm; btn.textContent = old; } }, 4000);
    return false;
  }

  // Keyboard shortcuts on computers: 1-4 or A-D pick, Enter checks or goes next, arrows move in mock exams.
  document.addEventListener("keydown", (e) => {
    if (!quiz || e.ctrlKey || e.metaKey || e.altKey || /input|select|textarea/i.test(e.target.tagName)) return;
    const k = e.key.toLowerCase();
    const idx = "1234".indexOf(k) >= 0 ? "1234".indexOf(k) : "abcd".indexOf(k);
    const click = (sel) => { const el = app.querySelector(sel); if (el && !el.disabled) { e.preventDefault(); el.click(); return true; } return false; };
    if (idx >= 0) click(`.choice:nth-of-type(${idx + 1})`);
    else if (k === "enter" && e.target.tagName !== "BUTTON") click("#next");
    else if (k === "f") click("#flag");
    else if (k === "arrowright" && quiz.mode === "exam" && quiz.i < quiz.items.length - 1) click("#next");
    else if (k === "arrowleft") click("#prev");
  });

  // Spaced review: a missed item comes back after 1 day. Get it right and it returns after 3 days, then 7 days,
  // then it leaves the review list. A miss at any point starts again at 1 day. a.rev = { n: step, due: day number }.
  const REVIEW_GAPS = [1, 3, 7];
  function reviewUpdate(a, ok) {
    const today = dayNum(dayKey());
    if (!ok) { a.rev = { n: 0, due: today + REVIEW_GAPS[0] }; return; }
    if (!a.rev) return;
    const n = a.rev.n + 1;
    if (n >= REVIEW_GAPS.length) { delete a.rev; return; }
    a.rev = { n, due: today + REVIEW_GAPS[n] };
  }
  // Items due for review today. Items missed before this feature existed (no schedule yet) count as due now.
  function reviewDueIds() {
    const today = dayNum(dayKey());
    return Object.keys(store.attempts).filter((id) => {
      const a = store.attempts[id];
      if (!BY_ID.has(id)) return false;
      return a.rev ? a.rev.due <= today : a.lastCorrect === false;
    });
  }

  // Add one item's result to progress, once. Practice items are saved as soon as they're answered.
  function recordAttempt(it, noSave) {
    if (it.recorded) return;
    const ok = it.picked === it.q.answer;
    const a = store.attempts[it.q.id] || { seen: 0, correct: 0 };
    if (ok) addXp(it.q.subject, answerXp(it.q, !a.correct));
    a.seen++; if (ok) a.correct++;
    a.lastCorrect = ok;
    reviewUpdate(a, ok);
    store.attempts[it.q.id] = a;
    it.recorded = true;
    if (!noSave) save();
  }

  function finishQuiz() {
    stopTimer();
    clearQuiz();
    if (!quiz) return renderHome();
    // XP from practice answers is added as each answer is checked, so compare with the start of the session.
    const lvNow = levelInfo("ALL");
    const lvBefore = quiz.xpStart != null ? Object.assign({}, levelInfoFor(quiz.xpStart)) : lvNow;
    const badgesBefore = new Set(quiz.badgesStart || badgeList().filter((b) => b.got).map((b) => b.name));
    // Practice: count only items whose answer was checked. Mock exam: every item counts.
    const answered = quiz.items.filter((it) => quiz.mode === "exam" || it.checked);
    let correct = 0;
    answered.forEach((it) => {
      if (it.picked === it.q.answer) correct++;
      recordAttempt(it, true);
    });
    const total = quiz.mode === "exam" ? quiz.items.length : answered.length;
    if (total) {
      store.sessions.unshift({
        date: new Date().toISOString(), mode: quiz.board ? "board" : quiz.mode,
        subjects: [...new Set(quiz.items.map((it) => it.q.subject))], correct, total,
        minutes: Math.round((Date.now() - quiz.startedAt) / 60000),
      });
      store.sessions = store.sessions.slice(0, 50);
      save();
    }
    let weeklyNote = "";
    if (quiz.weekly) {
      const before = levelInfo(quiz.weeklyTrack);
      const prev = store.weekly[quiz.weekly];
      if (!prev || correct > prev.correct) store.weekly[quiz.weekly] = { correct, total, date: new Date().toISOString() };
      save();
      const after = levelInfo(quiz.weeklyTrack);
      const trackName = quiz.weeklyTrack === "ALL" ? "Overall" : quiz.weeklyTrack;
      weeklyNote = `Weekly challenge ${quiz.weekly.replace(":", " · ").replace("@", " · ")}: best ${store.weekly[quiz.weekly].correct}/${total} · streak ${weeklyStreak(quiz.weeklyTrack)} week(s) · +${after.xp - before.xp} XP`
        + ` · ${trackName === "Overall" ? "Overall" : STAT_NAME[trackName] || trackName} Lv ${after.level}`;
    }
    if (quiz.board) {
      const p = pct(correct, total), prev = store.board[quiz.board] || {};
      addXp("bonus", 100 + (p >= PASSING ? 100 : 0));
      store.board[quiz.board] = { last: p, best: Math.max(p, prev.best || 0), date: new Date().toISOString() };
      save();
      const b = BOARD.find((x) => x.code === quiz.board), st = boardStanding();
      weeklyNote = `Board mock · Subject ${b ? b.letter : quiz.board}: ${p}%` + (st.complete ? ` · weighted average ${st.avg}% (${st.pass ? "passing" : "not yet passing"})` : ` · still to take: ${st.missing.join(", ")}`);
    }
    if (quiz.quest && store.quest && total) {
      const t = questPlan()[quiz.quest - 1], prev = store.quest.done[quiz.quest], p = pct(correct, total);
      if (!prev) addXp("bonus", t.kind === "boss" ? 150 : 50 + (p >= PASSING ? 25 : 0));
      if (!prev || correct / total > prev.correct / prev.total) store.quest.done[quiz.quest] = { correct, total, date: new Date().toISOString() };
      save();
      weeklyNote = `Side quest day ${quiz.quest} cleared: ${t.title} · ${correct}/${total} · ${questDoneCount()}/${QUEST_DAYS} quests`;
    }
    if (quiz.daily) {
      const prev = store.daily[quiz.daily];
      if (!prev) addXp("bonus", 40 + (correct >= 4 ? 20 : 0));
      else if (correct >= 4 && prev.correct < 4) addXp("bonus", 20);
      if (!prev || correct > prev.correct) store.daily[quiz.daily] = { correct, total, date: new Date().toISOString() };
      save();
      weeklyNote = `Daily lesson ${quiz.daily}: ${correct}/${total} · streak ${dailyStreak()} day(s)`;
    }
    quiz = null;
    save();
    const lvAfter = levelInfo("ALL");
    const reward = { xp: lvAfter.xp - lvBefore.xp, before: lvBefore, after: lvAfter,
      badges: badgeList().filter((b) => b.got && !badgesBefore.has(b.name)) };
    history.replaceState({ v: "results" }, "");
    renderResults(answered, correct, total, weeklyNote, reward);
  }

  function renderResults(items, correct, total, note, reward) {
    const score = pct(correct, total);
    const passed = score >= PASSING;
    const wrong = items.filter((it) => it.picked !== it.q.answer);
    window.scrollTo(0, 0);
    app.innerHTML = `
      <div class="card">
        <h2>Session result</h2>
        <div class="score ${passed ? "pass" : "fail"}">${score}%</div>
        <p class="muted">${correct} of ${total} correct · passing mark is ${PASSING}%</p>
        ${reward && reward.xp > 0 ? `<div class="reward ${reward.after.level > reward.before.level ? "lvup" : ""}">
          <div class="xp-gain">+${reward.xp.toLocaleString()} XP</div>
          ${reward.after.level > reward.before.level ? `<div class="lvup-text">⬆️ LEVEL UP! Lv ${reward.before.level} → Lv ${reward.after.level}${reward.after.name !== reward.before.name ? ` · New rank: ${reward.after.emblem} ${esc(reward.after.name)}` : ""}</div>` : ""}
          <div class="progress xp"><div style="width:${Math.round(reward.after.progress * 100)}%"></div></div>
          <div class="muted small">${reward.after.emblem} ${esc(reward.after.name)} · Lv ${reward.after.level}${reward.after.next ? ` · ${(reward.after.next - reward.after.xp).toLocaleString()} XP to next level` : ""}</div>
          ${reward.badges.map((b) => `<div class="new-badge">${b.e} Badge unlocked: <strong>${esc(b.name)}</strong></div>`).join("")}
        </div>` : ""}
        ${note ? `<p class="tag weekly-tag">${note.startsWith("Daily") ? "📘" : note.startsWith("Board") ? "🎯" : note.startsWith("Side") ? "🗺️" : "🏆"} ${esc(note)}</p>` : ""}
        <div class="actions">
          ${wrong.length ? `<button class="btn" id="retry">Retry the ${wrong.length} I missed</button>` : ""}
          <button class="btn ${wrong.length ? "ghost" : ""}" id="again">New session</button>
          <button class="btn ghost" id="stats">See progress</button>
        </div>
      </div>
      <div class="card">
        <div class="row-between"><h2>Review</h2>
          ${wrong.length && wrong.length < items.length ? `<label class="row small"><input type="checkbox" id="onlyWrong" /> Mistakes only</label>` : ""}</div>
        ${items.length ? items.map((it, k) => {
          const ok = it.picked === it.q.answer;
          return `<div class="review-item${ok ? " is-ok" : ""}">
            <div><span class="${ok ? "ok" : "no"}">${ok ? "✓" : "✗"}</span> <strong>${k + 1}.</strong> ${esc(it.q.q)}</div>
            <div class="muted">Your answer: ${it.picked === null ? "none" : esc(it.q.choices[it.picked])} · Correct: ${esc(it.q.choices[it.q.answer])}</div>
            <div class="solution">${esc(it.q.solution)}</div>
          </div>`;
        }).join("") : `<p class="muted">No items answered.</p>`}
      </div>`;
    app.querySelector("#again").addEventListener("click", () => go("home"));
    app.querySelector("#stats").addEventListener("click", () => go("stats"));
    const retry = app.querySelector("#retry");
    if (retry) retry.addEventListener("click", () => startSession(shuffle(wrong.map((it) => it.q)), "practice", setup.minutesPerItem, {}));
    const ow = app.querySelector("#onlyWrong");
    if (ow) ow.addEventListener("change", () => app.classList.toggle("only-wrong", ow.checked));
  }

  // ---------- saved questions ----------
  const savedList = () => Object.keys(store.saved).map((id) => BY_ID.get(id)).filter(Boolean);
  function renderSaved() {
    stopTimer();
    const list = savedList().sort((a, b) => store.saved[b.id] - store.saved[a.id]);
    app.innerHTML = `
      <h2>Saved questions</h2>
      <p class="sub">Questions you starred during practice. Tap ☆ Save on a question to add it.</p>
      <div class="card">
        ${list.length ? `<div class="actions"><button class="btn" id="savedGo">Practice all ${list.length}</button></div>
        <table class="saved-table">${list.map((q) => `<tr><td><span class="tag">${q.subject}</span> <span class="muted small">${esc(q.topic)}</span><div>${esc(q.q.length > 140 ? q.q.slice(0, 140) + "…" : q.q)}</div></td><td><button class="btn ghost" data-unsave="${esc(q.id)}" aria-label="Remove from saved">Remove</button></td></tr>`).join("")}</table>`
        : `<p class="muted">Nothing saved yet. While practicing, tap ☆ Save to collect hard or interesting questions here.</p>`}
      </div>`;
    const g = app.querySelector("#savedGo");
    if (g) g.addEventListener("click", () => startSession(shuffle(list).slice(0, 50), "practice", setup.minutesPerItem, {}));
    app.querySelectorAll("[data-unsave]").forEach((b) => b.addEventListener("click", () => { delete store.saved[b.dataset.unsave]; save(); renderSaved(); }));
  }

  // ---------- smart drill: weighted towards weak topics ----------
  function smartPool(match) {
    const byTopic = {};
    QUESTIONS.forEach((q) => { const a = store.attempts[q.id]; if (a) { const t = (byTopic[q.topic] = byTopic[q.topic] || { n: 0, c: 0 }); t.n += a.seen; t.c += a.correct; } });
    const weight = (q) => {
      const t = byTopic[q.topic];
      const acc = t ? (t.c + 1) / (t.n + 2) : 0.5; // topics you never tried count as 50%
      let w = Math.pow(1 - acc, 2) + 0.05;
      const a = store.attempts[q.id];
      if (a && a.lastCorrect) w *= 0.3; // already got this one right last time
      return w;
    };
    return QUESTIONS.filter((q) => !match || match(q)).map((q) => ({ q, w: weight(q) }));
  }
  function weightedPick(items, k) {
    const out = [], pool = items.slice();
    while (out.length < k && pool.length) {
      let r = Math.random() * pool.reduce((s, x) => s + x.w, 0), i = 0;
      for (; i < pool.length - 1; i++) { r -= pool[i].w; if (r <= 0) break; }
      out.push(pool.splice(i, 1)[0].q);
    }
    return out;
  }
  function startSmart(match) {
    const qs = weightedPick(smartPool(typeof match === "function" ? match : null), 20);
    if (!qs.length) { alertBox("No questions available."); return; }
    startSession(qs, "practice", setup.minutesPerItem, {});
  }

  // ---------- settings ----------
  function renderSettings() {
    stopTimer();
    const th = store.prefs.theme || "system";
    app.innerHTML = `
      <h2>Settings</h2>
      <div class="card">
        <h3>Appearance</h3>
        <div class="chips" role="radiogroup" aria-label="Theme">
          ${[["system", "Match phone"], ["light", "Light"], ["dark", "Dark"]].map(([v, l]) => `<button class="chip ${th === v ? "on" : ""}" role="radio" aria-checked="${th === v}" data-theme-set="${v}">${l}</button>`).join("")}
        </div>
        <h3 style="margin-top:18px">Practice</h3>
        <label class="toggle-row"><input type="checkbox" id="prefExplain" ${store.prefs.noExplain ? "" : "checked"}> <span>Show the explanation right after I answer<br><span class="muted small">Off: the right and wrong colors still show, but the explanation waits behind a button.</span></span></label>
      </div>`;
    app.querySelectorAll("[data-theme-set]").forEach((b) => b.addEventListener("click", () => {
      store.prefs.theme = b.dataset.themeSet === "system" ? undefined : b.dataset.themeSet; save(); applyTheme(); renderSettings();
    }));
    app.querySelector("#prefExplain").addEventListener("change", (e) => { store.prefs.noExplain = !e.target.checked; save(); });
  }

  function renderStats() {
    stopTimer();
    const bySubj = {};
    QUESTIONS.forEach((q) => {
      const s = (bySubj[q.subject] = bySubj[q.subject] || { total: 0, seen: 0, attempts: 0, correct: 0 });
      s.total++;
      const a = store.attempts[q.id];
      if (a) { s.seen++; s.attempts += a.seen; s.correct += a.correct; }
    });
    const byTopic = {};
    QUESTIONS.forEach((q) => {
      const a = store.attempts[q.id];
      if (!a) return;
      const t = (byTopic[q.topic] = byTopic[q.topic] || { attempts: 0, correct: 0 });
      t.attempts += a.seen; t.correct += a.correct;
    });
    const weak = Object.entries(byTopic).sort((x, y) => pct(x[1].correct, x[1].attempts) - pct(y[1].correct, y[1].attempts)).slice(0, 5);

    const tot = tally(QUESTIONS);
    const overall = tot.attempts ? pct(tot.correct, tot.attempts) : null;
    const col = (p) => (p >= 75 ? "good" : p >= 50 ? "mid" : "low");
    const R = 52, C = 2 * Math.PI * R;
    const gauge = `<svg class="gauge" viewBox="0 0 140 140" role="img" aria-label="Overall accuracy ${overall === null ? "not yet available" : overall + " percent"}">
        <circle cx="70" cy="70" r="${R}" class="g-bg"/>
        ${overall === null ? "" : `<circle cx="70" cy="70" r="${R}" class="g-fg ${col(overall)}" stroke-dasharray="${(C * overall / 100).toFixed(1)} ${C.toFixed(1)}" transform="rotate(-90 70 70)"/>`}
        <text x="70" y="74" text-anchor="middle" class="g-num">${overall === null ? "–" : overall + "%"}</text>
        <text x="70" y="94" text-anchor="middle" class="g-lbl">accuracy</text></svg>`;
    const msg = overall === null ? "Answer a few questions to see your accuracy." : overall >= 75 ? "Strong. Keep the review going." : overall >= 50 ? "Getting there. Work on the red and amber topics." : "Keep practicing. The weakest topics are below.";
    const areaRows = [];
    Object.keys(SUBJECTS).forEach((c) => {
      const qs = QUESTIONS.filter((q) => q.subject === c);
      (AREAS[c] || []).forEach(([a]) => { const sub = qs.filter((q) => areaOf(q) === a); const t = tally(sub); if (t.total) areaRows.push({ c, a, t }); });
    });
    const weakestArea = areaRows.filter((r) => r.t.attempts >= 3).sort((x, y) => pct(x.t.correct, x.t.attempts) - pct(y.t.correct, y.t.attempts))[0];

    app.innerHTML = `
      <div class="card gauge-card">
        ${gauge}
        <div>
          <strong>${tot.attempts} answers · ${tot.seen}/${tot.total} items covered</strong>
          <p class="muted">${msg}</p>
          ${weakestArea ? `<button class="btn" id="drillWeak">Drill my weakest: ${esc(weakestArea.a)} (${pct(weakestArea.t.correct, weakestArea.t.attempts)}%)</button>` : ""}
        </div>
      </div>
      <div class="card">
        <h2>Accuracy by topic area</h2>
        ${areaRows.some((r) => r.t.attempts) ? areaRows.map((r) => { const p = r.t.attempts ? pct(r.t.correct, r.t.attempts) : 0; return `<div class="bar-row"><div class="bar-top"><span>${esc(r.a)} <span class="muted small">· ${r.c}</span></span><span>${accText(r.t)}</span></div><div class="bar"><div class="${r.t.attempts ? col(p) : ""}" style="width:${p}%"></div></div></div>`; }).join("") : `<p class="muted">No answers yet.</p>`}
      </div>
      <div class="card">
        <h2>Progress by subject</h2>
        <table>
          <tr><th>Subject / topic</th><th>Covered</th><th>Accuracy</th></tr>
          ${Object.keys(SUBJECTS).map((c) => {
            const s = bySubj[c] || { total: 0, seen: 0, attempts: 0, correct: 0 };
            const qs = QUESTIONS.filter((q) => q.subject === c);
            const rows = (AREAS[c] || []).map(([a]) => [a, tally(qs.filter((q) => areaOf(q) === a))]).filter(([, t]) => t.total);
            return `<tr class="subj-row"><td>${c}</td><td>${s.seen}/${s.total}</td><td>${s.attempts ? pct(s.correct, s.attempts) + "%" : "–"}</td></tr>` +
              rows.map(([a, t]) => `<tr class="area-tr"><td>${esc(a)}</td><td>${t.seen}/${t.total}</td><td>${accText(t)}</td></tr>`).join("");
          }).join("")}
        </table>
      </div>
      <div class="card">
        <h2>Topics to work on</h2>
        ${weak.length ? `<table><tr><th>Topic</th><th>Accuracy</th></tr>${weak.map(([t, v]) => `<tr><td>${esc(t)}</td><td>${pct(v.correct, v.attempts)}%</td></tr>`).join("")}</table>` : `<p class="muted">Answer some questions first.</p>`}
      </div>
      <div class="card">
        <h2>Recent sessions</h2>
        ${store.sessions.length ? `<table><tr><th>Date</th><th>Mode</th><th>Subjects</th><th>Score</th></tr>
          ${store.sessions.slice(0, 10).map((s) => `<tr><td>${new Date(s.date).toLocaleDateString()}</td><td>${s.mode}</td><td>${s.subjects.join(", ")}</td><td class="${pct(s.correct, s.total) >= PASSING ? "ok" : "no"}">${s.correct}/${s.total}</td></tr>`).join("")}
        </table>` : `<p class="muted">No sessions yet.</p>`}
        <div class="actions"><button class="btn ghost" id="reset">Reset progress</button></div>
      </div>`;
    const dw = app.querySelector("#drillWeak");
    if (dw) dw.addEventListener("click", () => { const w = weakestArea; startQuiz((q) => q.subject === w.c && areaOf(q) === w.a); });
    app.querySelector("#reset").addEventListener("click", (e) => {
      if (e.target.dataset.confirm) {
        store = { attempts: {}, sessions: [], weekly: {}, daily: {}, board: {}, quest: null, saved: store.saved, prefs: store.prefs }; save(); renderStats();
      } else {
        e.target.dataset.confirm = "1"; e.target.textContent = "Click again to erase all progress";
      }
    });
  }

  function renderRefs() {
    stopTimer();
    app.innerHTML = `
      <h2>My PDFs</h2>
      <p class="sub">Keep your own review PDFs here to read them next to your practice. They are not part of the app.</p>
      <div class="card"><div id="mypdfs"></div></div>`;
    renderMyPdfs(app.querySelector("#mypdfs"));
  }

  // ---------- full version: unlock codes ----------
  const PRO_KEYS = { token: "ark-pro-token", bundle: "ark-pro-bundle", code: "ark-pro-code", device: "ark-device-id", checked: "ark-pro-checked" };
  function deviceId() {
    let d = localStorage.getItem(PRO_KEYS.device);
    if (!d) {
      d = (crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2));
      localStorage.setItem(PRO_KEYS.device, d);
    }
    return d;
  }
  const proCounts = () => self.PRO_COUNTS || null;
  function freeBanner() {
    const c = proCounts();
    const full = c ? c.freeFixed + c.fixed : 0, gen = c ? c.freeTemplates + c.templates : 0;
    return `<div class="card unlock-banner">
        <div><strong>Free version</strong>
          <div class="muted small">${c ? `You have ${c.freeFixed} questions and ${c.freeTemplates} random-number sets. The full version has ${full.toLocaleString()} worked problems and ${gen} random-number sets` : "The full version has the whole question bank"}, timed mock exams and Hard mode.</div></div>
        <button class="btn" id="goUnlock">Unlock</button>
      </div>`;
  }
  async function fetchBundle(token) {
    const r = await fetch(API + "/pro", { headers: { Authorization: "Bearer " + token }, cache: "no-store" });
    if (r.status === 401 || r.status === 403) { const d = await r.json().catch(() => ({})); const e = new Error(d.error || "Not unlocked."); e.revoked = true; throw e; }
    if (!r.ok) throw new Error("Server error " + r.status + ". Try again later.");
    return r.text();
  }
  function saveBundle(token, bundle, code) {
    localStorage.setItem(PRO_KEYS.bundle, bundle);
    localStorage.setItem(PRO_KEYS.token, token);
    if (code) localStorage.setItem(PRO_KEYS.code, code);
    localStorage.setItem(PRO_KEYS.checked, String(Date.now()));
  }
  function clearPro() { [PRO_KEYS.token, PRO_KEYS.bundle, PRO_KEYS.code, PRO_KEYS.checked].forEach((k) => localStorage.removeItem(k)); }
  // Once a day, refresh the full version so new questions arrive and turned-off codes stop working.
  async function refreshPro() {
    const token = localStorage.getItem(PRO_KEYS.token);
    if (PRO.full || !token || !navigator.onLine) return;
    if (Date.now() - (+localStorage.getItem(PRO_KEYS.checked) || 0) < 86400000) return;
    try { saveBundle(token, await fetchBundle(token)); }
    catch (e) { if (e.revoked) { clearPro(); showUpdate("The full version was turned off on this phone: " + esc(e.message), "OK", () => location.reload()); } }
  }
  function renderUnlock() {
    stopTimer();
    const c = proCounts();
    const code = localStorage.getItem(PRO_KEYS.code) || "";
    const buy = [self.BUY_GUMROAD_URL && `<a class="btn" href="${esc(self.BUY_GUMROAD_URL)}" target="_blank" rel="noopener">Buy with card or e-wallet (Gumroad)</a>`,
      self.BUY_FACEBOOK_URL && `<a class="btn ghost" href="${esc(self.BUY_FACEBOOK_URL)}" target="_blank" rel="noopener">Pay by GCash or Maya (message us)</a>`].filter(Boolean).join("");
    if (PRO.full) { app.innerHTML = `<h2>Full version</h2><p class="sub">This copy runs with every question.</p>`; return; }
    if (isPro()) {
      app.innerHTML = `
        <h2>Full version</h2>
        <div class="card"><strong>Unlocked on this phone ✓</strong>
          <div class="muted small">${QUESTIONS.length.toLocaleString()} questions loaded, mock exams and Hard mode on.${code ? ` Code ending in ${esc(code.slice(-4))}.` : ""}</div>
          <p class="muted small">To use it on another phone, enter the same code there. One code works on a limited number of phones.</p>
          <div class="actions"><button class="btn ghost" id="proRefresh">Check for new questions</button><button class="link" id="proRemove">Remove from this phone</button></div>
          <div id="proMsg" class="muted small"></div>
        </div>`;
      app.querySelector("#proRefresh").addEventListener("click", async () => {
        const m = app.querySelector("#proMsg"); m.textContent = "Checking…";
        try { saveBundle(localStorage.getItem(PRO_KEYS.token), await fetchBundle(localStorage.getItem(PRO_KEYS.token))); m.textContent = "Up to date. Reloading…"; setTimeout(() => location.reload(), 600); }
        catch (e) { m.textContent = e.message; if (e.revoked) { clearPro(); setTimeout(() => location.reload(), 1500); } }
      });
      app.querySelector("#proRemove").addEventListener("click", (e) => {
        if (!confirmTap(e.target, "Tap again to remove")) return;
        clearPro(); location.reload();
      });
      return;
    }
    app.innerHTML = `
      <h2>Unlock the full version</h2>
      <div class="card">
        <ul class="perks">
          <li>${c ? `${(c.freeFixed + c.fixed).toLocaleString()} worked problems (free: ${c.freeFixed})` : "The whole question bank"}, with solutions</li>
          <li>${c ? `${c.freeTemplates + c.templates} random-number problem sets (free: ${c.freeTemplates}), new numbers every session` : "Every random-number problem set"}</li>
          <li>Timed mock exams with a question grid and flags</li>
          <li>Hard mode, Hard weekly challenges and board-type problems</li>
          <li>Works offline once unlocked</li>
        </ul>
        ${self.PRICE_TEXT ? `<p><strong>${esc(self.PRICE_TEXT)}</strong></p>` : ""}
        ${buy ? `<div class="actions">${buy}</div>` : ""}
      </div>
      <div class="card">
        <h3 class="grp">Have a code?</h3>
        <p class="muted small">Enter the code you received after paying (an AP-… code, or your Gumroad license key).</p>
        <input id="code" type="text" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="AP-XXXX-XXXX-XXXX-XXXX" value="" />
        <div class="actions"><button class="btn" id="doUnlock">Unlock</button></div>
        <div id="unlockMsg" class="muted small" role="status"></div>
      </div>`;
    const msg = app.querySelector("#unlockMsg"), btn = app.querySelector("#doUnlock"), input = app.querySelector("#code");
    const run = async () => {
      const code = input.value.trim();
      if (!code) { msg.textContent = "Enter your code."; return; }
      if (!navigator.onLine) { msg.textContent = "Connect to the internet to unlock. After that it works offline."; return; }
      btn.disabled = true; msg.textContent = "Checking your code…";
      try {
        const r = await fetch(API + "/unlock", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ code, device: deviceId() }) });
        const d = await r.json().catch(() => ({}));
        if (!r.ok || !d.token) throw new Error(d.error || "Could not unlock (error " + r.status + ").");
        msg.textContent = "Code accepted. Downloading the full question bank…";
        saveBundle(d.token, await fetchBundle(d.token), code);
        msg.textContent = "Unlocked! Reloading…";
        setTimeout(() => location.reload(), 500);
      } catch (e) {
        msg.textContent = e.message === "Failed to fetch" ? "Could not reach the server. Check your connection and try again." : e.message;
        btn.disabled = false;
      }
    };
    btn.addEventListener("click", run);
    input.addEventListener("keydown", (e) => { if (e.key === "Enter") run(); });
  }

  // ---------- My PDFs: files the user loads from their own phone, kept in IndexedDB on that device ----------
  const DB_NAME = "arkipasa-files";
  function db() {
    return new Promise((res, rej) => {
      const r = indexedDB.open(DB_NAME, 1);
      r.onupgradeneeded = () => r.result.createObjectStore("pdfs", { keyPath: "name" });
      r.onsuccess = () => res(r.result);
      r.onerror = () => rej(r.error);
    });
  }
  async function tx(mode, fn) {
    const d = await db();
    return new Promise((res, rej) => {
      const t = d.transaction("pdfs", mode);
      const out = fn(t.objectStore("pdfs"));
      t.oncomplete = () => res(out && out.result !== undefined ? out.result : undefined);
      t.onerror = () => rej(t.error);
    });
  }
  const listPdfs = () => tx("readonly", (s) => s.getAll());
  const putPdf = (name, blob) => tx("readwrite", (s) => s.put({ name, blob, size: blob.size, added: Date.now() }));
  const delPdf = (name) => tx("readwrite", (s) => s.delete(name));

  async function renderMyPdfs(box) {
    let files = [];
    try { files = await listPdfs(); } catch (_) { box.innerHTML = `<p class="muted">This browser can't store files.</p>`; return; }
    box.innerHTML = `
      <p class="muted small">Load your own reviewer PDFs from this phone. They stay on this device only and are never uploaded.</p>
      <label class="btn ghost filebtn">Add PDFs from this phone<input type="file" id="pdfIn" accept="application/pdf" multiple hidden /></label>
      ${files.length ? files.sort((a, b) => a.name.localeCompare(b.name)).map((f) => `
        <div class="ref row-between">
          <a href="#" data-open="${esc(f.name)}">${esc(f.name)}</a>
          <span class="muted small">${(f.size / 1048576).toFixed(1)} MB <button class="link" data-del="${esc(f.name)}">Remove</button></span>
        </div>`).join("") : `<p class="muted">No PDFs added yet.</p>`}`;
    box.querySelector("#pdfIn").addEventListener("change", async (e) => {
      for (const f of e.target.files) await putPdf(f.name, f);
      renderMyPdfs(box);
    });
    box.querySelectorAll("[data-open]").forEach((a) => a.addEventListener("click", async (e) => {
      e.preventDefault();
      const f = (await listPdfs()).find((x) => x.name === a.dataset.open);
      if (f) window.open(URL.createObjectURL(f.blob), "_blank");
    }));
    box.querySelectorAll("[data-del]").forEach((b) => b.addEventListener("click", async () => {
      await delPdf(b.dataset.del); renderMyPdfs(box);
    }));
  }

  // ---------- nav ----------
  // Leaving a session keeps it saved; Home offers "Continue". The phone's Back button moves between screens.
  const VIEWS = { home: renderHome, daily: renderDaily, board: renderBoard, hero: renderHero, quest: renderQuest, stats: renderStats, saved: renderSaved, settings: renderSettings, refs: renderRefs, unlock: renderUnlock, ...(window.EXTRA_VIEWS || {}) };
  function pushView(v) {
    if (!history.state || history.state.v !== v) history.pushState({ v }, "");
    markNav(v);
  }
  function markNav(v) {
    let inMore = false;
    document.querySelectorAll(".mainnav [data-go], #moreMenu [data-go]").forEach((b) => {
      const on = b.dataset.go === v;
      if (on) b.setAttribute("aria-current", "page"); else b.removeAttribute("aria-current");
      if (on && b.closest("#moreMenu")) inMore = true;
    });
    // The More tab lights up when the open screen is one of the items under it.
    const mb = document.getElementById("moreBtn");
    if (mb) { if (inMore) mb.setAttribute("aria-current", "page"); else mb.removeAttribute("aria-current"); }
  }
  // ---------- More menu (sheet from the bottom on phones, dropdown on wider screens) ----------
  const moreBtn = document.getElementById("moreBtn"), moreMenu = document.getElementById("moreMenu"), moreShade = document.getElementById("moreShade");
  function setMore(open) {
    if (!moreMenu) return;
    moreMenu.hidden = !open; moreShade.hidden = !open;
    moreBtn.setAttribute("aria-expanded", String(open));
    if (open) { const first = moreMenu.querySelector("[aria-current]") || moreMenu.querySelector("button"); if (first) first.focus(); }
  }
  if (moreBtn) {
    moreBtn.addEventListener("click", (e) => { e.stopPropagation(); setMore(moreMenu.hidden); });
    moreShade.addEventListener("click", () => setMore(false));
    moreMenu.addEventListener("click", (e) => { if (e.target.closest("[data-go]")) setMore(false); });
    document.addEventListener("click", (e) => { if (!moreMenu.hidden && !moreMenu.contains(e.target)) setMore(false); });
    document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !moreMenu.hidden) { setMore(false); moreBtn.focus(); } });
  }
  function show(v) {
    stopTimer();
    app.classList.remove("only-wrong");
    if (quiz) {
      // The exam clock pauses while you are on another screen of the app.
      if (quiz.mode === "exam") quiz.pausedLeft = secondsLeft();
      saveQuiz(); quiz = null;
    }
    markNav(v);
    (VIEWS[v] || renderHome)();
    window.scrollTo(0, 0);
  }
  function go(v) { pushView(v); show(v); }
  document.querySelectorAll("[data-go]").forEach((el) => el.addEventListener("click", () => go(el.dataset.go)));
  window.addEventListener("popstate", (e) => {
    const v = (e.state && e.state.v) || "home";
    setMore(false);
    if (v === "quiz") { if (!quiz) { if (loadQuiz()) resumeQuiz(); else show("home"); } return; }
    show(v);
  });
  document.addEventListener("visibilitychange", () => { if (document.hidden) saveQuiz(); });

  // ---------- version & updates ----------
  const APP_VERSION = window.APP_VERSION || "0.0.0";
  const verEl = document.getElementById("ver");
  if (verEl) verEl.textContent = `v${APP_VERSION}${IS_APK ? " (Android)" : ""}`;
  const privacy = document.getElementById("privacyLink");
  if (privacy && IS_APK) privacy.href = "https://markybadz.github.io/arkipasa/privacy/";
  const newer = (a, b) => { // is version a newer than b?
    const pa = String(a).replace(/^v/, "").split(".").map(Number), pb = String(b).replace(/^v/, "").split(".").map(Number);
    for (let i = 0; i < 3; i++) { if ((pa[i] || 0) !== (pb[i] || 0)) return (pa[i] || 0) > (pb[i] || 0); }
    return false;
  };
  function showUpdate(text, label, onClick) {
    let bar = document.getElementById("update");
    if (!bar) { bar = document.createElement("div"); bar.id = "update"; document.body.appendChild(bar); }
    bar.innerHTML = `<span>${text}</span><button class="btn" id="doUpdate">${label}</button><button class="link" id="laterUpdate">Later</button>`;
    bar.querySelector("#doUpdate").addEventListener("click", onClick);
    bar.querySelector("#laterUpdate").addEventListener("click", () => bar.remove());
  }
  async function latestWebVersion() {
    try {
      const t = await (await fetch((SITE ? SITE + "/" : "") + "version.js", { cache: "no-store" })).text();
      const m = t.match(/APP_VERSION\s*=\s*"([^"]+)"/);
      return m ? m[1] : null;
    } catch (_) { return null; }
  }
  // The Android app checks the website's version.js and offers the new APK from the site.
  async function checkApkUpdate() {
    let v = null;
    if (self.SITE_URL) v = await latestWebVersion();
    else {
      try { const r = await fetch(RELEASES_API, { headers: { Accept: "application/vnd.github+json" } }); if (r.ok) v = (await r.json()).tag_name; } catch (_) { /* offline */ }
    }
    if (v && newer(v, APP_VERSION)) {
      showUpdate(`Update available: v${esc(v)} (you have v${APP_VERSION}).`, "Download", () => window.open(APK_URL, "_blank"));
    }
  }

  refreshPro();
  if (IS_APK) {
    if (!STORE_BUILD) checkApkUpdate();
  } else if ("serviceWorker" in navigator && location.protocol !== "file:") {
    navigator.serviceWorker.register("sw.js").then((reg) => {
      const offer = (w) => showUpdate("A new version of ArkiPasa is ready.", "Refresh", () => w.postMessage("skipWaiting"));
      if (reg.waiting && navigator.serviceWorker.controller) offer(reg.waiting);
      reg.addEventListener("updatefound", () => {
        const w = reg.installing;
        w && w.addEventListener("statechange", () => { if (w.state === "installed" && navigator.serviceWorker.controller) offer(w); });
      });
      const check = async () => { const v = await latestWebVersion(); if (v && v !== APP_VERSION) reg.update(); };
      check();
      setInterval(check, 30 * 60 * 1000);
    }).catch(() => {});
    // Reload only when an update replaces a running version. On the very first visit the new worker
    // takes control silently, so a first-time user is not thrown back to Home mid-click.
    let reloading = false;
    const hadController = !!navigator.serviceWorker.controller;
    navigator.serviceWorker.addEventListener("controllerchange", () => { if (hadController && !reloading) { reloading = true; location.reload(); } });
  }

  // ---------- install on phones (PWA) ----------
  let installEvt = null;
  const standalone = window.matchMedia("(display-mode: standalone)").matches || navigator.standalone;
  const isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent);
  function showInstall(html, onClick) {
    if (IS_APK || standalone || localStorage.getItem("ark-install-dismissed")) return;
    let bar = document.getElementById("install");
    if (!bar) { bar = document.createElement("div"); bar.id = "install"; document.body.appendChild(bar); }
    bar.innerHTML = `<span>${html}</span>${onClick ? `<button class="btn" id="doInstall">Install</button>` : ""}<button class="link" id="noInstall">Not now</button>`;
    if (onClick) bar.querySelector("#doInstall").addEventListener("click", onClick);
    bar.querySelector("#noInstall").addEventListener("click", () => { localStorage.setItem("ark-install-dismissed", "1"); bar.remove(); });
  }
  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    installEvt = e;
    showInstall("Install ArkiPasa on this phone. It works offline.", async () => {
      installEvt.prompt();
      await installEvt.userChoice;
      installEvt = null;
      const bar = document.getElementById("install"); if (bar) bar.remove();
    });
  });
  if (isIOS && !standalone) {
    // Facebook, Messenger, Instagram, TikTok… open links in their own browser, which can't add to the Home Screen.
    const inApp = /FBAN|FBAV|FB_IAB|Messenger|Instagram|Line\/|TikTok|musical_ly|BytedanceWebview|Twitter|Snapchat|GSA\//i.test(navigator.userAgent);
    showInstall(inApp
      ? "To install on iPhone, open this page in <strong>Safari</strong> first. <a href=\"install/#ios\">How</a>"
      : "Install on iPhone: tap <strong>•••</strong> or <strong>Share</strong>, then <strong>Add to Home Screen</strong>. <a href=\"install/#ios\">Step by step</a>");
  }

  history.replaceState({ v: "home" }, "");
  markNav("home");
  renderHome();
})();
