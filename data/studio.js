// Subject C design practice ("Design" screen, data-go="studio"). Registered through window.EXTRA_VIEWS.
//
// The real Subject C is a drawing exam on paper. This screen trains the parts that can be checked on a
// phone: reading a site program, computing the numbers first (MACA, GFA, parking, occupant load, exit
// width), working to a clock, and checking your drawing against a list before time runs out.
// Every problem is built from random numbers, and the answers are computed here, so it can be repeated.
//
// Where a requirement comes from is shown on each checklist item:
//   brief      = given by the problem itself (use it as the exam's program/zoning data)
//   computed   = worked out from the brief
//   BP 344     = 2024 Revised IRR values, as in the app's notes
//   Rule VIII  = room sizes and light and ventilation, as in the app's notes
//   verify     = value the app could not confirm against the Code text; check your printed Rules VII & VIII
//   practice   = good planning practice, not a code number
// This is self-marking: nobody grades your drawing, so tick only what you can point to on your sheet.
(function () {
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const app = () => document.getElementById("app");
  const KEY = "arkipasa-studio";
  const PASSING = 70;

  // ---------- storage (own key, so it never touches the main progress record) ----------
  function load() {
    try {
      const s = JSON.parse(localStorage.getItem(KEY));
      if (s && Array.isArray(s.history)) return s;
    } catch (_) { /* ignore */ }
    return { history: [], active: null };
  }
  let S = load();
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (_) { /* storage full */ } };

  // ---------- small helpers ----------
  function rng(seed) {
    let a = seed >>> 0;
    return () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }
  const pick = (r, arr) => arr[Math.floor(r() * arr.length)];
  const between = (r, lo, hi, step) => lo + step * Math.floor(r() * (Math.floor((hi - lo) / step) + 1));
  const f1 = (n) => (Math.round(n * 10) / 10).toLocaleString("en", { maximumFractionDigits: 1 });
  const f2 = (n) => (Math.round(n * 100) / 100).toLocaleString("en", { maximumFractionDigits: 2 });
  const fmtClock = (sec) => { sec = Math.max(0, Math.round(sec)); const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), s = sec % 60; return (h ? h + ":" + String(m).padStart(2, "0") : m) + ":" + String(s).padStart(2, "0"); };

  // Parking slot used by the app's other ADSP questions: 2.40 m x 5.00 m (perpendicular), accessible 4.00 x 5.00 + 1.20 aisle.
  const SLOT = { w: 2.4, d: 5.0 };

  // ---------- problem templates ----------
  // lot: width/depth ranges (m); setbacks (front/side/rear, m); pso; flar; storeys; rooms [name, net m2, qty];
  // parking: {per, basis} basis is "gfa" (one slot per `per` m2 of gross floor area) or "unit" (per `per` units);
  // crowd: the largest assembly or classroom space for the occupant load and exit width task.
  const TEMPLATES = [
    {
      id: "clinic", title: "Barangay health center", use: "Institutional / business", group: "D", blurb: "A one- or two-storey health center on a corner lot, open to the public.",
      lot: { w: [22, 30, 2], d: [30, 40, 2] }, setbacks: { front: [3, 4], side: [2, 3], rear: [2, 3] }, pso: [0.6, 0.7, 0.75], flar: [1.4, 1.6, 1.8], storeys: 2,
      rooms: [["Waiting area", 36, 1], ["Consultation room", 14, 3], ["Treatment room", 20, 1], ["Lying-in room", 24, 1], ["Pharmacy", 12, 1], ["Records and nurse station", 16, 1], ["Toilets (accessible, M/F)", 14, 2], ["Storage and utility", 10, 2]],
      parking: { per: 60, basis: "gfa", label: "1 slot per 60 m² of GFA" }, crowd: { name: "Waiting area", area: 36, factor: 1.4, mm: 10 },
      notes: ["Main entrance faces the street frontage. Patients arrive on foot, by tricycle and by vehicle.", "Keep the treatment room and lying-in room away from street noise."],
    },
    {
      id: "townhouse", title: "Row of townhouses", use: "Residential, Group B", group: "B", blurb: "A row of two-storey townhouse units sharing party walls.",
      lot: { w: [24, 32, 2], d: [24, 32, 2] }, setbacks: { front: [3, 4], side: [2, 3], rear: [2, 3] }, pso: [0.6, 0.65, 0.7], flar: [1.5, 1.8, 2.0], storeys: 2,
      units: [4, 5, 6],
      unitRooms: [["Living and dining", 20], ["Kitchen", 8], ["Master bedroom", 12], ["Bedroom", 9], ["Bedroom", 9], ["Toilet and bath", 4], ["Toilet and bath", 4], ["Laundry and service", 5]],
      parking: { per: 1, basis: "unit", label: "1 slot per unit" }, crowd: null,
      notes: ["Each unit has its own front door and a service door at the back.", "Every habitable room needs natural light and ventilation from a yard or court."],
    },
    {
      id: "school", title: "Two-storey classroom block", use: "Educational, Group C", group: "C", blurb: "A classroom block for a public elementary school, on a lot shared with an existing building.",
      lot: { w: [26, 36, 2], d: [30, 40, 2] }, setbacks: { front: [4, 5], side: [3, 4], rear: [3, 4] }, pso: [0.5, 0.6], flar: [1.2, 1.4, 1.6], storeys: 2,
      rooms: [["Classroom", 54, 6], ["Teachers' room", 24, 1], ["Library corner", 36, 1], ["Toilets (accessible, M/F)", 18, 2], ["Storage", 9, 1]],
      parking: { per: 100, basis: "gfa", label: "1 slot per 100 m² of GFA" }, crowd: { name: "Classroom", area: 54, factor: 1.9, mm: 12 },
      notes: ["Classrooms face north or south. Cross-ventilate through corridors.", "A school drop-off bay is needed at the street."],
    },
    {
      id: "pension", title: "Pension house", use: "Residential / hotel, Group B", group: "B", blurb: "A small pension house with a lobby, restaurant and guest rooms.",
      lot: { w: [24, 32, 2], d: [32, 44, 2] }, setbacks: { front: [4, 5], side: [3], rear: [3, 4] }, pso: [0.6, 0.65], flar: [2.0, 2.4, 2.8], storeys: 3,
      rooms: [["Lobby and reception", 40, 1], ["Restaurant", 60, 1], ["Kitchen", 25, 1], ["Guest room", 20, 10], ["Staff room", 12, 1], ["Laundry and linen", 12, 1], ["Public toilets (accessible, M/F)", 14, 2], ["Office and storage", 16, 1]],
      parking: { per: 4, basis: "room", label: "1 slot per 4 guest rooms, plus 1 per 100 m² of restaurant", roomsOf: "Guest room" }, crowd: { name: "Restaurant", area: 60, factor: 1.4, mm: 10 },
      notes: ["Guest rooms get daylight and a window to the outside. A corridor with a window at the end is better than a dead end.", "Service and delivery enter by a route separate from guests."],
    },
    {
      id: "hall", title: "Multipurpose hall and library", use: "Assembly, Group H", group: "H", blurb: "A barangay hall with a multipurpose hall and a small library, used for meetings and events.",
      lot: { w: [28, 38, 2], d: [30, 40, 2] }, setbacks: { front: [4, 5], side: [3, 4], rear: [3, 4] }, pso: [0.5, 0.6], flar: [1.0, 1.2, 1.4], storeys: 2,
      rooms: [["Multipurpose hall", 140, 1], ["Stage", 30, 1], ["Library and reading room", 60, 1], ["Barangay office", 30, 1], ["Kitchen and pantry", 16, 1], ["Toilets (accessible, M/F)", 22, 2], ["Storage", 14, 1]],
      parking: { per: 40, basis: "gfa", label: "1 slot per 40 m² of GFA" }, crowd: { name: "Multipurpose hall", area: 140, factor: 1.4, mm: 10 },
      notes: ["The hall must empty quickly: put wide exits toward the street and an open court.", "The hall and the library can open at different hours."],
    },
    {
      id: "shophouse", title: "Row of shophouses", use: "Business and mercantile, Group E", group: "E", blurb: "A row of shophouses with shops below and living quarters above.",
      lot: { w: [20, 28, 2], d: [24, 34, 2] }, setbacks: { front: [3, 4], side: [2, 3], rear: [2, 3] }, pso: [0.7, 0.75, 0.8], flar: [2.0, 2.4, 2.8], storeys: 3,
      units: [4, 5, 6],
      unitRooms: [["Shop", 30], ["Stock and toilet", 8], ["Living and dining", 18], ["Kitchen", 8], ["Bedroom", 12], ["Bedroom", 10], ["Toilet and bath", 4], ["Stair and landing", 8]],
      parking: { per: 1, basis: "unit", label: "1 slot per unit" }, crowd: null,
      notes: ["Each unit has a shop frontage on the street and its own stair to the living floor.", "A rear lane serves deliveries and the service door."],
    },
  ];

  // ---------- build one problem from a template and a seed ----------
  function build(tpl, seed) {
    const r = rng(seed);
    for (let tries = 0; tries < 400; tries++) {
      const w = between(r, tpl.lot.w[0], tpl.lot.w[1], tpl.lot.w[2]);
      const d = between(r, tpl.lot.d[0], tpl.lot.d[1], tpl.lot.d[2]);
      const sb = { front: pick(r, tpl.setbacks.front), side: pick(r, tpl.setbacks.side), rear: pick(r, tpl.setbacks.rear) };
      const pso = pick(r, tpl.pso), flar = pick(r, tpl.flar);
      const k = pick(r, [1, 1.25, 1.5, 1.75, 2, 2.5, 3]); // program size, so some problems are tight and need more storeys
      let rooms, units = 0;
      if (tpl.units) {
        units = pick(r, tpl.units);
        rooms = tpl.unitRooms.map(([n, a]) => [n, Math.round(a * Math.min(k, 1.6)), units]);
      } else {
        rooms = tpl.rooms.map(([n, a, q]) => [n, Math.round(a * k), q]);
      }
      const net = rooms.reduce((s, x) => s + x[1] * x[2], 0);
      const circ = 0.2; // circulation and walls allowance, given in the brief
      const gross = net * (1 + circ);
      const TLA = w * d;
      const MACA = pso * TLA;
      const envelope = (w - 2 * sb.side) * (d - sb.front - sb.rear);
      const footprint = Math.min(MACA, envelope);
      const GFAmax = flar * TLA;
      const storeysNeeded = Math.ceil(gross / footprint);
      if (envelope <= 0 || gross > 0.92 * GFAmax || gross < 0.4 * GFAmax || storeysNeeded > tpl.storeys) continue;
      // Parking
      let slots;
      if (tpl.parking.basis === "unit") slots = Math.ceil(units / tpl.parking.per);
      else if (tpl.parking.basis === "room") {
        const guest = rooms.find((x) => x[0] === tpl.parking.roomsOf)[2];
        const extra = rooms.find((x) => x[0] === (tpl.crowd && tpl.crowd.name));
        slots = Math.ceil(guest / tpl.parking.per) + (extra ? Math.ceil(extra[1] / 100) : 0);
      } else slots = Math.ceil(gross / tpl.parking.per);
      // Largest-space occupant load and exit width
      let crowd = null;
      if (tpl.crowd) {
        const area = rooms.find((x) => x[0] === tpl.crowd.name)[1];
        const ol = Math.ceil(area / tpl.crowd.factor);
        crowd = Object.assign({}, tpl.crowd, { area, ol, width: ol * tpl.crowd.mm / 1000 });
      }
      return { seed, tpl, w, d, sb, pso, flar, rooms, units, net, gross, circ, TLA, MACA, envelope, footprint, GFAmax, storeysNeeded, maxStoreys: tpl.storeys, slots, crowd };
    }
    return null;
  }
  const build0 = (tpl, seed) => {
    for (let k = 0; k < 50; k++) { const p = build(tpl, seed + k * 977); if (p) return p; }
    return null;
  };

  // ---------- numbers to compute first ----------
  function tasks(P) {
    const t = [
      { id: "maca", label: "MACA, the largest footprint the PSO allows", unit: "m²", ans: P.MACA, how: `PSO × TLA = ${P.pso} × ${f1(P.TLA)} = ${f1(P.MACA)} m²`, tol: 0.01 },
      { id: "env", label: "Buildable area inside the setbacks", unit: "m²", ans: P.envelope, how: `(${P.w} − 2 × ${P.sb.side}) × (${P.d} − ${P.sb.front} − ${P.sb.rear}) = ${f1(P.envelope)} m². The footprint is the smaller of this and MACA: ${f1(P.footprint)} m².`, tol: 0.01 },
      { id: "gfa", label: "Largest total floor area allowed (GFA)", unit: "m²", ans: P.GFAmax, how: `FLAR × TLA = ${P.flar} × ${f1(P.TLA)} = ${f1(P.GFAmax)} m²`, tol: 0.01 },
      { id: "need", label: `Gross area the program needs (net + ${Math.round(P.circ * 100)}% circulation)`, unit: "m²", ans: P.gross, how: `Net ${f1(P.net)} m² × ${1 + P.circ} = ${f1(P.gross)} m². It needs ${P.storeysNeeded} storey${P.storeysNeeded > 1 ? "s" : ""} on a ${f1(P.footprint)} m² footprint.`, tol: 0.01 },
      { id: "park", label: "Parking slots required", unit: "slots", ans: P.slots, how: `${P.tpl.parking.label}: ${P.slots} slots (round up). One of them is an accessible slot, 4.00 m × 5.00 m with a 1.20 m aisle.`, tol: 0 },
    ];
    if (P.crowd) {
      t.push({ id: "ol", label: `Occupant load of the ${P.crowd.name.toLowerCase()} (${P.crowd.area} m² at ${P.crowd.factor} m² per person)`, unit: "persons", ans: P.crowd.ol, how: `${P.crowd.area} ÷ ${P.crowd.factor} = ${f2(P.crowd.area / P.crowd.factor)}, rounded up to ${P.crowd.ol}`, tol: 0 });
      t.push({ id: "xw", label: `Total exit width for that space (${P.crowd.mm} mm per person)`, unit: "m", ans: P.crowd.width, how: `${P.crowd.ol} × ${P.crowd.mm} mm = ${f2(P.crowd.width)} m, split over at least two remote exits`, tol: 0.01 });
    }
    return t;
  }
  const okNum = (task, v) => Number.isFinite(v) && (task.tol === 0 ? Math.round(v) === Math.round(task.ans) : Math.abs(v - task.ans) <= Math.max(0.5, task.ans * task.tol));

  // ---------- checklist ----------
  // g: group, t: text, s: source tag
  function checklist(P) {
    const L = [];
    const add = (g, t, s) => L.push({ g, t, s });
    const res = P.tpl.group === "B" || P.tpl.group === "A";
    // Zoning
    add("Zoning", `Building footprint is not more than ${f1(P.footprint)} m² (MACA ${f1(P.MACA)} m², buildable area ${f1(P.envelope)} m²).`, "computed");
    add("Zoning", `Total floor area is not more than ${f1(P.GFAmax)} m² (FLAR ${P.flar} × lot ${f1(P.TLA)} m²) and not more than ${P.maxStoreys} storeys.`, "computed");
    add("Zoning", `Every room in the program is on the plan, with an area within about 10% of the brief.`, "brief");
    add("Zoning", `Open space shown: paved area (ISA) and unpaved planting area (USA) are both marked and add up to the lot minus the footprint. In the exam, read the minimum unpaved percentage for the zone from Table VIII.1.`, "verify");
    add("Zoning", `Lot lines, lot dimensions, north arrow and graphic scale are on the site plan.`, "practice");
    // Setbacks
    add("Setbacks", `Front setback of ${P.sb.front} m is dimensioned from the lot line to the building face.`, "brief");
    add("Setbacks", `Side setbacks of ${P.sb.side} m are dimensioned on both sides, and no wall, stair or canopy sits inside them.`, "brief");
    add("Setbacks", `Rear setback of ${P.sb.rear} m is dimensioned, and the rear is clear for service and light.`, "brief");
    add("Setbacks", `Driveway, walkway and gate are inside the lot and meet the street at a clear point, away from the corner.`, "practice");
    // Parking
    add("Parking", `At least ${P.slots} parking slot${P.slots > 1 ? "s" : ""} drawn and counted (${P.tpl.parking.label}).`, "computed");
    add("Parking", `Each ordinary slot is at least 2.40 m × 5.00 m, with a maneuvering aisle shown.`, "verify");
    add("Parking", `One accessible slot, 4.00 m × 5.00 m with a 1.20 m access aisle, is the nearest slot to the entrance.`, "BP 344");
    add("Parking", `Cars do not back out across the walking path to the main entrance.`, "practice");
    // Egress
    add("Egress", `Every floor has at least two exits, far apart, each reaching the street or an open space.`, "practice");
    if (P.crowd) add("Egress", `Exit doors of the ${P.crowd.name.toLowerCase()} add up to at least ${f2(P.crowd.width)} m clear width, and open in the direction of travel.`, "computed");
    add("Egress", `Corridors lead to an exit with no dead end, and stairs have a landing, even risers and a comfortable 2R + T of about 600 to 650 mm.`, "practice");
    if (P.maxStoreys > 1) add("Egress", `The stair is enclosed or opens to the outside, and its lower flight leads to a clear exit.`, "practice");
    add("Egress", `Exits are marked on the plan and the travel path from the farthest room is short and obvious.`, "practice");
    // Accessibility
    add("Accessibility", `A continuous accessible route runs from the street and the accessible slot to the main entrance.`, "BP 344");
    add("Accessibility", `Any ramp is 1:20 or gentler (1:15 only for a run up to 10.5 m and a rise up to 700 mm), at least 1.20 m wide, with rails at 0.70 m and 0.90 m on both sides.`, "BP 344");
    add("Accessibility", `Doors on the accessible route are at least 0.90 m clear; corridors are at least 1.50 m; turnabouts of 1.80 m × 1.80 m are at most 12 m apart.`, "BP 344");
    add("Accessibility", `At least one accessible toilet of 1.80 m × 1.80 m is drawn, with its door and clear turning space.`, "BP 344");
    if (P.maxStoreys > 1 && P.tpl.group !== "B") add("Accessibility", `Upper floors that the public uses are reached by an accessible route, such as a ramp or lift.`, "practice");
    // Design
    if (res) {
      add("Design", `Every habitable room is at least 6.00 m² with its least side at least 2.00 m; the kitchen is at least 3.00 m² (least side 1.50 m); each toilet and bath is at least 1.20 m² (least side 0.90 m).`, "Rule VIII");
      add("Design", `Window openings are at least 10% of the floor area of each habitable room; toilets and baths have at least 1/20, not under 0.24 m².`, "Rule VIII");
      add("Design", `Ceiling heights follow the notes: 2.40 m with artificial ventilation, or by storey with natural ventilation.`, "Rule VIII");
    } else {
      add("Design", `Rooms that people use for long periods have daylight and cross-ventilation; service rooms are on the quiet side.`, "practice");
      add("Design", `Window openings are at least 10% of the floor area of each habitable or classroom space.`, "Rule VIII");
    }
    add("Design", `Plan, elevation and section agree with each other: floor heights, openings and roof line match.`, "practice");
    add("Design", `Title block, scale, room names, key dimensions and a legend are on the sheet and readable.`, "practice");
    L.forEach((x, i) => { x.id = i; });
    return L;
  }
  const SRC_TEXT = {
    brief: "Given by the problem", computed: "Computed from the brief", "BP 344": "BP 344, 2024 Revised IRR", "Rule VIII": "Rule VIII, as in the app's notes",
    verify: "Check in your printed Rules VII & VIII", practice: "Planning practice",
  };
  const GROUPS = ["Zoning", "Setbacks", "Parking", "Egress", "Accessibility", "Design"];
  const phases = [
    [0.1, "Read the brief and mark every given number"], [0.25, "Compute MACA, GFA, parking and exits"], [0.4, "Sketch the parti: zones, entrance, circulation"],
    [0.8, "Draw the plans, then the elevation and section"], [1, "Check the list and fix what is missing"],
  ];

  // ---------- state for the screen ----------
  let view = "home"; // home | brief | run | check | done
  let cur = null; // {P, tpl, seed, minutes, startedAt, answers, ticked}
  let tick = null;
  function stopTick() { if (tick) { clearInterval(tick); tick = null; } }
  function persist() {
    if (!cur) { S.active = null; save(); return; }
    S.active = { id: cur.tpl.id, seed: cur.seed, minutes: cur.minutes, startedAt: cur.startedAt, answers: cur.answers, ticked: cur.ticked, view };
    save();
  }
  function start(tplId, seed) {
    const tpl = TEMPLATES.find((t) => t.id === tplId);
    const P = build0(tpl, seed);
    cur = { P, tpl, seed: P.seed, minutes: 90, startedAt: 0, answers: {}, ticked: {} };
    view = "brief"; persist(); render();
  }
  function resume() {
    const a = S.active;
    if (!a) return false;
    const tpl = TEMPLATES.find((t) => t.id === a.id);
    if (!tpl) return false;
    const P = build0(tpl, a.seed);
    if (!P) return false;
    cur = { P, tpl, seed: P.seed, minutes: a.minutes || 90, startedAt: a.startedAt || 0, answers: a.answers || {}, ticked: a.ticked || {} };
    view = a.view || "brief";
    return true;
  }

  // ---------- screens ----------
  function best(id) {
    const h = S.history.filter((x) => x.id === id);
    return h.length ? Math.max(...h.map((x) => x.pct)) : null;
  }
  function renderHome() {
    stopTick();
    const hist = S.history.slice(0, 6);
    app().innerHTML = `
      <h2>Subject C design practice</h2>
      <p class="sub">Subject C is 40% of the exam and a drawing test on paper (Day 2, 8:00 AM to 6:00 PM). Pick a problem, compute the numbers, draw on paper against the clock, then check your sheet against the list. Each time the lot and program change.</p>
      ${S.active ? `<div class="card"><div class="row-between"><div><strong>Continue: ${esc((TEMPLATES.find((t) => t.id === S.active.id) || {}).title || "design problem")}</strong><br><span class="muted small">${S.active.view === "run" ? "Clock is running" : S.active.view === "check" ? "Ready to check" : "Brief open"}</span></div><div class="actions"><button class="btn" id="stResume">Continue</button> <button class="btn ghost" id="stDrop">Discard</button></div></div></div>` : ""}
      <div class="grid">${TEMPLATES.map((t) => `
        <div class="card">
          <h3 style="margin-top:0">${esc(t.title)}</h3>
          <p class="muted small">${esc(t.use)} · up to ${t.storeys} storey${t.storeys > 1 ? "s" : ""}</p>
          <p>${esc(t.blurb)}</p>
          <div class="row-between"><span class="muted small">${best(t.id) == null ? "Not tried yet" : "Best self-check: " + best(t.id) + "%"}</span><button class="btn" data-start="${t.id}">Start</button></div>
        </div>`).join("")}</div>
      <div class="card">
        <h3 style="margin-top:0">How it works</h3>
        <ol>
          <li>Read the brief. It gives the lot, setbacks, PSO, FLAR, program, parking rule and exit factors.</li>
          <li>Type the numbers (MACA, GFA, parking, occupant load, exit width) and check them.</li>
          <li>Start the clock (45 minutes, 90 minutes or 3 hours) and draw on paper with scale and triangles.</li>
          <li>When the clock ends, tick each item you can point to on your sheet. The score is your own, out of 100.</li>
        </ol>
        <p class="muted small">Bring your clean printed Rules VII and VIII to the exam. Items marked “check in your printed Rules VII & VIII” are values this app has not confirmed against the Code text.</p>
      </div>
      ${hist.length ? `<div class="card"><h3 style="margin-top:0">Recent attempts</h3><table><tr><th>Date</th><th>Problem</th><th>Time</th><th>Self-check</th></tr>${hist.map((h) => `<tr><td>${new Date(h.date).toLocaleDateString()}</td><td>${esc(h.title)}</td><td>${h.minutes} min</td><td class="${h.pct >= PASSING ? "ok" : "no"}">${h.pct}%</td></tr>`).join("")}</table></div>` : ""}`;
    app().querySelectorAll("[data-start]").forEach((b) => b.addEventListener("click", () => start(b.dataset.start, Math.floor(Math.random() * 1e9))));
    const r = app().querySelector("#stResume");
    if (r) r.addEventListener("click", () => { if (resume()) render(); else { S.active = null; save(); renderHome(); } });
    const dr = app().querySelector("#stDrop");
    if (dr) dr.addEventListener("click", () => { S.active = null; save(); renderHome(); });
  }

  function briefHtml(P) {
    const T = P.tpl;
    return `
      <div class="card">
        <h3 style="margin-top:0">Site and zoning</h3>
        <table>
          <tr><td>Lot</td><td>${P.w} m wide × ${P.d} m deep = ${f1(P.TLA)} m² (TLA)</td></tr>
          <tr><td>Street</td><td>On the ${P.w} m side (front). The lot is flat.</td></tr>
          <tr><td>Setbacks</td><td>Front ${P.sb.front} m · sides ${P.sb.side} m each · rear ${P.sb.rear} m (given here; in the exam take yards and courts from the Rule VIII tables)</td></tr>
          <tr><td>PSO / FLAR</td><td>${P.pso} / ${P.flar}</td></tr>
          <tr><td>Height</td><td>Up to ${P.maxStoreys} storey${P.maxStoreys > 1 ? "s" : ""}</td></tr>
          <tr><td>Parking</td><td>${esc(T.parking.label)}; slot 2.40 m × 5.00 m</td></tr>
          ${P.crowd ? `<tr><td>Exits</td><td>${esc(P.crowd.name)}: ${P.crowd.factor} m² per person, ${P.crowd.mm} mm of exit width per person (practice value for this brief; use the Fire Code table in the exam)</td></tr>` : ""}
        </table>
      </div>
      <div class="card">
        <h3 style="margin-top:0">Program</h3>
        <table><tr><th>Space</th><th>Net area</th><th>Qty</th></tr>
          ${P.rooms.map(([n, a, q]) => `<tr><td>${esc(n)}</td><td>${a} m²</td><td>${q}${P.units ? " (one per unit)" : ""}</td></tr>`).join("")}
          <tr><td><strong>Net total</strong></td><td colspan="2"><strong>${f1(P.net)} m²</strong></td></tr>
        </table>
        <p class="muted small">Add ${Math.round(P.circ * 100)}% for walls and circulation.</p>
        <ul>${T.notes.map((n) => `<li>${esc(n)}</li>`).join("")}</ul>
        <p><strong>Required sheets:</strong> site plan with parking and open space, floor plan${P.maxStoreys > 1 ? "s" : ""}, one elevation, one section.</p>
      </div>`;
  }

  function renderBrief() {
    stopTick();
    const P = cur.P, tk = tasks(P);
    const state = (t) => { const v = cur.answers[t.id]; return v == null ? "" : okNum(t, parseFloat(v)) ? "ok" : "no"; };
    app().innerHTML = `
      <h2>${esc(cur.tpl.title)}</h2>
      <p class="sub">${esc(cur.tpl.blurb)}</p>
      ${briefHtml(P)}
      <div class="card">
        <h3 style="margin-top:0">Compute first</h3>
        <p class="muted small">Work these out before you draw. Round to one decimal place or the nearest whole number.</p>
        ${tk.map((t) => `<div style="margin:.9rem 0">
          <label for="in-${t.id}" style="display:block">${esc(t.label)}</label>
          <div style="margin-top:.3rem"><input id="in-${t.id}" data-in="${t.id}" inputmode="decimal" style="width:7rem" value="${cur.answers[t.id] == null ? "" : esc(cur.answers[t.id])}" /> <span class="muted small">${t.unit}</span></div>
          <div class="small ${state(t)}" id="res-${t.id}" style="margin-top:.3rem">${cur.answers["c" + t.id] ? (state(t) === "ok" ? "✓ Correct. " + esc(t.how) : "✗ " + esc(t.how)) : ""}</div>
        </div>`).join("")}
        <div class="actions"><button class="btn ghost" id="stCheck">Check my numbers</button></div>
      </div>
      <div class="card">
        <h3 style="margin-top:0">Choose your time and begin</h3>
        <div class="chips">${[[45, "45 min · parti and zoning"], [90, "90 min · partial plan"], [180, "3 hours · full set"]].map(([m, l]) => `<button class="chip ${cur.minutes === m ? "on" : ""}" data-min="${m}">${l}</button>`).join("")}</div>
        <p class="muted small">Draw on paper. The clock keeps running if you close the app.</p>
        <div class="actions"><button class="btn" id="stGo">Start the clock</button> <button class="btn ghost" id="stBack">Back</button></div>
      </div>`;
    app().querySelectorAll("[data-in]").forEach((i) => i.addEventListener("input", () => { cur.answers[i.dataset.in] = i.value; persist(); }));
    app().querySelector("#stCheck").addEventListener("click", () => {
      tk.forEach((t) => { cur.answers["c" + t.id] = 1; });
      persist(); renderBrief();
    });
    app().querySelectorAll("[data-min]").forEach((b) => b.addEventListener("click", () => { cur.minutes = +b.dataset.min; persist(); renderBrief(); }));
    app().querySelector("#stGo").addEventListener("click", () => { cur.startedAt = Date.now(); view = "run"; persist(); render(); });
    app().querySelector("#stBack").addEventListener("click", () => { cur = null; S.active = null; save(); view = "home"; render(); });
  }

  function renderRun() {
    const P = cur.P, total = cur.minutes * 60;
    const left = () => total - (Date.now() - cur.startedAt) / 1000;
    app().innerHTML = `
      <h2>${esc(cur.tpl.title)}</h2>
      <div class="card" style="text-align:center">
        <div class="muted small">Time left</div>
        <div id="stClock" class="timer" style="font-size:2.6rem;font-weight:700">${fmtClock(left())}</div>
        <div class="progress"><div id="stBar" style="height:8px;background:var(--accent);width:0%;border-radius:4px"></div></div>
        <p id="stPhase" style="margin:.8rem 0 0"></p>
        <div class="actions" style="justify-content:center"><button class="btn" id="stDone">I am done, check my sheet</button></div>
      </div>
      <details class="card"><summary><strong>Show the brief</strong></summary>${briefHtml(P)}</details>
      <details class="card"><summary><strong>My numbers</strong></summary>${tasks(P).map((t) => `<p>${esc(t.label)}: <strong>${f2(t.ans)} ${t.unit}</strong><br><span class="muted small">${esc(t.how)}</span></p>`).join("")}</details>`;
    const clock = app().querySelector("#stClock"), bar = app().querySelector("#stBar"), ph = app().querySelector("#stPhase");
    const upd = () => {
      if (!clock.isConnected) { stopTick(); return; }
      const l = left(), frac = Math.min(1, 1 - l / total);
      clock.textContent = fmtClock(l);
      clock.style.color = l <= 0 ? "var(--bad)" : "";
      bar.style.width = Math.round(frac * 100) + "%";
      const p = phases.find(([f]) => frac <= f) || phases[phases.length - 1];
      ph.textContent = l <= 0 ? "Time is up. Stop drawing and check your sheet." : "Now: " + p[1];
    };
    upd(); stopTick(); tick = setInterval(upd, 1000);
    app().querySelector("#stDone").addEventListener("click", () => { stopTick(); cur.elapsed = Math.min(total, Math.round((Date.now() - cur.startedAt) / 1000)); view = "check"; persist(); render(); });
  }

  function score(list, ticked) {
    const by = {};
    list.forEach((x) => { const g = (by[x.g] = by[x.g] || { n: 0, ok: 0 }); g.n++; if (ticked[x.id]) g.ok++; });
    const n = list.length, ok = list.filter((x) => ticked[x.id]).length;
    return { by, n, ok, pct: Math.round((ok / n) * 100) };
  }

  function renderCheck() {
    stopTick();
    const list = checklist(cur.P);
    const draw = () => {
      const sc = score(list, cur.ticked);
      app().innerHTML = `
        <h2>Check your sheet</h2>
        <p class="sub">${esc(cur.tpl.title)}. Tick an item only if you can point to it on your drawing.</p>
        <div class="card"><div class="row-between"><strong>${sc.ok} of ${sc.n} items</strong><strong class="${sc.pct >= PASSING ? "ok" : "no"}">${sc.pct}%</strong></div></div>
        ${GROUPS.map((g) => { const items = list.filter((x) => x.g === g); if (!items.length) return ""; const s = sc.by[g];
          return `<div class="card"><div class="row-between"><h3 style="margin:0">${g}</h3><span class="muted small">${s.ok}/${s.n}</span></div>
          ${items.map((x) => `<label style="display:flex;gap:.6rem;align-items:flex-start;margin:.6rem 0"><input type="checkbox" data-t="${x.id}" ${cur.ticked[x.id] ? "checked" : ""} style="margin-top:.25rem;min-width:1.2rem;min-height:1.2rem" /><span>${esc(x.t)}<br><span class="muted small">${esc(SRC_TEXT[x.s])}</span></span></label>`).join("")}</div>`; }).join("")}
        <div class="actions"><button class="btn" id="stFinish">Finish and save</button> <button class="btn ghost" id="stRetime">Back to the clock</button></div>`;
      app().querySelectorAll("[data-t]").forEach((c) => c.addEventListener("change", () => { cur.ticked[c.dataset.t] = c.checked; persist(); const y = window.scrollY; draw(); window.scrollTo(0, y); }));
      app().querySelector("#stFinish").addEventListener("click", () => {
        const sc2 = score(list, cur.ticked);
        S.history.unshift({ date: Date.now(), id: cur.tpl.id, title: cur.tpl.title, minutes: cur.minutes, pct: sc2.pct, ok: sc2.ok, n: sc2.n, by: sc2.by, missed: list.filter((x) => !cur.ticked[x.id]).map((x) => x.t) });
        S.history = S.history.slice(0, 30);
        S.active = null; save();
        view = "done"; render();
      });
      app().querySelector("#stRetime").addEventListener("click", () => { view = "run"; persist(); render(); });
    };
    draw();
  }

  function renderDone() {
    stopTick();
    const h = S.history[0];
    const weak = Object.entries(h.by).sort((a, b) => a[1].ok / a[1].n - b[1].ok / b[1].n).filter(([, v]) => v.ok < v.n).slice(0, 2).map(([g]) => g);
    app().innerHTML = `
      <h2>Saved</h2>
      <div class="card">
        <div class="row-between"><strong>${esc(h.title)}</strong><strong class="${h.pct >= PASSING ? "ok" : "no"}">${h.pct}%</strong></div>
        <p>${h.ok} of ${h.n} items, in ${h.minutes} minutes.${weak.length ? ` Weakest: ${weak.join(" and ")}.` : " Nothing missed."}</p>
        ${Object.entries(h.by).map(([g, v]) => `<div class="row-between"><span>${g}</span><span>${v.ok}/${v.n}</span></div>`).join("")}
      </div>
      ${h.missed.length ? `<div class="card"><h3 style="margin-top:0">Fix these next time</h3><ul>${h.missed.map((m) => `<li>${esc(m)}</li>`).join("")}</ul></div>` : ""}
      <p class="muted small">A self-check is only as honest as you are. Compare your sheet with a classmate's, or ask a licensed architect to mark one.</p>
      <div class="actions"><button class="btn" id="stAgain">Another problem</button></div>`;
    cur = null; view = "home";
    app().querySelector("#stAgain").addEventListener("click", () => render());
  }

  function render() {
    S = load();
    if (!cur && view !== "home" && view !== "done") view = "home";
    if (view === "brief" && cur) renderBrief();
    else if (view === "run" && cur) renderRun();
    else if (view === "check" && cur) renderCheck();
    else if (view === "done") renderDone();
    else renderHome();
  }
  function open() {
    stopTick();
    S = load();
    cur = null; view = "home";
    render();
  }

  window.EXTRA_VIEWS = Object.assign(window.EXTRA_VIEWS || {}, { studio: open });
  window.STUDIO_TEST = { TEMPLATES, build: build0, tasks, checklist, score };
})();
