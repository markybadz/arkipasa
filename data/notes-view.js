// Notes and Exam Info views. app.js picks these up through window.EXTRA_VIEWS (nav buttons use data-go="notes" / "exam").
(function () {
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const app = () => document.getElementById("app");
  let subj = null, query = "";

  function renderNotes() {
    const notes = window.NOTES || [], subjects = window.SUBJECTS || {};
    if (!subj) subj = Object.keys(subjects)[0];
    const qs = window.QUESTIONS || [];
    const q = query.trim().toLowerCase();
    const list = notes.filter((n) => (q ? (n.topic + " " + n.points.join(" ") + " " + n.formulas.join(" ")).toLowerCase().includes(q) : n.subject === subj));
    const byArea = {};
    list.forEach((n) => (byArea[n.area] = byArea[n.area] || []).push(n));
    const count = (n) => qs.filter((x) => x.subject === n.subject && (x.area ? x.area === n.area : true) && x.topic.toLowerCase().startsWith(n.topic.split(" ")[0].toLowerCase())).length;
    app().innerHTML = `
      <h2>Notes & formulas</h2>
      <p class="sub">Key ideas and formulas for every syllabus topic. Tap a topic to open it.</p>
      <div class="chips">${Object.keys(subjects).map((s) => `<button class="chip ${s === subj && !q ? "on" : ""}" data-ns="${s}">${s}</button>`).join("")}</div>
      <input id="nsearch" class="nsearch" type="search" placeholder="Search notes (e.g. MACA, Gothic, BP 344)" value="${esc(query)}" />
      ${!list.length ? `<p class="muted">No notes match “${esc(query)}”.</p>` : ""}
      ${Object.entries(byArea).map(([area, ns]) => `
        <h3 class="grp">${esc(area)}</h3>
        ${ns.map((n) => `
          <details class="card note" ${q ? "open" : ""}>
            <summary><strong>${esc(n.topic)}</strong> <span class="muted small">${q ? n.subject + " · " : ""}${n.fig ? "🖼 " : ""}${n.formulas.length} formulas</span></summary>
            ${n.fig && window.DIAGRAMS && window.DIAGRAMS[n.fig] ? `<figure class="diagram">${window.DIAGRAMS[n.fig]}</figure>` : ""}
            <ul>${n.points.map((p) => `<li>${esc(p)}</li>`).join("")}</ul>
            <div class="formulas">${n.formulas.map((f) => `<div class="formula">${esc(f)}</div>`).join("")}</div>
          </details>`).join("")}`).join("")}`;
    app().querySelectorAll("[data-ns]").forEach((b) => b.addEventListener("click", () => { subj = b.dataset.ns; query = ""; renderNotes(); }));
    const inp = app().querySelector("#nsearch");
    inp.addEventListener("input", () => { query = inp.value; const pos = inp.selectionStart; renderNotes(); const i2 = app().querySelector("#nsearch"); i2.focus(); i2.setSelectionRange(pos, pos); });
  }

  function renderExam() {
    const X = window.EXAM_INFO;
    if (!X) { app().innerHTML = "<p>No exam info.</p>"; return; }
    const qs = window.QUESTIONS || [];
    const by = (fn) => qs.filter(fn).length;
    app().innerHTML = `
      <h2>About the Architect board exam</h2>
      <p class="sub">Licensure Examination for Architects (ALE) by the PRC Board of Architecture. Checked ${esc(X.checked)}; always confirm dates on prc.gov.ph.</p>
      <div class="card">${X.facts.map(([k, v]) => `<div class="fact"><strong>${esc(k)}</strong><div>${esc(v)}</div></div>`).join("")}</div>
      <div class="card">
        <h3 class="grp">Recent passing rates</h3>
        <table><tr><th>Exam</th><th>Passers</th><th>Takers</th><th>Rate</th></tr>
        ${X.rates.map(([e, p, t]) => `<tr><td>${esc(e)}</td><td>${p.toLocaleString()}</td><td>${t.toLocaleString()}</td><td>${(100 * p / t).toFixed(2)}%</td></tr>`).join("")}</table>
      </div>
      <div class="card">
        <h3 class="grp">What's in this app</h3>
        <p>${qs.length} questions loaded: ${by((q) => q.srcType === "Board-style practice")} board-style syllabus questions and ${by((q) => q.generated)} random-number questions that change every time you open the app. All are original; computed answers are checked by script.</p>
      </div>
      <div class="card">
        <h3 class="grp">Sources</h3>
        ${X.sources.map(([t, u]) => `<div class="ref"><a href="${esc(u)}" target="_blank" rel="noopener">${esc(t)}</a></div>`).join("")}
      </div>`;
  }

  window.EXTRA_VIEWS = Object.assign(window.EXTRA_VIEWS || {}, { notes: renderNotes, exam: renderExam });
})();
