// Random-number question templates for ArkiPasa. Each template picks realistic inputs, computes the
// answer and common-mistake distractors in code, and writes the worked solution with the actual numbers.
// Every page load makes a fresh set (see gen-engine.js) and adds them to QUESTIONS.
// Values that come from code tables (PSO, FLAR, parking ratios) are stated in each question.
(function () {
  const { rnd, pickOne, f, num, text, UB, AD, SC, EST, ELA, BC } = window.GEN.h;
  const add = window.GEN.add;
  const ACC = "Accessibility (BP 344)", EGR = "Fire Code & Egress", SPP = "Space Planning & Programming", SITE = "Site Planning";
  const PLB = "Plumbing & Sanitary", MEC = "Mechanical & Fire Protection";

  // ---------------- ADSP: PD 1096 Rule VII ----------------
  add("maca", AD, BC, "Building Code – MACA", "C-NBCP", () => {
    const TLA = rnd(200, 3000, 50), PSO = pickOne([50, 60, 65, 70, 75, 80, 85, 90]), M = TLA * PSO / 100;
    return { q: `A ${f(TLA, 0)} m² lot has a PSO of ${PSO}%. What is the MACA?`, ...num(M, [TLA - M, TLA * (100 - PSO) / 200, M * 1.1], 2, "m²"),
      solution: `MACA = PSO × TLA = ${PSO / 100} × ${f(TLA, 0)} = ${f(M)} m²` };
  });
  add("tosl", AD, BC, "Building Code – Open Space", "C-NBCP", () => {
    const TLA = rnd(200, 3000, 50), PSO = pickOne([50, 60, 70, 80]), ISA = pickOne([10, 15, 20, 25]), M = TLA * PSO / 100, T = TLA - M, U = T - TLA * ISA / 100;
    if (U <= 0) return null;
    return { q: `A ${f(TLA, 0)} m² lot has PSO = ${PSO}% and ISA = ${ISA}% of the TLA. Find the unpaved surface area (USA).`,
      ...num(U, [T, TLA * ISA / 100, TLA - TLA * ISA / 100], 2, "m²"),
      solution: `MACA = ${f(M)} m². TOSL = TLA − MACA = ${f(T)} m². ISA = ${f(TLA * ISA / 100)} m². USA = TOSL − ISA = ${f(U)} m²` };
  });
  add("gfa", AD, BC, "Building Code – GFA", "C-NBCP", () => {
    const TLA = rnd(200, 5000, 50), FLAR = rnd(1, 8, 0.5), G = TLA * FLAR;
    return { q: `A ${f(TLA, 0)} m² lot has a FLAR of ${f(FLAR, 1)}. What is the maximum gross floor area?`, ...num(G, [TLA / FLAR, G / 2, G * 0.8], 2, "m²"),
      solution: `GFA = FLAR × TLA = ${f(FLAR, 1)} × ${f(TLA, 0)} = ${f(G)} m²` };
  });
  add("storeys", AD, BC, "Building Code – GFA", "C-NBCP", () => {
    const TLA = rnd(300, 3000, 50), PSO = pickOne([50, 60, 70, 80]), FLAR = rnd(2, 8, 0.5), M = TLA * PSO / 100, G = TLA * FLAR, n = Math.floor(G / M + 1e-9);
    return { q: `A ${f(TLA, 0)} m² lot has PSO = ${PSO}% and FLAR = ${f(FLAR, 1)}. If each floor covers the full MACA, how many full storeys fit within the GFA?`,
      ...num(n, [n + 1, n > 1 ? n - 1 : n + 3, n + 2], 0),
      solution: `MACA = ${f(M)} m². GFA = ${f(G)} m². GFA/MACA = ${f(G / M)} → ${n} full storeys` };
  }, "hard");

  // ---------------- ADSP: BP 344, egress, stairs, parking, site ----------------
  add("ramp", AD, ACC, "Accessibility – Ramps", "C-BP344", () => {
    const h = rnd(150, 900, 10), L = h * 20 / 1000;
    return { q: `A floor is ${h} mm above the sidewalk. What is the minimum ramp run at the BP 344 (2024 IRR) slope of 1:20?`, ...num(L, [h * 12 / 1000, h * 15 / 1000, h * 10 / 1000], 2, "m"),
      solution: `Run = 20 × ${f(h / 1000, 2)} = ${f(L)} m` };
  });
  add("rampchk", AD, ACC, "Accessibility – Ramps", "C-BP344", () => {
    const h = rnd(200, 600, 10), run = rnd(3, 14, 0.25), r = run / (h / 1000), ok = r >= 20;
    const A = `1:${f(r, 2)}, ${ok ? "complies" : "too steep"}`;
    return { q: `A ramp rises ${h} mm over a horizontal run of ${f(run, 2)} m. What is its slope, and does it meet the BP 344 (2024 IRR) general limit of 1:20?`,
      ...text(A, [`1:${f(r, 2)}, ${ok ? "too steep" : "complies"}`, `1:${f(r * 2, 2)}, complies`, `1:${f(r / 2, 2)}, too steep`]),
      solution: `Slope = ${f(h / 1000, 2)}:${f(run, 2)} = 1:${f(r, 2)}. The general limit is 1:20, so it ${ok ? "complies" : "is too steep"}.` };
  }, "medium");
  add("occload", AD, EGR, "Egress – Occupant Load", "C-Fire", () => {
    const A = rnd(100, 3000, 10), k = pickOne([0.65, 1.4, 2.8, 4.6, 9.3, 18.6]), n = Math.ceil(A / k - 1e-9);
    return { q: `A ${f(A, 0)} m² floor has an occupant load factor of ${k} m² per person. Find the occupant load.`,
      ...num(n, [Math.ceil(A * k), Math.ceil(n / 2), n * 2], 0, "persons"), solution: `${f(A, 0)} ÷ ${k} = ${f(A / k)} → ${n} persons` };
  });
  add("exitw", AD, EGR, "Egress – Exit Width", "C-Fire", () => {
    const n = rnd(50, 1000, 10), mm = pickOne([5, 7.6, 10]), W = n * mm / 1000;
    return { q: `An occupant load of ${n} needs ${mm} mm of exit width per person. Find the total exit width.`, ...num(W, [W * 2, W / 2, n / mm / 10], 2, "m"),
      solution: `W = ${n} × ${mm} = ${f(n * mm, 0)} mm = ${f(W)} m` };
  });
  add("stair", AD, SPP, "Space Planning – Stairs", "C-NBCP", () => {
    const H = rnd(2.7, 4.2, 0.05), rmax = pickOne([0.17, 0.18, 0.19, 0.2]), t = pickOne([0.25, 0.28, 0.3]), n = Math.ceil(H / rmax - 1e-9), run = (n - 1) * t;
    const A = `${n} risers, ${f(run, 2)} m run`;
    return { q: `A floor-to-floor height of ${f(H, 2)} m is climbed by a straight stair with risers not over ${f(rmax * 1000, 0)} mm and ${f(t * 1000, 0)} mm treads. Least number of risers and total run?`,
      ...text(A, [`${n - 1} risers, ${f((n - 2) * t, 2)} m run`, `${n} risers, ${f(n * t, 2)} m run`, `${n + 1} risers, ${f(n * t, 2)} m run`]),
      solution: `Risers = ⌈${f(H, 2)}/${rmax}⌉ = ${n} (each ${f(H / n * 1000, 1)} mm). Treads = ${n - 1}. Run = ${n - 1} × ${t} = ${f(run, 2)} m` };
  }, "hard");
  add("parking", AD, SPP, "Space Planning – Parking", "C-NBCP", () => {
    const per = pickOne([50, 60, 75, 100, 125]), G = rnd(800, 12000, 100), p = Math.ceil(G / per - 1e-9);
    return { q: `A rule requires 1 parking slot per ${per} m² of GFA. How many slots does a ${f(G, 0)} m² building need?`,
      ...num(p, [Math.floor(G / per) === p ? p + 1 : Math.floor(G / per), Math.ceil(p / 2), p * 2], 0, "slots"), solution: `${f(G, 0)}/${per} = ${f(G / per)} → ${p} slots` };
  });
  add("scale", AD, SPP, "Space Planning – Scale", "C-Drawing", () => {
    const s = pickOne([50, 100, 200, 250, 500, 1000]), mm = rnd(10, 180), L = s * mm / 1000;
    return { q: `A line is ${mm} mm long on a 1:${s} drawing. What is the actual length?`, ...num(L, [L * 10, L / 10, mm / s], 2, "m"),
      solution: `${mm} mm × ${s} = ${f(s * mm, 0)} mm = ${f(L)} m` };
  });
  add("slope", AD, SITE, "Site Planning – Slope", "C-Site", () => {
    const dh = rnd(0.5, 8, 0.1), d = rnd(10, 120, 5), s = dh / d * 100;
    return { q: `Two points ${d} m apart horizontally differ in elevation by ${f(dh, 1)} m. Find the slope in percent.`, ...num(s, [s / 100, d / dh, s * 2], 2, "%"),
      solution: `${f(dh, 1)}/${d} × 100 = ${f(s)}%` };
  });
  add("density", AD, SITE, "Site Planning – Density", "C-Site", () => {
    const ha = rnd(1, 30, 0.5), D = rnd(100, 600, 10), p = ha * D;
    return { q: `A ${f(ha, 1)} ha site is planned for ${f(p, 0)} residents. What is the gross density?`, ...num(D, [D / 10, D * 10, p / (ha * 100)], 0, "persons/ha"),
      solution: `${f(p, 0)} ÷ ${f(ha, 1)} = ${f(D, 0)} persons/ha` };
  });

  // ---------------- UBMT ----------------
  add("udl", UB, SC, "Structures – Beam Moments", "B-I.1", () => {
    const w = rnd(5, 40), L = rnd(3, 12), M = w * L * L / 8;
    return { q: `A simply supported beam spans ${L} m with a uniform load of ${w} kN/m. Find the maximum moment.`, ...num(M, [w * L * L / 4, w * L * L / 12, w * L / 2], 2, "kN·m"),
      solution: `M = wL²/8 = ${w}(${L})²/8 = ${f(M)} kN·m` };
  });
  add("cant", UB, SC, "Structures – Beam Moments", "B-I.1", () => {
    const w = rnd(4, 30), L = rnd(1, 4, 0.5), M = w * L * L / 2;
    return { q: `A ${f(L, 1)} m cantilever carries ${w} kN/m. Find the moment at the support.`, ...num(M, [w * L * L / 8, w * L, w * L * L], 2, "kN·m"),
      solution: `M = wL²/2 = ${w}(${f(L, 1)})²/2 = ${f(M)} kN·m` };
  }, "medium");
  add("slab", UB, SC, "Structures – Slab Thickness", "B-I.1", () => {
    const cases = [["simply supported", 20], ["one end continuous", 24], ["both ends continuous", 28], ["cantilever", 10]];
    const [name, k] = pickOne(cases), L = name === "cantilever" ? rnd(1, 2.5, 0.1) : rnd(2.5, 6, 0.1), h = L * 1000 / k;
    return { q: `By the NSCP minimum thickness table, what is the least thickness of a ${name} one-way slab spanning ${f(L, 1)} m?`,
      ...num(h, cases.filter(([, d]) => d !== k).map(([, d]) => L * 1000 / d), 0, "mm"), solution: `h = L/${k} = ${f(L * 1000, 0)}/${k} = ${f(h, 0)} mm` };
  }, "medium");
  add("chb", UB, EST, "Estimating – Masonry", "B-II.2", () => {
    const L = rnd(3, 30, 0.5), H = rnd(2.4, 4, 0.1), n = L * H * 12.5;
    return { q: `How many 400 × 200 mm CHB are needed for a ${f(L, 1)} m × ${f(H, 1)} m wall (no openings, no waste)?`, ...num(n, [L * H * 10, L * H * 25, L * H * 12], 0, "pcs"),
      solution: `${f(L, 1)} × ${f(H, 1)} = ${f(L * H)} m² × 12.5 = ${f(n, 0)} pcs` };
  });
  add("rebar", UB, EST, "Estimating – Reinforcement", "B-II.2", () => {
    const d = pickOne([10, 12, 16, 20, 25, 28]), L = pickOne([6, 7.5, 9, 10.5, 12]), n = rnd(5, 40), W = d * d / 162 * L * n;
    return { q: `Find the weight of ${n} pieces of ${d} mm bars, each ${L} m long (use d²/162 kg/m).`, ...num(W, [d * d / 162 * L, d / 162 * L * n, d * d / 100 * L * n], 2, "kg"),
      solution: `${d}²/162 = ${f(d * d / 162, 3)} kg/m × ${L} m × ${n} = ${f(W)} kg` };
  }, "medium");
  add("tank", UB, PLB, "Plumbing – Water Supply", "B-III.1", () => {
    const n = rnd(10, 400, 5), l = pickOne([100, 120, 150, 200, 250]), d = pickOne([1, 1.5, 2]), V = n * l * d / 1000;
    return { q: `${n} occupants use ${l} L per person per day. What tank volume stores ${d} day(s) of supply?`, ...num(V, [V * 10, n * l / 1000, V / 2], 2, "m³"),
      solution: `${n} × ${l} × ${d} = ${f(n * l * d, 0)} L = ${f(V)} m³` };
  });
  add("tr", UB, MEC, "Mechanical – HVAC", "B-III.2", () => {
    const kw = rnd(3.5, 350, 0.5), TR = kw / 3.517;
    return { q: `A cooling load of ${f(kw, 1)} kW equals how many tons of refrigeration (1 TR = 3.517 kW)?`, ...num(TR, [kw * 3.517, kw / 12, TR * 2], 2, "TR"),
      solution: `TR = ${f(kw, 1)}/3.517 = ${f(TR)} TR` };
  });
  add("lumen", UB, ELA, "Lighting – Lumen Method", "B-III.4", () => {
    const E = pickOne([150, 200, 300, 400, 500]), A = rnd(12, 200), F = pickOne([1800, 2500, 3200, 4000]), CU = pickOne([0.5, 0.6, 0.7]), LLF = pickOne([0.7, 0.8]);
    const N = E * A / (F * CU * LLF), n = Math.ceil(N - 1e-9);
    return { q: `A ${A} m² room needs ${E} lux. Lamps give ${f(F, 0)} lm each, CU = ${CU}, LLF = ${LLF}. How many lamps (round up)?`,
      ...num(n, [Math.ceil(E * A / F), Math.ceil(E * A / (F * CU)), n * 2], 0), solution: `N = EA/(F·CU·LLF) = ${E}(${A})/(${f(F, 0)} × ${CU} × ${LLF}) = ${f(N)} → ${n}` };
  }, "medium");
  add("rt", UB, ELA, "Acoustics – Room", "B-III.4", () => {
    const V = rnd(200, 5000, 50), A = rnd(40, 800, 5), RT = 0.161 * V / A;
    return { q: `A room of ${f(V, 0)} m³ has ${f(A, 0)} m² sabins of absorption. Find the reverberation time (Sabine).`, ...num(RT, [V / A, RT * 2, 0.049 * V / A], 2, "s"),
      solution: `RT = 0.161V/A = 0.161(${f(V, 0)})/${f(A, 0)} = ${f(RT)} s` };
  }, "medium");
  add("isl", UB, ELA, "Acoustics – Basics", "B-III.4", () => {
    const L1 = rnd(60, 100), d1 = rnd(1, 5), m = pickOne([2, 3, 4, 5, 8, 10]), d2 = d1 * m, L2 = L1 - 20 * Math.log10(m);
    return { q: `A source measures ${L1} dB at ${d1} m. What is the level at ${d2} m in free field?`, ...num(L2, [L1 - 10 * Math.log10(m), L1 / m, L2 - 6], 1, "dB"),
      solution: `L₂ = ${L1} − 20 log(${d2}/${d1}) = ${f(L2, 1)} dB` };
  }, "medium");

  const LEVEL = { easy: "maca gfa ramp occload exitw parking scale slope density udl chb tank tr", hard: "" };
  window.GEN.LEVEL = LEVEL;
  window.GEN.flush(LEVEL);
})();
