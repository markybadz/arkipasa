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

  // ---------- storage ----------
  function load() {
    try {
      const s = JSON.parse(localStorage.getItem(STORE_KEY));
      if (s && s.attempts && s.sessions) { s.weekly = s.weekly || {}; s.daily = s.daily || {}; return s; }
    } catch (_) { /* ignore */ }
    return { attempts: {}, sessions: [], weekly: {}, daily: {} };
  }
  function save() { localStorage.setItem(STORE_KEY, JSON.stringify(store)); }
  let store = load();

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

  // ---------- levels (from weekly challenges completed) ----------
  // Each completed weekly challenge = (50 XP + 10 XP per correct answer) × difficulty bonus
  // (Easy ×1, Medium ×1.5, Hard ×2). Best attempt per week, subject and difficulty counts.
  const LEVELS = [
    [0, "Reviewee"], [150, "Drafter"], [400, "Code Master"], [800, "Mock Topnotcher"],
    [1400, "Board Ready"], [2200, "Board Passer"], [3200, "Topnotcher"],
  ];
  const challengeXp = (r, diff) => Math.round((50 + 10 * (r.correct || 0)) * DIFFS[diff][1]);
  // track = "ALL" for the overall level, or a subject code for that subject's own level.
  // A subject's XP comes from its own weekly challenges; the overall level counts every challenge.
  function levelInfo(track = "ALL") {
    const entries = Object.entries(store.weekly || {}).map(([k, r]) => [parseKey(k), r]).filter(([k]) => track === "ALL" || k.track === track);
    const xp = entries.reduce((a, [k, r]) => a + challengeXp(r, k.diff), 0);
    let i = 0;
    while (i + 1 < LEVELS.length && xp >= LEVELS[i + 1][0]) i++;
    const [base, name] = LEVELS[i];
    const next = LEVELS[i + 1];
    return { xp, level: i + 1, name, next: next ? next[0] : null, nextName: next ? next[1] : null,
      progress: next ? (xp - base) / (next[0] - base) : 1, done: entries.length };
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
          <div class="muted small">${paused.weekly ? "Weekly challenge" : paused.daily ? "Daily lesson" : paused.mode === "exam" ? "Mock exam" : "Practice"} · item ${paused.i + 1} of ${paused.items.length} · ${pausedAnswered} answered${paused.mode === "exam" ? ` · ${fmtTime(paused.pausedLeft != null ? paused.pausedLeft : Math.max(0, Math.round((paused.deadline - Date.now()) / 1000)))} left` : ""}</div>
        </div>
        <div class="actions tight">
          <button class="btn" id="resume">Continue</button>
          <button class="link" id="discard">Discard</button>
        </div>
      </div>` : ""}
      <div class="card level">
        <div class="lvl-badge">${lv.level}</div>
        <div class="lvl-body">
          <strong>Overall · Level ${lv.level} · ${lv.name}</strong>
          <div class="progress"><div style="width:${Math.round(lv.progress * 100)}%"></div></div>
          <div class="muted small">${lv.xp} XP · ${lv.done} challenge${lv.done === 1 ? "" : "s"} done${lv.next ? ` · ${lv.next - lv.xp} XP to ${lv.nextName}` : " · Max level!"}</div>
        </div>
      </div>
      <div class="grid subj-levels">
        ${subjLv.map(([c, l, st]) => `
          <div class="card level small-level">
            <div class="lvl-badge sm">${l.level}</div>
            <div class="lvl-body">
              <strong>${c}</strong> <span class="muted small">· ${l.name}</span>
              <div class="progress"><div style="width:${Math.round(l.progress * 100)}%"></div></div>
              <div class="muted small">${l.xp} XP · streak ${st} wk${l.next ? ` · ${l.next - l.xp} to next` : ""}</div>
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
        ${it.order.map((ci, pos) => {
          let cls = "choice";
          if (reveal) {
            if (ci === it.q.answer) cls += " right";
            else if (ci === it.picked) cls += " wrong";
          } else if (ci === it.picked) cls += " picked";
          return `<button class="${cls}" data-ci="${ci}" aria-pressed="${ci === it.picked}" ${reveal ? "disabled" : ""}><span class="key">${LETTERS[pos]}.</span>${esc(it.q.choices[ci])}</button>`;
        }).join("")}
        ${reveal ? `<div class="solution" role="status"><strong>${it.picked === it.q.answer ? "Correct." : "Not quite."}</strong> ${esc(it.q.solution)}</div>` : ""}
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

  // Add one item's result to progress, once. Practice items are saved as soon as they're answered.
  function recordAttempt(it, noSave) {
    if (it.recorded) return;
    const ok = it.picked === it.q.answer;
    const a = store.attempts[it.q.id] || { seen: 0, correct: 0 };
    a.seen++; if (ok) a.correct++;
    a.lastCorrect = ok;
    store.attempts[it.q.id] = a;
    it.recorded = true;
    if (!noSave) save();
  }

  function finishQuiz() {
    stopTimer();
    clearQuiz();
    if (!quiz) return renderHome();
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
        date: new Date().toISOString(), mode: quiz.mode,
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
        + (after.level > before.level ? ` · Level up! ${trackName} Level ${after.level}: ${after.name}` : ` · ${trackName} Level ${after.level}: ${after.name}`);
    }
    if (quiz.daily) {
      const prev = store.daily[quiz.daily];
      if (!prev || correct > prev.correct) store.daily[quiz.daily] = { correct, total, date: new Date().toISOString() };
      save();
      weeklyNote = `Daily lesson ${quiz.daily}: ${correct}/${total} · streak ${dailyStreak()} day(s)`;
    }
    quiz = null;
    history.replaceState({ v: "results" }, "");
    renderResults(answered, correct, total, weeklyNote);
  }

  function renderResults(items, correct, total, note) {
    const score = pct(correct, total);
    const passed = score >= PASSING;
    const wrong = items.filter((it) => it.picked !== it.q.answer);
    window.scrollTo(0, 0);
    app.innerHTML = `
      <div class="card">
        <h2>Session result</h2>
        <div class="score ${passed ? "pass" : "fail"}">${score}%</div>
        <p class="muted">${correct} of ${total} correct · passing mark is ${PASSING}%</p>
        ${note ? `<p class="tag weekly-tag">${note.startsWith("Daily") ? "📘" : "🏆"} ${esc(note)}</p>` : ""}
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

    app.innerHTML = `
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
    app.querySelector("#reset").addEventListener("click", (e) => {
      if (e.target.dataset.confirm) {
        store = { attempts: {}, sessions: [], weekly: {}, daily: {} }; save(); renderStats();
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
  const VIEWS = { home: renderHome, daily: renderDaily, stats: renderStats, refs: renderRefs, unlock: renderUnlock, ...(window.EXTRA_VIEWS || {}) };
  function pushView(v) {
    if (!history.state || history.state.v !== v) history.pushState({ v }, "");
    markNav(v);
  }
  function markNav(v) {
    document.querySelectorAll("nav [data-go]").forEach((b) => {
      if (b.dataset.go === v) b.setAttribute("aria-current", "page"); else b.removeAttribute("aria-current");
    });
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
    if (v === "quiz") { if (!quiz) { if (loadQuiz()) resumeQuiz(); else show("home"); } return; }
    show(v);
  });
  document.addEventListener("visibilitychange", () => { if (document.hidden) saveQuiz(); });

  // ---------- version & updates ----------
  const APP_VERSION = window.APP_VERSION || "0.0.0";
  const verEl = document.getElementById("ver");
  if (verEl) verEl.textContent = `v${APP_VERSION}${IS_APK ? " (Android)" : ""}`;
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
    checkApkUpdate();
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
    let reloading = false;
    navigator.serviceWorker.addEventListener("controllerchange", () => { if (!reloading) { reloading = true; location.reload(); } });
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
    showInstall("To install on iPhone: tap <strong>Share</strong>, then <strong>Add to Home Screen</strong>.");
  }

  history.replaceState({ v: "home" }, "");
  markNav("home");
  renderHome();
})();
