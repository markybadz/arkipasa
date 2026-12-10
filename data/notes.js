// Topic notes, written for ArkiPasa and grouped by board subject and area. Each note can also be a Daily Lesson:
// "match" is a regex (as text) that picks the lesson's exercise items from QUESTIONS by topic.
// Also EXAM_INFO: facts about the PRC Architect Licensure Exam, with sources and the date they were checked.
window.EXAM_INFO = {
  checked: "December 10, 2026",
  // Next exam first days (local dates) for the countdown on Home.
  next: [["January 2027 ALE", "2027-01-19"], ["June 2027 ALE", "2027-06-08"]],
  facts: [
    ["Subjects and weights", "Subject A: History & Theory of Architecture, Principles of Planning & Architectural Practice (30%). Subject B: Utilities, Structural Conceptualization, Building Materials & Technology (30%). Subject C: Architectural Design and Site Planning (40%)."],
    ["Passing rule", "A weighted general average of at least 70%, with no subject grade below 50% (RA 9266, Sec. 15)."],
    ["Exam days", "Day 1: Subject A, 8:00 AM–1:00 PM, then Subject B, 2:00–7:00 PM. Day 2: Subject C (design and site planning), 8:00 AM–6:00 PM. Report before 6:30 AM on the first day."],
    ["2027 schedule", "January 19 and 21, 2027 (filing Nov 27 – Dec 14, 2026; results target Jan 27, 2027) and June 8 and 10, 2027 (filing Feb 23 – Apr 26, 2027; results target Jun 16, 2027), per PRC Res. No. 2270, s. 2026. Apply through PRC LERIS and confirm on prc.gov.ph."],
    ["Calculators and tools", "No calculator on Day 1. Day 2 allows one non-programmable calculator from the PRC list (Res. No. 1809, s. 2024; the Casio fx-570ES Plus is excluded), architect's scales, triangles, protractor, drawing pens and pencils, and graphing paper."],
    ["Allowed reference", "A clean printed copy of Rules VII and VIII of the 2004 Revised IRR of PD 1096 (National Building Code). It is inspected and confiscated if it has any markings."],
    ["Who may take it", "A BS Architecture graduate with at least two years of diversified architectural experience, of good moral character (RA 9266, Sec. 13). Check LERIS for the current document list."],
  ],
  rates: [
    ["Jun 2026", 2799, 3290], ["Jan 2026", 1998, 2434], ["Jun 2025", 1352, 2075], ["Jan 2025", 1052, 1792],
    ["Jun 2024", 2094, 3370], ["Jan 2024", 1809, 2933], ["Jun 2023", 2924, 4784], ["Jan 2023", 1980, 3473],
  ],
  sources: [
    ["PRC: January 2027 Program of the Licensure Examination for Architects", "https://www.prc.gov.ph/sites/default/files/January%202027%20Program%20of%20the%20Licensure%20Examination%20for%20Architects_final.pdf"],
    ["PRC: 2027 Schedule of Examinations", "https://www.prc.gov.ph/2027-schedule-examination"],
    ["RA 9266, The Architecture Act of 2004 (Lawphil)", "https://www.lawphil.net/statutes/repacts/ra2004/ra_9266_2004.html"],
    ["January 2026 results and past passing rates (The Summit Express)", "https://www.thesummitexpress.com/2026/01/prc-releases-january-2026-ale-architect-results-today.html"],
    ["June 2026 results (The Summit Express)", "https://www.thesummitexpress.com/2026/06/full-results-june-2026-ale-lea-architect-board-exam.html"],
  ],
};

window.NOTES = [
  // ===================== Subject A: HTPP =====================
  { subject: "HTPP", area: "History of Architecture", topic: "Ancient: Egypt, West Asia, Greece", fig: "orders", match: "Prehistoric|Egyptian|West Asiatic|Greek", points: [
    "Prehistoric: menhir (one standing stone), dolmen (stone table), cromlech (stone circle).",
    "Egypt: mastaba → step pyramid of Djoser (Imhotep) → true pyramids of Giza. Temples have pylons, courts and a hypostyle hall.",
    "Mesopotamia: ziggurats of mud brick faced with fired brick.",
    "Greek orders: Doric (no base), Ionic (volutes), Corinthian (acanthus). Parthenon by Ictinus and Callicrates, sculpture by Phidias.",
    "Optical refinements: entasis (column swelling), curvature of the stylobate. Caryatids are female figure-columns.",
  ], formulas: ["Peripteral = 1 row of columns around; dipteral = 2 rows; prostyle = columns in front only"] },
  { subject: "HTPP", area: "History of Architecture", topic: "Rome to Gothic", fig: "arch", match: "Roman|Early Christian|Byzantine|Romanesque|Gothic", points: [
    "Rome added Tuscan and Composite orders, concrete, arches, vaults and domes. Pantheon: dome with an oculus.",
    "Vitruvius: firmitas, utilitas, venustas. Building types: basilica, thermae, forum, insula, domus.",
    "Early Christian churches took the basilica plan: atrium, narthex, nave, aisles, apse.",
    "Byzantine: dome on pendentives over a square (Hagia Sophia, Anthemius and Isidore).",
    "Romanesque: thick walls, round arches, barrel and groin vaults. Gothic: pointed arch, ribbed vault, flying buttress, rose window (first: Saint-Denis).",
  ], formulas: [] },
  { subject: "HTPP", area: "History of Architecture", topic: "Renaissance, Baroque and Modern", match: "Renaissance|Baroque|Modern|History – Matching", points: [
    "Renaissance: Brunelleschi (Florence dome), Alberti (De re aedificatoria), Bramante (Tempietto), Palladio (Villa Rotonda, Four Books).",
    "Baroque: Bernini (St. Peter's colonnade), Borromini (San Carlo).",
    "Modern: Sullivan 'form follows function'; Gropius founded the Bauhaus (1919); Le Corbusier's Five Points; Mies 'less is more'; Wright's organic architecture (Fallingwater).",
    "Others: Loos 'Ornament and Crime', Gaudí (Sagrada Família), Paxton (Crystal Palace), Utzon (Sydney Opera House), Fuller (geodesic dome).",
  ], formulas: [] },
  { subject: "HTPP", area: "History of Architecture", topic: "Asian and Philippine architecture", fig: "bahay", match: "Asian|Islamic|Philippine", points: [
    "India: stupa (Sanchi), chaitya hall, vihara; Taj Mahal for Mumtaz Mahal. China: dougong brackets. Japan: Ise Shrine rebuilt every 20 years.",
    "Southeast Asia: Angkor Wat (Khmer), Borobudur (terraces crowned by a stupa). Islamic: mihrab, minbar, minaret, muqarnas.",
    "Bahay na bato: stone base, timber upper floor, capiz windows, ventanillas, zaguan, caida, azotea. Torogan: Maranao datu's house. Ivatan stone houses resist typhoons.",
    "UNESCO Baroque Churches: San Agustin (Manila), Paoay, Santa Maria (Ilocos Sur), Miag-ao. San Sebastian Church is all steel (1891).",
    "National Artists for Architecture: Juan Nakpil (1973), Pablo Antonio (1976), Leandro Locsin (1990), Ildefonso Santos (landscape, 2006), Jose Maria Zaragoza (2014), Francisco Mañosa (2018).",
  ], formulas: [] },
  { subject: "HTPP", area: "Theory of Architecture", topic: "Design principles and perception", fig: "sun", match: "Theory", points: [
    "Principles: balance (symmetrical, asymmetrical, radial), rhythm, emphasis, proportion, scale, unity.",
    "Golden ratio φ ≈ 1.618; Le Corbusier's Modulor; Japanese tatami module (about 0.9 × 1.8 m).",
    "Anthropometrics = body sizes; ergonomics = fitting tasks to people; proxemics (Edward T. Hall) = use of distance.",
    "Kevin Lynch's city image: paths, edges, districts, nodes, landmarks.",
    "Tropical design: long axis east–west, deep eaves on north and south, vertical fins on east and west, cross ventilation and stack effect.",
  ], formulas: ["Hall's distances: intimate 0–0.45 m · personal 0.45–1.2 m · social 1.2–3.6 m · public over 3.6 m", "φ = (1 + √5)/2 ≈ 1.618"] },
  { subject: "HTPP", area: "Professional Practice & Laws", topic: "Laws every architect cites", match: "Laws", points: [
    "RA 9266 Architecture Act (2004): Board of a chairman and two members; ALE passing 70% average, no subject below 50%.",
    "PD 1096 National Building Code (Revised IRR 2004). RA 9514 Fire Code (2008). BP 344 Accessibility Law (1983).",
    "Housing: PD 957 (subdivision and condominium buyers), BP 220 (economic and socialized housing), RA 4726 (Condominium Act), RA 7279 (UDHA), RA 11201 (DHSUD).",
    "RA 7160 Local Government Code (zoning powers). RA 10066 Cultural Heritage Act. RA 10912 CPD Act. RA 12009 New Government Procurement Act (2024).",
    "Civil Code Art. 1723: architect and engineer liable for collapse within 15 years from completion due to defects in plans or ground.",
  ], formulas: [] },
  { subject: "HTPP", area: "Professional Practice & Laws", topic: "Contracts and specifications", match: "Practice", points: [
    "Bidding documents: invitation, instructions to bidders, bid form, general and special conditions, specifications, drawings.",
    "Contract types: lump sum, unit price, cost-plus-fee, design-build.",
    "Change order changes work, price or time after award. Retention is held back from each billing until acceptance.",
    "Shop drawings come before fabrication; as-built drawings record what was built; punch list lists items to fix before acceptance.",
    "Specifications: performance (result), prescriptive (materials and methods), proprietary (brand; 'or approved equal' makes it open), reference standard.",
  ], formulas: [] },
  { subject: "HTPP", area: "Planning & Urban Design", topic: "Planning theories and planners", fig: "city", match: "Planning", points: [
    "Howard: Garden City (1898). Perry: neighborhood unit around a school. Stein and Wright: Radburn superblocks.",
    "Urban structure models: Burgess (concentric), Hoyt (sector), Harris and Ullman (multiple nuclei). Christaller: Central Place Theory.",
    "Geddes: 'survey before plan'. Doxiadis: ekistics. Soria y Mata: Linear City. Garnier: Cité Industrielle. McHarg: Design with Nature. Jacobs: Death and Life of Great American Cities.",
    "City plans: Hippodamus (grid), Haussmann (Paris boulevards), L'Enfant (Washington), Le Corbusier (Chandigarh), Costa (Brasília), Burnham (Manila and Baguio, 1905).",
    "Local planning: the CLUP is put into effect by the zoning ordinance; TOD is dense mixed use within walking distance of transit.",
  ], formulas: [] },
  { subject: "HTPP", area: "Housing & Site Planning", topic: "Housing and landscape", match: "Housing|Landscape", points: [
    "Socialized housing is for the underprivileged with government help; economic housing is low-cost for low-income earners.",
    "Balanced housing (RA 7279 as amended by RA 10884): 15% of subdivision area or cost, 5% for condominiums, for socialized housing.",
    "Sites and services: serviced lots where families build their own houses.",
    "Landscape: Olmsted and Vaux (Central Park), Le Nôtre (Versailles). Lay buildings along contours to reduce cut and fill.",
  ], formulas: [] },

  // ===================== Subject B: UBMT =====================
  { subject: "UBMT", area: "Structural Conceptualization", topic: "How structures carry load", fig: "beam", match: "Structures – (Systems|Loads|Long Span|Foundations)", points: [
    "Cables work in tension; arches and domes in compression with outward thrust; trusses are stable because of triangles.",
    "Simply supported beams: tension at the bottom at midspan. Cantilevers: tension at the top near the support.",
    "Stirrups resist shear near supports; column ties hold bars and confine concrete.",
    "Two-way slab: long/short ≤ 2 with supports on four sides. Shear walls and braced or moment frames resist lateral loads.",
    "Footings: isolated, combined, strap (eccentric exterior footing), mat for weak soil, piles to deeper strata.",
  ], formulas: ["Simple beam, uniform load: M = wL²/8, R = wL/2", "Simple beam, center load: M = PL/4", "Cantilever, uniform load: M = wL²/2", "Stress σ = P/A"] },
  { subject: "UBMT", area: "Structural Conceptualization", topic: "Earthquake design and slab sizing", fig: "slab", match: "Seismic|Slab|Beam Moments|Stress", points: [
    "Most of the Philippines is seismic zone 4 (NSCP); Palawan (except Busuanga), Sulu and Tawi-Tawi are zone 2.",
    "Avoid soft storeys, keep plans simple and stiff elements symmetric, and split irregular plans with seismic joints.",
    "Base isolation lengthens the building's period and cuts the forces it feels.",
  ], formulas: ["NSCP one-way slab minimum thickness: simply supported L/20 · one end continuous L/24 · both ends continuous L/28 · cantilever L/10"] },
  { subject: "UBMT", area: "Building Materials", topic: "Concrete, steel, timber, glass", match: "Materials", points: [
    "Portland cement: Type I general, II moderate sulfate, III high early strength, IV low heat, V high sulfate.",
    "f'c is the 28-day cylinder strength; slump test checks workability; more water per cement lowers strength.",
    "Defects: bleeding, laitance, honeycombing, efflorescence. Cure concrete moist for at least 7 days.",
    "Rebar PNS 49 grades 230, 275, 415 (MPa yield). Galvanizing = zinc on steel; anodizing = oxide on aluminum; galvanic corrosion between unlike metals.",
    "Glass: tempered (breaks into small pieces), laminated (PVB holds pieces), low-E (reflects heat). Marine plywood uses waterproof glue.",
  ], formulas: ["CHB 400 × 200 mm face → 12.5 blocks per m²", "Bar weight ≈ d²/162 kg/m (d in mm)"] },
  { subject: "UBMT", area: "Construction Methods & Estimating", topic: "Site methods and quantity take-off", match: "Construction|Estimating", points: [
    "Shores hold slab forms; ties and walers hold wall forms.",
    "Joints: construction (planned), cold (unplanned delay), control (to guide shrinkage cracks), expansion/isolation.",
    "Running bond staggers vertical joints; compact backfill in thin lifts.",
  ], formulas: ["Concrete volume = L × W × t", "Tiles = room area ÷ tile area", "CHB = wall area × 12.5", "Rebar weight = (d²/162) × length × pieces"] },
  { subject: "UBMT", area: "Plumbing & Sanitary", topic: "Water supply and drainage", fig: "trap", match: "Plumbing", points: [
    "Traps hold a water seal against sewer gas; vents protect seals from siphonage and back pressure.",
    "Soil stack carries water-closet discharge; waste stack carries other fixtures; leaders carry roof rainwater.",
    "Air gaps and backflow preventers protect potable water; air chambers stop water hammer.",
    "Septic tanks digest solids anaerobically. Gray water is from sinks and showers; black water is from toilets.",
  ], formulas: ["Tank volume = occupants × liters/person/day × days ÷ 1000 (m³)"] },
  { subject: "UBMT", area: "Mechanical & Fire Protection", topic: "Air-conditioning and fire protection", match: "Mechanical|Fire Protection", points: [
    "Sensible heat changes temperature; latent heat changes humidity.",
    "Split units: compressor outdoors. Chilled water: chiller, cooling tower, AHUs and FCUs.",
    "Fire classes: A ordinary, B liquids, C energized electrical, D metals, K cooking oil.",
    "Sprinklers: wet pipe (water in pipes), dry pipe (air), deluge (all heads open). Fire department (Siamese) connection feeds the system; jockey pump keeps pressure.",
  ], formulas: ["1 TR = 12,000 BTU/h ≈ 3.517 kW"] },
  { subject: "UBMT", area: "Electrical, Lighting & Acoustics", topic: "Power, light and sound", fig: "sound", match: "Electrical|Lighting|Acoustics", points: [
    "Philippine supply: 230 V, 60 Hz. GFCI protects people in wet areas; ATS switches to the generator.",
    "Lux = lumen/m² (illuminance); lumen = flux; candela = intensity. Warm white ≈ 2700–3000 K, daylight ≈ 6500 K. CRI rates color rendering.",
    "STC rates airborne sound isolation, NRC absorption, IIC floor impact isolation.",
  ], formulas: ["Lumen method: N = E·A/(F·CU·LLF)", "Sabine: RT = 0.161 V/A (s)", "Distance: L₂ = L₁ − 20 log(d₂/d₁); ×2 distance ≈ −6 dB", "Two equal sources: +3 dB"] },

  // ===================== Subject C: ADSP =====================
  { subject: "ADSP", area: "Building Code (PD 1096)", topic: "Rule VII: how big can it be?", fig: "lot", match: "Rule VII|MACA|Open Space|GFA", points: [
    "TLA = total lot area. PSO = percentage of site occupancy. MACA = PSO × TLA = the largest building footprint.",
    "TOSL = TLA − MACA = ISA (paved, unroofed) + USA (unpaved, for planting and water absorption).",
    "GFA = FLAR × TLA. Storeys possible ≈ GFA ÷ footprint; check also the building height limit and setbacks.",
    "Bring the clean printed Rules VII and VIII to both exam days; the PSO, ISA and FLAR tables are there.",
  ], formulas: ["MACA = PSO × TLA", "TOSL = TLA − MACA = ISA + USA", "GFA = FLAR × TLA"] },
  { subject: "ADSP", area: "Building Code (PD 1096)", topic: "Rule VIII and occupancy groups", match: "Rule VIII|Occupancy", points: [
    "Habitable room min 6.00 m² (least dimension 2.00 m); kitchen 3.00 m² (1.50 m); toilet and bath 1.20 m² (0.90 m).",
    "Window openings at least 10% of floor area; toilets and baths at least 1/20 of floor area, not under 0.24 m².",
    "Ceiling height: 2.40 m with artificial ventilation; with natural ventilation 2.70 m (1st storey), 2.40 m (2nd), 2.10 m (3rd and up).",
    "Groups: A dwellings, B residentials/hotels/apartments, C education and recreation, D institutional, E business and mercantile, F industrial, G storage and hazardous, H and I assembly, J accessory.",
  ], formulas: [] },
  { subject: "ADSP", area: "Accessibility (BP 344)", topic: "Barrier-free design", fig: "ramp", match: "Accessibility", points: [
    "2024 Revised IRR of BP 344: ramps max slope 1:20 (1:15 allowed only for runs up to 10.5 m and rises up to 700 mm), min width 1.20 m, handrails both sides at 0.70 m and 0.90 m.",
    "Doors: at least 0.90 m clear. Corridors: at least 1.50 m. Turnabouts 1.80 m × 1.80 m at most every 12 m.",
    "Accessible parking slot: 4.00 m × 5.00 m plus a 1.20 m access aisle. Accessible toilet: 1.80 m × 1.80 m; water closet seat 450 mm high.",
    "Older reviewers still quote the 1983 values (1:12 ramps, 0.80 m doors). Answer with the current rule unless the item says otherwise.",
  ], formulas: ["Ramp run = 20 × rise", "Slope ratio = run ÷ rise (must be ≥ 20)"] },
  { subject: "ADSP", area: "Fire Code & Egress", topic: "Occupant load and exits", match: "Egress", points: [
    "Occupant load = floor area ÷ occupant load factor for that use (round up).",
    "Exit width = occupant load × width per person; spread exits so one blocked exit does not trap people.",
  ], formulas: ["OL = A ÷ factor", "Exit width = OL × mm/person"] },
  { subject: "ADSP", area: "Space Planning & Programming", topic: "Stairs, parking and scale", fig: "stair", match: "Space Planning", points: [
    "Stairs: number of risers = floor height ÷ max riser, rounded up; treads = risers − 1 in a straight run.",
    "Parking: apply the required ratio to the GFA and round up.",
    "Scale: actual = drawing length × scale factor (1:100 → 10 mm = 1 m).",
  ], formulas: ["Risers = ⌈H ÷ r_max⌉; run = (risers − 1) × tread", "Comfort check: 2R + T ≈ 600–650 mm"] },
  { subject: "ADSP", area: "Site Planning", topic: "Reading and shaping the site", fig: "sun", match: "Site Planning", points: [
    "North light is the most even in the Philippines; shade east and west walls.",
    "Plan for the amihan (northeast, about Nov–Apr) and habagat (southwest, about Jun–Oct) monsoons.",
    "Slope ground away from buildings; lay long buildings along contours to limit cut and fill.",
  ], formulas: ["Slope % = rise ÷ run × 100", "Gross density = population ÷ site area (ha)"] },
  { subject: "HTPP", area: "Professional Practice & Laws", topic: "Architect's fees and payments", match: "Practice – Fees", points: [
    "Minimum basic fee by group: Group 1 simple utility buildings 6%, Group 2 moderate (schools, banks, malls) 7%, Group 3 complex (hospitals, airports) 8%, on the first ₱50M, with lower rates on higher brackets.",
    "Group 4 residences and Group 5 monuments: 10%. Group 8 detailed interiors and furniture: 15% (12% to 20%).",
    "Repeated buildings: 1st at the full fee, 2nd at 80%, 3rd and later at 60%. Housing on one plan: unit 1 at 10%, units 2–10 at 60% of that, units 11 and up at 30%.",
    "Cumulative payments: 5% at signing, 15% after schematic design, 35% after design development, 85% after contract documents, balance at completion.",
    "Per diem plus travel applies beyond 100 km of the office. Five sets of documents are included.",
  ], formulas: ["Basic fee = rate × project construction cost", "Repetitive fee = F × (1 + 0.8 + 0.6 × (n − 2))"] },
  { subject: "HTPP", area: "Housing & Site Planning", topic: "Socialized and economic housing (BP 220)", match: "Housing", points: [
    "Minimum lot sizes: socialized 64 m² single detached, 48 m² duplex, 28 m² rowhouse; economic 72, 54 and 36 m².",
    "Minimum floor area: 18 m² socialized, 22 m² economic. Parks and playgrounds: 3.5% of gross area.",
    "Housing need = households − acceptable units + units to replace. Dwellings needed = population ÷ household size.",
  ], formulas: ["Lots = gross area × saleable % ÷ lot size", "Density = units ÷ hectares"] },
  { subject: "UBMT", area: "Plumbing & Sanitary", topic: "Plumbing code essentials", match: "Plumbing|Sanitation", points: [
    "Trap seal 50 to 100 mm. Vent terminals at least 150 mm above the roof. Air gap at least 2 × the outlet diameter (25 mm minimum).",
    "House drains and sewers usually slope at 2%. One fixture unit ≈ 28 L/min (7.5 gpm).",
    "Black water carries excreta; grey water comes from sinks and showers. PD 856 (Sanitation Code) is enforced by the DOH and local health officers.",
  ], formulas: ["Storage = persons × L/person/day × days", "Drop = length × slope", "Pump power = ρgQH ÷ η"] },
  { subject: "UBMT", area: "Mechanical & Fire Protection", topic: "Green Building Code", match: "Green Building", points: [
    "The 2015 Philippine Green Building Code is a referral code of PD 1096.",
    "Areas: energy efficiency, water efficiency, material sustainability, solid waste management, site sustainability and indoor environmental quality.",
    "Keep the window-to-wall ratio low on east and west faces, use high-SRI roofs, harvest rainwater and provide a materials recovery facility.",
  ], formulas: ["WWR = glazing area ÷ gross wall area", "Q = U × A × ΔT", "1 TR = 12,000 BTU/h = 3.517 kW"] },
];
