# Asset plan: realistic models for every country

Agreed direction (2026-12-07). Modelling has not started on this plan yet.

## Rules

1. **Nothing is shared between countries.** Every vehicle, aircraft, ship and building is its own model.
2. **If a country doesn't operate something, it doesn't get it.** That slot is removed from its menus and AI.
3. **Units carry their real names.** Stats stay as they are unless balance needs a change later.
4. **Soldiers keep the current models,** with a distinct uniform per country.
5. Where two countries operate the same real system, one gets it and the other gets a different real
   system, or nothing.

## Roster

✅ = done. — = the country does not get this unit.

### Land

| Role | USA | UK | Germany | France | Russia | China |
|---|---|---|---|---|---|---|
| Tank | M1A2 Abrams ✅ | Challenger 2 | Leopard 2A7 | Leclerc | T-90M | Type 99A |
| Light vehicle | Humvee ✅ | Jackal | Fennek | VBL | BTR-80 | Dongfeng Mengshi |
| Anti-air vehicle | Avenger | Stormer HVM | Skyranger 30 ¹ | Crotale NG | Pantsir-S1 | PGZ-09 |
| Self-propelled gun | M109 Paladin | Archer ² | PzH 2000 | CAESAR | 2S19 Msta-S | PLZ-05 |
| Towed gun | M777 | L118 | — ³ | TRF1 | D-30 | AH4 |
| Rocket launcher | HIMARS | M270 | PULS | — ⁴ | BM-30 Smerch | PHL-03 |
| Long-range SAM | Patriot | Sky Sabre | IRIS-T SLM | SAMP/T | S-400 | HQ-9 |
| Supply truck | HEMTT | MAN SV | Unimog | Renault GBC 180 | KamAZ | Shaanxi SX2190 |
| Dozer | M9 ACE | Terrier | Dachs | EBG | IMR-3 | GCZ-110 |

### Air

| Role | USA | UK | Germany | France | Russia | China |
|---|---|---|---|---|---|---|
| Fighter | F-22 Raptor | Typhoon | Tornado ⁵ | Mirage 2000 | Su-35 | J-20 |
| Heavy bomber | B-52 | — | — | — | Tu-95 | H-6K |
| Attack helicopter | AH-64 Apache | Wildcat ⁶ | H145M | Tiger | Mi-24 Hind | Z-10 |
| Drone | MQ-9 Reaper | Protector | Heron TP | Patroller | Orion | Wing Loong II |
| Carrier fighter | F/A-18 | F-35B | — | Rafale M | — | J-15 |

### Sea

| Role | USA | UK | Germany | France | Russia | China |
|---|---|---|---|---|---|---|
| Transport | San Antonio | Bay class | Type 520 ³ | Mistral | Ivan Gren | Type 071 |
| Destroyer | Arleigh Burke | Type 45 | F124 frigate ⁷ | Horizon | Udaloy | Type 052D |
| Cruiser | Ticonderoga ⁸ | — | — | — | Slava | Type 055 |
| Submarine | Virginia | Astute | Type 212A | Suffren | Yasen | Type 093 |
| Carrier | Gerald R. Ford | Queen Elizabeth | — | Charles de Gaulle | — ⁹ | Fujian |
| Battleship | — | — | — | — | — | — |

Notes
1. The Gepard left German service; Skyranger 30 is its successor and only now arriving.
2. AS-90 left British service. Archer is the interim gun until 2030.
3. Verify before modelling.
4. France's launcher (LRU) is an M270, which goes to the UK.
5. Germany and the UK both fly the Typhoon; it goes to the UK.
6. The UK also flies the Apache, which goes to the USA. Wildcat retirement starts 2027.
7. Germany has no destroyers; its air-defence frigate fills the role.
8. Five remain; retirement is planned by 2029.
9. Admiral Kuznetsov has not sailed since 2017.

### Buildings

Each country gets its own design of all 12 common buildings (Command Center, Power Plant, Barracks,
Supply Center, Oil Derrick, War Factory, Defense Turret, Airfield, Artillery Emplacement, Tech Center,
Naval Dock, SAM Site) plus its 2 national buildings: 84 models. The current Power Plant ✅ becomes the
USA's.

## Totals

| Group | Models |
|---|---|
| Land | 52 |
| Air | 25 |
| Sea | 25 |
| Buildings | 84 |
| **All** | **186** (3 done) |

Plus 12 soldier uniforms. Rough effort: 10–20 minutes of agent work per model, so 30–60 hours across
many sessions.

## Performance

Benchmark (Apple M2, 1600×900, headless Chromium, one run): with 80 tanks the new Abrams runs at
31 fps against 39 fps for the old tank. The three models so far are 15k–22k triangles and 1.3–1.8 MB each.

## Phases

**0. Foundations**
- Model registry by country and role.
- Rosters in `factions.js`: bans for missing units (remove the battleship), real names, AI lists,
  faction descriptions (the UK gains a helicopter).
- Load only the two countries in the match.
- Smaller files: quantized geometry (needs a `bake()` fix; r128 doesn't read normalized attributes).
- Triangle budget: vehicles ≤ 12k, aircraft ≤ 10k, buildings ≤ 15k. Retrofit Abrams and Humvee.
- Muzzle points stored in the model (a `muzzle` node) instead of numbers in `combat.js`.
- Shared Blender *code* for parts (wheels, tracks, guns, chassis); each model still looks different.
- Contact-sheet preview for approvals.
- Single-file build: all countries won't fit under the 16 MB artifact limit.

**1. USA** (style test) → **2. Russia** (default opponent) → **3. China** → **4. UK** →
**5. Germany** → **6. France**. Soldier uniforms ship with their country.

Each batch: model → contact sheet → approval → wire in → `npm test` + `npm run test:factions` → commit.
