# Asset plan: realistic models for every country

Agreed direction (2026-12-07). **All 186 models and the 12 uniforms are built**, awaiting review.

Known limits, to check in review:
- Shapes were modelled from knowledge of each vehicle, not traced from drawings: layouts and signature
  features are right, exact proportions are approximate.
- Buildings are invented military-base designs in each country's own shape language (see
  `tools/blender/military.py`); they are not specific real sites.
- Germany's Type 520 transport is modelled as a generic landing craft and still needs checking.
- The M1A2 is over the 12k triangle budget (18k).
- The Tu-95's propellers do not spin.

## Rules

1. **Nothing is shared between countries.** Every vehicle, aircraft, ship and building is its own model.
2. **If a country doesn't operate something, it doesn't get it.** That slot is removed from its menus and AI.
3. **Units carry their real names.** Stats stay as they are unless balance needs a change later.
4. **Soldiers keep the current models,** with a distinct uniform per country.
5. Where two countries operate the same real system, one gets it and the other gets a different real
   system, or nothing.

## Roster

— = the country does not get this unit.

### Land

| Role | USA | UK | Germany | France | Russia | China |
|---|---|---|---|---|---|---|
| Tank | M1A2 Abrams | Challenger 2 | Leopard 2A7 | Leclerc | T-90M | Type 99A |
| Light vehicle | Humvee | Jackal | Fennek | VBL | BTR-80 | Dongfeng Mengshi |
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
Naval Dock, SAM Site) plus its 2 national buildings: 84 models. The current Power Plant becomes the
USA's.

## Totals

Land 52, air 25, sea 25, buildings 84: **186 models**, plus national uniforms for Rangers and Missile
Defenders. One script per model in `tools/blender/<country>/`; see CLAUDE.md "Asset pipeline".

## Performance

Only the two countries in a match are loaded: 4–6 MB each (31 MB for all six). Benchmark from the first
batch (Apple M2, 1600×900, headless Chromium, one run): 80 Abrams at 40 fps against 46 fps for the old
tank.
