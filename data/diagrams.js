// Simple line diagrams for notes and daily lessons, drawn for ArkiPasa as inline SVG.
// Lines use currentColor so they follow light and dark mode; .acc parts use the accent color.
// A note shows one with fig: "<key>".
(function () {
  const svg = (body, h = 170, label = "") => `<svg viewBox="0 0 340 ${h}" role="img" aria-label="${label}" xmlns="http://www.w3.org/2000/svg" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" font-family="system-ui, sans-serif" font-size="11">${body}</svg>`;
  const t = (x, y, s, a = "middle") => `<text x="${x}" y="${y}" text-anchor="${a}" fill="currentColor" stroke="none">${s}</text>`;
  const col = (x, cap) => `<rect x="${x - 9}" y="45" width="18" height="85"/>${cap}<line x1="${x - 4}" y1="50" x2="${x - 4}" y2="128" stroke-width="1"/><line x1="${x + 4}" y1="50" x2="${x + 4}" y2="128" stroke-width="1"/>`;
  window.DIAGRAMS = {
    orders: svg(`
      ${col(60, `<rect x="47" y="35" width="26" height="8"/><path d="M50 43 h20 l-3 4 h-14z"/>`)}
      <line x1="40" y1="132" x2="80" y2="132"/>
      ${col(170, `<rect x="155" y="35" width="30" height="6"/><circle class="acc" cx="157" cy="45" r="5"/><circle class="acc" cx="183" cy="45" r="5"/>`)}
      <rect x="158" y="130" width="24" height="5"/><line x1="150" y1="137" x2="190" y2="137"/>
      ${col(280, `<rect x="264" y="30" width="32" height="5"/><path class="acc" d="M268 46 q6 -14 12 -2 q6 -14 12 0 M266 40 q14 8 28 0"/>`)}
      <rect x="268" y="130" width="24" height="5"/><line x1="260" y1="137" x2="300" y2="137"/>
      ${t(60, 158, "Doric: no base")}${t(170, 158, "Ionic: volutes")}${t(280, 158, "Corinthian: acanthus")}`, 170, "Greek orders"),
    arch: svg(`
      <path d="M40 140 V90 A80 80 0 0 1 200 90 V140" />
      <path d="M60 140 V92 A60 60 0 0 1 180 92 V140" />
      <path class="acc" d="M120 10 v22 M114 26 l6 6 6 -6"/>${t(120, 8, "load")}
      <path class="acc" d="M38 128 h-24 M20 122 l-6 6 6 6 M202 128 h24 M220 122 l6 6 -6 6"/>${t(20, 150, "thrust")}${t(222, 150, "thrust")}
      <path d="M250 40 h80"/><path d="M250 40 Q290 120 330 40"/><path class="acc" d="M290 70 v20 M284 84 l6 6 6 -6"/>
      ${t(290, 30, "cable: tension")}${t(120, 165, "arch: compression")}`, 170, "Arch and cable"),
    beam: svg(`
      <line x1="30" y1="50" x2="310" y2="50" stroke-width="4"/>
      <path d="M30 52 l-10 16 h20z M310 52 l-10 16 h20z"/>
      ${Array.from({ length: 9 }, (_, i) => `<path class="acc" d="M${50 + i * 30} 18 v26 M${45 + i * 30} 38 l5 6 5 -6"/>`).join("")}
      ${t(170, 14, "w (kN/m)")}
      <path d="M30 95 Q170 175 310 95" class="acc"/><line x1="30" y1="95" x2="310" y2="95" stroke-dasharray="4 4"/>
      ${t(170, 158, "M max = wL²/8 at midspan · bottom in tension")}${t(170, 82, "L")}`, 170, "Simply supported beam"),
    lot: svg(`
      <rect x="20" y="15" width="300" height="140"/>
      <rect class="accfill" x="70" y="35" width="170" height="90"/>${t(155, 78, "MACA = PSO × TLA")}${t(155, 94, "(building footprint)")}
      <rect x="240" y="35" width="60" height="120" stroke-dasharray="5 4"/>${t(270, 90, "ISA")}${t(270, 104, "paved")}
      ${[40, 52, 300, 312].map((x) => `<circle cx="${x}" cy="140" r="6"/>`).join("")}${t(45, 30, "USA")}
      ${t(170, 168, "TLA = MACA + ISA + USA · GFA = FLAR × TLA")}`, 175, "Lot parts under Rule VII"),
    ramp: svg(`
      <path d="M20 140 H320 V80 Z" class="accfill"/>
      <line x1="20" y1="122" x2="320" y2="62" /><line x1="20" y1="102" x2="320" y2="42"/>
      ${t(170, 158, "run = 20")}${t(332, 115, "1", "start")}
      ${t(40, 88, "rail 0.90 m", "start")}${t(200, 130, "rail 0.70 m", "start")}
      ${t(170, 20, "BP 344 (2024): max 1:20 · min width 1.20 m · rails both sides")}`, 170, "Ramp slope 1:20"),
    stair: svg(`
      <path d="M30 150 h50 v-25 h50 v-25 h50 v-25 h50 v-25 h50 v-25"/>
      <path class="acc" d="M85 125 v-25 M80 105 l5 -5 5 5"/>${t(80, 140, "riser R", "end")}
      <path class="acc" d="M130 92 h46 M171 87 l5 5 -5 5"/>${t(153, 85, "tread T")}
      ${t(170, 166, "risers = ⌈H ÷ R max⌉ · 2R + T ≈ 600–650 mm")}`, 175, "Stair riser and tread"),
    trap: svg(`
      <path d="M60 15 V90 Q60 135 100 135 Q140 135 140 90 V70 H260"/>
      <path d="M80 15 V90 Q80 115 100 115 Q120 115 120 90 V50 H260"/>
      <path class="accfill" d="M62 100 Q62 133 100 133 Q138 133 138 100 L122 100 Q118 113 100 113 Q82 113 78 100 Z"/>
      <path d="M220 50 V10 M240 50 V10"/>${t(270, 22, "vent", "start")}${t(100, 152, "water seal stops sewer gas")}${t(275, 64, "to drain", "start")}`, 165, "P-trap and vent"),
    sound: svg(`
      <circle class="accfill" cx="40" cy="85" r="10"/>
      ${[40, 75, 110].map((r) => `<path d="M${40 + r * 0.7} ${85 - r * 0.7} A${r} ${r} 0 0 1 ${40 + r * 0.7} ${85 + r * 0.7}"/>`).join("")}
      <path d="M40 150 h80 M40 160 h160" class="acc"/>${t(80, 145, "d")}${t(150, 158, "2d", "start")}
      ${t(330, 20, "×2 distance → −6 dB", "end")}${t(330, 38, "2 equal sources → +3 dB", "end")}${t(330, 56, "RT = 0.161 V/A", "end")}`, 170, "Sound and distance"),
    sun: svg(`
      <rect x="90" y="60" width="160" height="50" class="accfill"/>
      <path d="M90 56 h160 M90 114 h160" stroke-width="5"/>${t(170, 50, "deep eaves (north)")}${t(170, 128, "deep eaves (south)")}
      ${[64, 74, 84, 94, 104].map((y) => `<path d="M90 ${y} h-12 M250 ${y} h12"/>`).join("")}
      ${t(50, 90, "fins (E)")}${t(292, 90, "fins (W)")}
      <path d="M310 30 v-22 M305 14 l5 -6 5 6"/>${t(310, 42, "N")}${t(170, 160, "long axis east–west; cross-ventilate with the monsoon winds")}`, 170, "Tropical orientation"),
    bahay: svg(`
      <path d="M40 75 L170 15 L300 75 Z" class="accfill"/>
      <rect x="60" y="75" width="220" height="45"/>
      ${[80, 130, 180, 230].map((x) => `<rect x="${x}" y="82" width="34" height="24" stroke-width="1"/><line x1="${x + 17}" y1="82" x2="${x + 17}" y2="106" stroke-width="1"/>`).join("")}
      <path d="M60 112 h220" stroke-width="1"/>
      <rect x="60" y="120" width="220" height="40" stroke-dasharray="2 3"/>
      <path d="M150 160 v-28 a20 20 0 0 1 40 0 v28"/>
      ${t(170, 62, "timber upper floor, capiz windows")}
      ${t(110, 145, "stone ground floor")}${t(170, 172, "zaguan")}`, 178, "Bahay na bato section"),
    city: svg(`
      ${[60, 45, 30, 15].map((r, i) => `<circle cx="80" cy="85" r="${r}" ${i === 3 ? 'class="accfill"' : ""}/>`).join("")}
      ${t(80, 160, "Burgess: concentric")}
      <circle cx="250" cy="85" r="60"/><circle cx="250" cy="85" r="12" class="accfill"/>
      <path d="M250 85 L250 25 M250 85 L300 55 M250 85 L300 120 M250 85 L210 135 M250 85 L192 70"/>
      ${t(250, 160, "Hoyt: sectors along routes")}`, 170, "Urban structure models"),
    slab: svg(`
      <rect x="20" y="30" width="140" height="60" class="accfill"/><path d="M90 40 v40 M84 46 l6 -6 6 6 M84 74 l6 6 6 -6"/>
      ${t(90, 110, "one-way: long/short > 2")}${t(90, 125, "bends the short way")}
      <rect x="190" y="25" width="110" height="80" class="accfill"/><path d="M245 35 v60 M200 65 h90"/>
      ${t(245, 125, "two-way: long/short ≤ 2")}${t(170, 160, "one-way min h: L/20 · L/24 · L/28 · cantilever L/10")}`, 170, "One-way and two-way slabs"),
  };
})();
