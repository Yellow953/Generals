# Yellow Front — CLAUDE.md

A Command & Conquer: Generals–style real-time strategy prototype. You build a base with a dozer, manage money and power, produce ground units, aircraft and defenses, and destroy the enemy Command Center. One human player (team 0, yellow) fights one AI (team 1, red) on a single hand-tuned map.

**Platform:** web. Plain JavaScript (ES2020, no TypeScript, no framework, no bundler) on **Three.js r128**, rendered with WebGL in any modern desktop browser. Desktop builds (Mac/Windows) are planned later by wrapping the web build with Tauri or Electron. See "Roadmap".

---

## Running

```bash
npm run dev            # zero-dependency static server → http://localhost:5173
                       # add ?debug to the URL to expose window.__yf (see "Debug hooks")
npm install            # only needed for the tools below
npx playwright install chromium
npm test               # headless smoke test: loads the game, simulates 4 minutes, fails on JS errors / units in the river
npm run models        # Blender scripts → assets/models/<country>/*.glb (see "Asset pipeline")
npm run test:factions # maps + factions: deploys 5 map/faction pairings (all 4 maps), checks stats, exclusive content, both powers, pathfinding, AI, dock
npm run build          # dist/yellow-front.html: one self-contained file (esbuild bundles src/*.js; Three.js + tank model + voices inlined)
npm run optimize -- in.glb out.glb [--ratio 0.25] [--tex 512]   # shrink a generated 3D model for the game
```

You can't open `index.html` directly from disk (`file://`), because `fetch('assets/models/tank.glb')` is blocked there. Use `npm run dev`, or open the built `dist/yellow-front.html`, which works from disk.

## Files

```
index.html                 HUD markup only (top bar, generals powers, bottom panel, help, start/end screens)
src/style.css              All UI styling (Rajdhani font from Google Fonts, yellow/black theme)
src/main.js                Entry point (<script type="module">): imports every module in evaluation order
src/*.js                   The game as ES modules, one per old section, see "Modules" below
vendor/three.min.js        Three.js r128 (global THREE)
vendor/GLTFLoader.js       r128 examples/js GLTFLoader (attaches THREE.GLTFLoader)
assets/models/tank.glb     Game-ready Battle Tank (185 KB, ~4k tris, from Higgsfield/Tripo)
assets/audio/voice/        Voice-line clips (Cori UK, Piper TTS, radio filter), one mp3 per say() line
assets/source/             Original generated models (Tripo 3.4 MB textured; Hunyuan untextured). Keep as source.
tools/serve.mjs            Dev server (no deps)
tools/build-single-file.mjs  Inlines everything into dist/yellow-front.html
tools/make-voices.py       Renders the voice lines with Piper (free offline TTS) → assets/audio/voice/*.mp3
tools/optimize-glb.mjs     glTF-Transform pipeline: weld → simplify → drop normal/ORM maps → 512px JPEG → quantize
tools/smoke-test.mjs       Playwright smoke test (uses ?debug hooks)
docs/reference_screenshot.png  The original inspiration screenshot
```

## World conventions (read before touching gameplay code)

- **Units of length are arbitrary "world units".** The map spans `-MAP..MAP` on X and Z (`MAP = 300`), so it is 600×600. Land is a rounded square of radius `LAND_R = 258` (`coastE(x,z)` = distance to the shore); everything beyond is ocean. On River Crossing the river has 3 bridges (`BRS`) and 4 fords (`FORDS`); other maps differ, see "Maps and factions".
- **Axes:** +X = east (screen right), +Z = south (screen down), +Y = up. The camera looks from the south: `camera.position = (cam.x, cam.h, cam.z + cam.h*0.72)`.
- **Bases:** the player's Command Center is at (-180, 180) in the south-west. The enemy's is at (182, -182) in the north-east (`PD`/`ED` offsets).
- **Naval:** `NBLK`/`NINF` is a second pathfinding grid (deep water only, bridges block). `findPath(...,naval)`. Ships have `cls:'ship'`, `naval:true`; the Naval Dock (`dock`) builds Transport (`cap` 8, `board` order, `unloadShip`), Destroyer and Cruiser. A dock must touch the water: `touchesShore()` (pathfinding.js), used by both placement and the AI.
- **Model forward is +Z.** Heading angle `a` means direction `(sin a, cos a)`. Units use `rotation.order = 'YXZ'`, so the order is yaw, then pitch (slope), then roll/bank.
- `box(w,h,d,color,x,y,z,parent)` and `cyl(...)` take **y as the bottom** of the shape, not its centre.
- **Zoom** (input.js): the wheel sets a target height (24–150) and the camera eases to it, keeping the point under the cursor still; the shadow area scales with it.
- `BSIZE` (defs.js) scales each building shape's footprint and model; `mkBuilding` lays the model out unscaled (plus `src/details.js`: windows, doors, fences, clutter) and then enlarges it.
- Buildings are axis-aligned rectangles `w × d` (`BD[type].w/d`) that the player may turn in 45° steps when placing (`b.rot`: hold-click and drag, or `R`). Each one sits on a 3.5-unit concrete foundation at `footY()`, the highest ground under its footprint.
- **Teams:** `TEAM[0]` is yellow (`acc 0xf5c518`), `TEAM[1]` is red. Accent colour marks team ownership on every model.
- **Heights:** `TH` is the visual terrain heightfield (1-unit grid). `WH` is the walkable height, identical except it is raised on the bridge deck. Call `groundH(x,z)` for anything that stands on the ground. The water plane is at y = -0.6.

## Modules

The game was one 4.7k-line IIFE and was split into ES modules along its old section boundaries (the table below is the same list, now one file each). No build step is needed in dev: the browser loads `src/main.js` directly.

| File | Section |
|---|---|
| `defs` | constants (`MAP`, `PD`/`ED`, `$`, `rnd`, `clamp`), `TEAM`, `BD`, `PADS`, `UD`, `ARM` |
| `scene` | renderer, camera, lights, overlay canvas |
| `models` | materials, `box`/`cyl`, `mkBuilding`, `mkUnit`, `mkPlane`, `loadTank` |
| `maps`, `factions` | map definitions (data) · the six factions: buffs, exclusive units/building, `udef`/`bdef` per-team resolved definitions |
| `scenery` | what dresses the map, all generated in code: trees (pine, snowy pine, broadleaf, palm), boulders, grass tufts, ground grain and cliff strata shader, animated water, bridges, supply containers, oil seeps. Plants and pebbles are instanced per 80-unit chunk; `clearScenery()` removes them under buildings and economy nodes (trees on a new site topple first, `updScenery`). Per-map look is set in `maps.js` `palette` (`crown`, `tufts`, `paved`, `shallow`) |
| `terrain`, `pathfinding`, `icons`, `audio` | as named. `buildTerrain(mapDef)` regenerates the whole map; `initGrids()` rebuilds the pathfinding grids from it |
| `state` | `G` (shared mutable state), `ents`-related helpers, spawning |
| `helpers`, `effects`, `combat`, `units`, `buildings`, `powers`, `ai` | geometry/targeting helpers, FX, combat, unit logic + jets, building logic, generals powers, enemy AI |
| `fogmat`, `fog` | fog of war: `FOG` grid + terrain shader patch (`applyFog`), player vision every 0.2 s (`updateFog`); `?nofog` disables it. Enemy units are hidden outside vision (`e.fogHidden`), enemy buildings stay once seen |
| `ui`, `minimap`, `input`, `overlay` | command card + control groups, minimap, mouse/keyboard, health bars and drag box |
| `loop` | `step(dt)` and `frame()` |
| `menu` | loading screen, title, skirmish setup, `deploy()`, `boot()`, `window.__yf` |

**Rules for working with modules**
- ES imports are read-only. Variables that several modules assign live on **`G`** (`G.ents`, `G.money`, `G.sel`, `G.started`, `G.over`, `G.gameT`, `G.placing`, `G.targeting`, `G.shake`, `G.bgOn`, …). Always read and write them as `G.x`; never `import` and assign. A variable only assigned inside its own module can be a plain `let` with an `export`.
- Modules import each other in cycles (functions reference each other lazily), which is fine as long as nothing uses another module's value at the top level during evaluation. `main.js` fixes the evaluation order. Put code that must run at load time (event listeners, setup) in the module that owns it and check `npm test` after moving things.
- `THREE` and `THREE.GLTFLoader` are globals from `vendor/*.js` (classic scripts loaded before the module).

## Architecture (module contents in file order)

| Section | What lives there |
|---|---|
| definitions | `TEAM`, `BD` (buildings), `PADS` (airfield jet pads, local coords), `BUILD_ORDER` (dozer menu), `UD` (units), `ARM` (damage table) |
| three setup | scene, renderer (PCF soft shadows), camera, hemisphere + sun light, overlay canvas |
| materials & primitives | cached `mat()`, `box()`, `cyl()`, `mkBuilding(type,team)`, `mkUnit(type,team)`, `mkPlane()` (airstrike plane), `ringFor()` selection rings |
| generated 3D model | `loadTank()`. Loads the GLB (from `assets/models/tank.glb`, or from `window.__TANK_GLB_B64` in the single-file build), rotates +90° so it faces +Z, scales it to 5.2 units long, and makes a tinted material per team. Falls back to the box tank if loading fails. |
| terrain | seeded value-noise hills (`mulberry(1337)`); river polyline `RIV` (`rivAt(t)`); road Bézier `ROADPTS`; flat zones `BASES`; `FORDS` (shallow, walkable); bridge `BR` + `onBridge()`; `ROCKS`; heightfields `TH`/`WH`; distance grids `RDG` (river) and `RDR` (road); painted ground texture; water plane; bridge mesh; instanced rocks and trees; minimap background |
| pathfinding | A* on a 2-unit grid (`CS=2`, `GN=110` cells per side). `SBLK` = static blocked cells (deep water, rocks, map edge). `SINF` = static blocked cells inflated by 1 cell (clearance). `BBLK` = building footprints (+1 unit). `rebuildBld()` must run whenever a building is added or removed; it bumps `gridVer`, which makes units re-plan. `findPath()` returns line-of-sight-smoothed waypoints. `walkable()` checks the un-inflated grid for physical collision. |
| icons | renders each building/unit model to a data URL with a second WebGLRenderer (used by the command buttons) |
| audio | WebAudio synthesized SFX (`sfx(kind,x,z)`, distance-attenuated) plus voice lines (`say()`: plays `assets/audio/voice/<slug>.mp3`, falls back to `speechSynthesis`), throttled; "base under attack" may interrupt other lines. Add a new `say()` line to `LINES` in `tools/make-voices.py` and re-run it |
| state | `ents` (every unit and building), `BLD` (live buildings, rebuilt each step), `sel`, money, `PW` (power per team), `fx`/`shells`/`planes`/`bombs`, generals `powers` |
| geometry helpers | `rectDist`, `entDist`, `cls`, `canHit`, `findEnemy`, `powerFactor`, `isOffline`, `HEAL`, picking (`screenToGround` ray-marches the heightfield; `pickEnt` raycasts the meshes) |
| effects | explosions, smoke, debris, scorch decals, tracers, muzzle flashes, missile smoke puffs, heal crosses, floating text, move markers |
| combat | `muzzle()`, `aimPt()`, `fire()` (instant tracers for rifle/mg/heli, `shells` for cannon/missile/aa/arty), `updShells()`, `damage()`, `areaDamage()` (airstrike bombs, hits both teams), `areaDamageTeam()` (artillery, enemies only), `kill()` |
| unit logic | `moveToward()` (vehicles turn on the spot, then drive along their facing; speed is smoothed), `followPath()`, `chase()`, `updUnit()` (orders: `move`/`amove`/`attack`/`build`/`repair`, auto-targeting, minimum range), the jet code (`jetPad`, `jetTakeoff`, `updJet`), and `separate()` (crowd separation, building push-out, terrain revert, ground height, vehicle pitch/roll from the slope) |
| buildings | `updBuilding()`: production queue, income, healing auras, turret/SAM fire; everything stops when the building is offline |
| planes & powers | `flyover()` (generals-power plane), bombs, `launchPower('air'|'para')` |
| enemy AI | `AI` timers, production cycles `AIF`/`AIB`, helicopter production, attack waves, re-targeting, guards returning home |
| UI | toasts, `setSel()`, `buildCmds()` (the command card depends on the selection), `queueUnit`, building placement (`startPlace`/`canPlace`/`tryPlace`), `issueMove()` (formation offsets; jets get `guard`), power-button UI, `updInfo()`, `updTop()` |
| minimap / input / overlay | minimap draw and click; mouse/keyboard; health bars, construction/production bars, jet ammo pips, OFFLINE labels, rally lines, drag box |
| game loop | `step(dt)` (simulation), `frame()` (render + UI). `dt` is clamped to 0.05 s. |
| setup | `loadTank()` → `makeIcons()` → spawn the starting bases and guards → enable DEPLOY |

### Entity model
(`ents` below is `G.ents`.)
Every unit and building is a plain object in `G.ents`:
`{id, team, type, d (its BD/UD definition), mesh (THREE.Group, mesh.userData.ent points back), pos (=== mesh.position), hp, maxHp, r, isUnit|isBuilding, dead, ring}`.
Extra fields by kind:
- **Units:** `order {t, x, z, P (path), …}`, `target`, `cool`, `turret` (optional Group), `moving`, `vel`, `px/pz` (previous position, used for collision revert).
- **Buildings:** `constructing`, `progress`, `queue [{type, t}]`, `rally`, `scaffold`, `healRing`.
- **Jets:** `home` (airfield), `slot`, `landed`, `ammo`, `reload`, `heading`, `tk` (takeoff state).

Dead entities are flagged `dead`, then filtered out of `ents` every 2 seconds.

### Core rules (current balance)
- **Economy** (`src/economy.js`): start with $10,000. The Command Center pays $25 every 5 s (a safety trickle). The real income is hauled: `G.nodes` holds supply areas (finite: $20,000 beside each base, two of $30,000 mid-map) and two oil fields per base; they are not entities. A Supply Center gives one free **Supply Truck** (`truck`, `hauler`, $600 for more) and pays on delivery: $250 per container load; an **Oil Derrick** (`derrick`, $2,500, oil fields only, needs power) pumps $14/s into a $1,600 store that trucks collect, selling at 1.6× ($400 per load). A truck with no order runs itself (`updHauler`); a move/stop order sets `e.manual` until it is right-clicked onto supplies, a derrick or a Supply Center. Auto-pick stays on the team's own half. `saleValue` applies faction income mods and Auto Loaders.
- **Prices:** every `cost` / build `time` authored in `UD`/`BD` is scaled at load by `PRICE` (0.7) and `BUILD_TIME` (0.75) in defs.js; dollar figures in this file are the authored ones.
- **Building HP:** the `hp` values in `BD` are multiplied by `BHP` (1.75, defs.js) so superweapons don't flatten bases.
- **Power:** HQ +4 and Power Plant +10. Consumers: Barracks -2, Supply -2, War Factory -4, Airfield -5, Turret -3, SAM -3. When consumption exceeds production (`powerFactor = 0`), turrets and SAMs stop firing, Barracks, War Factory and Airfield production pauses, healing stops and jets stop rearming. The HQ always works. The AI follows the same rule, so killing its power plants turns its defenses off.
- **Damage:** `damage = dmg × ARM[weapon][targetClass] × (0.8–1.2 random)`. Target classes are `inf`, `veh`, `bld` and `air`. A unit can attack a target only if the multiplier is above 0 (`canHit`). Rifles, MGs, cannons and artillery can't hit aircraft. Avengers (`aa`) and SAM Sites hit only aircraft. Helicopters can't target jets.
- **Healing:** the War Factory repairs vehicles within 12 units (30 hp/s); the Barracks heals infantry within 10 units (10 hp/s). The Airfield repairs parked jets (and Comanches within 8 units) at 25 hp/s; jets in flight don't heal. A dozer repairs buildings at 5% of max hp per second (minimum 40/s) when ordered with right-click on a damaged building. An idle dozer (no order) also auto-repairs the nearest damaged building of its team within 30 units (`AUTO_REPAIR_RANGE`), then idles again; any order from the player overrides it.
- **Airfield size:** modelled 30 × 16, enlarged by `AF_SIZE`; `PADS` and `RUNWAY` in defs.js are the world-unit pad, centreline, roll start and parking height.
- **Jets (Raptor):** 4 missiles. A strike is one pass: the first shot that lines up starts a volley of the jet's whole load (`e.volley`), and a bomber drops all its runs' bombs as one long stick, so jets don't circle under fire. Right-clicking an enemy is a strike: the jet attacks, then returns to base. Right-clicking the ground is a guard order: the jet circles the area, attacks enemies within 34 units, and returns home when out of missiles. Takeoff: wait on its stand (one jet on the runway/taxiway at a time) → taxi along waypoints (`taxiAlong`: turn-rate limited, never sideways) out to the parallel taxiway, east, up the east link onto the runway → roll west → climb. Landing (`jetLanding`): approach from the east, touch down, roll out, leave by the west link, taxi east and into the stand, turning to park nose-out; carrier fighters come in from astern. With no target, a guarding jet flies the edge of the area in an exact circle at 40% speed. Jets rearm 1 missile every 2 s on their pad (needs power). A guarding jet or bomber that runs out remembers the area (`e.resume`) and flies back once fully rearmed; a new order or "Return to base" forgets it. An airfield holds at most 4 jets.
- **Strike reveal:** the player's targeted powers uncover the target area for a few seconds (`revealStrike`, powers.js). The reveal leaves no memory: buildings not scouted by your own units are hidden again.
- **Generals powers:** Airstrike (6 bombs, 420 damage each, 80 s cooldown) and Paradrop (5 Rangers, 90 s cooldown).
- **Tech tree:** `BD[type].req` lists the finished buildings a type needs: Barracks and Supply need a Power Plant; Derrick needs a Supply Center; War Factory needs Barracks + Supply; Turret needs Barracks; SAM, Airfield and Dock need a War Factory. `techMissing(type, team)` (helpers) is the single check, used by the command card (locked buttons, "Needs …"), `startPlace`/`tryPlace`, and the AI. `spawnBuilding(..., built=true)` bypasses it (debug/tests).
- **Start:** neither side has any units; each gets only its Command Center and trains its first dozer.
- **AI economy and base:** the AI starts like the player: just a Command Center, and `startCash` (per difficulty) in `G.aiCash`. Its income is the Command Center trickle plus truck deliveries (× `G.aiIncome`); it keeps `DIFFS.trucks` trucks and builds derricks on its oil fields. `updAIBuild` (ai.js) sends a dozer to each new building site in `AI_ORDER` order, paying up front, one new site per `buildGap` seconds. It saves for the next building before buying units, rebuilds destroyed buildings the same way, and replaces dead dozers. Units, helicopters and jets are paid from `G.aiCash` (`aiPay`).
- **AI difficulty (Easy / Normal / Hard):** picked on the skirmish setup screen (`cfg.difficulty`), applied by `setDifficulty()` in `src/ai.js`. All tunables live in the `DIFFS` table there (including extra War Factories / Barracks, damage and armour multipliers, base defence, harassment raids and the second generals power) (first wave time, wave size and growth, production speed, rebuild income, counter-building, smart targeting, AI airstrike, Raptor raids). Normal is the original balance plus counters, an airstrike and one jet. AI behaviours: builds Avengers vs your aircraft, Humvees vs infantry, Missile Defenders vs vehicles; waves sometimes target weakly defended power/economy buildings; the AI generals airstrike hits the densest cluster of your stuff (and also damages anything else there); Raptors raid targets with no anti-air within 48 units.
- **AI (baseline, Normal):** produces a tank-heavy mix from the War Factory, plus Rangers and Missile Defenders, plus a Comanche roughly every 55 s after 3 minutes. Attack waves start at 2:00, get 2 units bigger each time and come every 70 s. Units flagged `guard: true` stay at home.

## Maps and factions

**Maps** (`src/maps.js`, pure data). Each map has its own landmass (`land(x,z,n)` = signed distance to shore), start slots (`starts: [{id,label,x,z,rot}]`), road, water, mountains, palette and rocks/trees:
- `crossing` River Crossing: temperate square, diagonal river, 3 bridges, 4 fords, corner bases.
- `highway` Desert Highway: wide landscape strip (292×196), bases west/east on one straight road, sandstone mesas (flat-topped `steep` ridges) split it into lanes, 2 oases, palms.
- `pass` Frozen Pass: tall strip (178×292), bases north/south, two ridge walls with gaps on opposite sides (snaking road), flank gaps at the wall ends, snow caps (`palette.cap`).
- `archipelago` Archipelago: islands joined by sand bridges (`isles()`), the only land route is through the central island; `naval: true` makes the AI build a dock and a fleet.
The base layout in menu.js/ai.js is authored for a player in the south-west facing north-east. `startXf(slot, team)` (maps.js) rotates it by `slot.rot` quarter turns around the team's canonical HQ (`CANON`) and moves it to the slot; the enemy layout is the 180° mirror (`rot + 2`). Ridges are impassable (`isRock`, ridge height > 6) and never cover the road. AI build slots are validated by `findSite()` (ai.js) because the authored layout can land on rock or water on other maps. To add a map: add an entry, mind the symmetry (point-symmetric starts), set `ready: true`. `menu.js` `ensureTerrain()` calls `buildTerrain(def)` + `initGrids()` when the selection changes and again in `deploy()`; anything cached from terrain elsewhere must be refreshed there.

**AI navy:** on `naval` maps `findDockSite()` adds a Naval Dock to the AI plan; `updAI` builds ships (`AIN`, capped by `DIFFS.fleet`) and every 50 s sends idle ships to open water next to the player's nearest building (`navalGoal`).

**National looks** (`src/styles.js`): per-country palette, roof shape and flag for buildings, plus paint, headgear and vehicle kit for units, applied by `mkBuilding`/`mkUnit` from the team's faction (so icons are re-rendered in `deploy()`). Primitives (`box`, `cyl`, `mat`) live in `src/mats.js`.

**Factions** (`src/factions.js`): the six lobby countries are real and play very differently. Each has `swap` (generic unit → its own, used by production menus, AI lists and paradrops; about 4 exclusive units), `ban` (units the country does not really operate, e.g. no heavy bomber for UK, Germany or France; real names are in `NAMES`, `nameOf(country, type)`), `buildings` (2 exclusive structures), passive `mods` (hp/dmg/range/speed/cost/time/income/power/regen by `kind`/`cls`/`arm`/`type`/`defence`), `start` (starting money multiplier) and two Generals `powers` with a `kind`:
`bombs {n,dmg,rad}` · `barrage {shells,rad,dmg}` · `emp {rad,secs}` (stuns enemy vehicles/ships/buildings: `e.stun`) · `drop {unit,count}` · `repair {frac}` · `cash {amount}` · `reinforce {unit,count}` (spawn at the Command Center). Targeted kinds are in `TARGETED` (powers.js); the others fire on click. `castPower(team, key, x, z)` is used by the player and the AI.
Exclusive units/buildings live in `UD`/`BD` (defs.js) with `faction`, `model` (base model; models.js adds `scale`/`tint`/`decorate()`), `blurb`; `batch: 2` trains a squad of two per queue item.
- **Always use `udef(type, team)` / `bdef(type, team)`** when a team is known (cost, time, hp, req, produces). Entities keep the resolved copy as `e.d`, so combat/movement/income pick the buffs up automatically. Check `e.d.model || e.type` (not `e.type`) when you mean "is this a heli/sam/tank…". `setFactions(a, b)` runs in `deploy()`.
- Building effects: Satellite Uplink (usa, +25% vision in fog.js, powers 1.3× recharge in loop.js), Automated Assembly (germany, +25% production speed in buildings.js), Missile Silo (russia, `d.charge` s to charge in buildings.js, `launchSilo` in powers.js), Propaganda Tower (china, `HEAL` in helpers.js), Eiffel Radar Tower (france, `sight: 135`), turret/SAM variants (bunker, pillbox, railgun, quad, patriot, s300) work through the normal `dmg/range/arm` fields, Trade Center is an income building. `hasBuilding(team, type)` checks for one.
- The AI builds its faction's buildings in extra `AI_ORDER` slots and uses its unit swaps and (as its airstrike slot) its own power.

## Newer features (quick reference)

- **Power aircraft** (`mkPlane`): strikes fly three of the country's bomber (or fighter-bomber), drops its `airlifter` (`tools/blender/airlifter.py`).
- **Heavy Bomber** (`bomber`, Airfield): a `jet` with `arm: 'bomb'`; `dropBombs` (powers.js) drops a `stick` of bombs that damage both sides.

- **War Factory** also builds `towed` howitzers, `mrls` (a `salvo` of rockets) and `lrsam` launchers; all need `deploy` seconds standing still before firing. Real names are in `NAMES` (factions.js); use `udef(t, team).name` for display.

- **Artillery Emplacement** (`howitzer`, needs a War Factory, has a minimum range) and **Attack Drone** (`drone`, from the Airfield, long sight to spot for artillery).

- **Commands:** `F` attack-move, `G` **guard area** (click the map: units defend a 32-unit circle and return to it; order `{t:'guard', x, z, r}`, `ordDone`/`guardFind` in units.js), `V` hold position, `X` stop, `Delete` sell. Jets keep their own guard circle (34).
- **Selling/upgrades:** `startSell`/`finishSell` in buildings.js (50% refund, 4 s, offline while selling, demolition scaffolding). Research happens at the **Tech Center** (`tech`, needs a War Factory): `RESEARCH` in defs.js (Turbine +6 power, Auto Loaders +50% income, Rapid Production +40%, Reinforced Armor −15% damage taken, Advanced Munitions +15% damage, Wide-Area Optics +25% vision). State is `G.tech {done, cur, t, queue}`; one research at a time with a queue of up to 5 (paid when queued), advances in `updBuilding` while powered.
- **Scaffolding:** `mkScaffold` (models.js) is used for construction and demolition.
- **Forward bases:** every building can be placed anywhere clear and flat (no near-base rule).
- **AI power:** if its next building would leave it short, `updAIBuild` builds a Power Plant first, adding a slot with `addPowerSlot` when the layout's are used up.
- **Healing:** a unit repaired by a building heads for its `dropPoint(b)` (rally point or exit) when fully healed.
- **Navy:** Dock builds Transport, Destroyer, Cruiser, Submarine (stealth; `spotted()` in helpers.js; torpedoes only hurt ships), Carrier (flak only hits aircraft, repairs nearby ships). Built from boxes in models.js.
- **Infantry models:** `tools/blender/soldier.py` builds a rifleman (`ranger`) and a specialist (`missile`) per country, painted, with that country's camouflage, helmet and weapons (the UK specialist is the SAS Commando with a suppressed rifle). The legs are separate parts (`legL`, `legR`) swung by `updUnit`; a team disc and shoulder patches mark ownership.
- **Icons:** `icons.js` renders unit/building icons from the models (fitted frame, shadow, rim light) and draws the command/research icons as SVG in one style; art sits in the upper part of the tile because the label covers the bottom third.
- **Guide:** the **? Guide** button (or `H`) opens the in-game Field Manual (index.html `#guide`).

## Performance rules
- **Terrain:** distance grids are rasterized per segment and capped at `DCAP` (24), so never use `RDR`/`RDG` for thresholds beyond that. Rocks are looked up with `rocksAt(x,z)`, not by scanning `ROCKS`. The ground is split into 60-unit tiles for frustum culling.
- **Models:** `bake()` (bake.js) merges static meshes by material at the end of `mkBuilding`/`mkUnit`. A child mesh that moves, hides or is referenced later must be in a `userData` node listed in `ANIMATED`.
- **Blender models**: only the two countries in a match are fetched (about 4–6 MB each).
- **Icons** are lazy getters on `ICON` (rendered on first use, then prewarmed in idle time). Voice clips load in the background.

## Gotchas we already hit (don't repeat them)

1. **Three.js r128 has no `CapsuleGeometry`.** Calling it broke the airstrike silently. Stick to geometries that exist in r128, or upgrade Three.js deliberately (a breaking change; see the roadmap).
2. **`String.replace` with code in the replacement string:** `$&`, `$'` and similar sequences get interpreted. Always pass a **function** as the replacement (see `tools/build-single-file.mjs`).
3. **Claude artifact hosting can't serve `.glb` files.** That's why the single-file build embeds models as base64.
4. **Generated GLBs are huge** (2048px PBR textures, 15k+ triangles). Always run `npm run optimize` before adding one. From the RTS camera, 512px and about 4k triangles look identical.
5. **Generated models are a single mesh**, so the Tripo tank has no separate turret. The whole tank turns to face its target (`e.turret` is undefined). To get turret aim back, split the turret in Blender into a child node and set `g.userData.turret`.
6. `rebuildBld()` must run after any building is added or removed. Otherwise pathfinding walks units through buildings.
7. Ground-level y values must use `groundH(x,z)`. Hard-coded y = 0 breaks on hills (effects, markers, projectiles, placement).
8. When you replace one branch of an `if/else if` chain in `mkBuilding`, check you didn't duplicate an `else if (type==='…')` header. That bug once hid the SAM Site model.

## Debug hooks & testing

Open `http://localhost:5173/?debug`. `window.__yf` exposes:
`cam` (x, z, h), `ents()`, `spawnUnit(type,team,x,z)`, `spawnBuilding(type,team,x,z,built)`, `spawnUnitFrom(building,type)`, `issueMove(units,x,z)`, `findPath(sx,sz,tx,tz)`, `groundH`, `canHit`, `AI`, `powers`, `setSel(arr)`, `ff(steps)` (fast-forward the simulation in 0.05 s steps), and `give(money)`.

The usual workflow for a change: make it, then run `npm test`. For visual changes, also take Playwright screenshots, positioning the camera with `__yf.cam`. For gameplay changes, write a scenario with `spawnUnit` + `ff()` and assert on the outcome (for example, "the jet fires 4 missiles, then `landed === true`").

## Asset pipeline (Blender → game)

The plan and the per-country roster are in `docs/ASSET_PLAN.md`. **Nothing is shared between countries.**

- One script per model: `tools/blender/<country>/<role>.py` (game coordinates, 1 unit ≈ 1 m). A role is a unit's base model (`tank`, `humvee`, `jet`, …: `ud.model || type`) or a building type (`power`, `patriot`, …). All 198 exist.
- The US vehicles, aircraft, ships and power plant are written out in their own scripts. Everything else is a few lines that call a shared module: `military.py` (the base kit in the style of an RTS military base: each country's own `hall()` roof shape (`SHAPES`), `block()`, `mast()` and `emblem()`, plus the command centre, war factory, supply centre, barracks and tech centre), `arch.py` (the other buildings and defences), `land.py`, `air.py`, `sea.py` (one branch per country). `lib.py` has the primitives and export, `parts.py` the fittings (wheels, tracks, guns, wings, hulls, windows…).
- `npm run models [-- usa | usa/tank]` writes compressed `assets/models/<country>/<role>.glb` plus `manifest.json`. `npm run preview -- usa` renders a labelled contact sheet to `dist/` in the country's colours (`--name=x` names it). Both run two Blender jobs at once on the GPU (`YF_JOBS` changes that); the first GPU run compiles kernels and is slow. All models take about 15 minutes.
- `src/blender.js` loads only the two countries in the match (in `deploy()`), colours by material name (`BMAT`; `paint` follows the country) and merges each part into matte/gloss/glow meshes with vertex colours. A country without a model for a role keeps the box model.
- A Blender model skips the box-model extras (`styleUnit`, faction `scale`/`tint`, `addDetails`, `decorate`); buildings still get the flagpole.
- **Animated building parts:** shared helpers put pieces into `lib.moving(...)` parts (`door`, `fan0-2`, `spin0-1`, `crane`, `trolley`); `animate()` in buildings.js drives them while powered. Ground units start inside the `door` and drive out (`doorway()` in state.js, `e.exit` in units.js).
- A node named `turret` rotates; its pivot may be anywhere (recoil is relative to it). Other animated parts: `rotor`, `trotor`, `prop`, `beam`, a soldier's `legL`/`legR`, and a truck's `crate`/`barrels`. `export(..., muzzle=(x, y, z))` stores where shots leave the gun.
- Buildings are modelled in the unscaled footprint with the ground at y = 0.5, on `military.apron()`. They are **painted** (`export(..., painted=True)`): panels, seams, shading and colour are baked into the texture (1024px, 512px for defences) and the model exports as one `painted` material, so the game does not recolour it. Only `accent` / `glow` stay separate and take the team colour. Country colours for buildings are `PALETTES` / `paint(country)` in `military.py` (not `styles.js`); surface patterns are `PAINT` / `_painter` in `lib.py`. Vehicles are not painted: they keep the grey weathering bake and the `BMAT` colours. `usa/factory.py` is the hand-written reference for the building style.
- The GPU can leave a bake partly black without an error; `_bake_ok` (lib.py) catches that and redoes it on the CPU. If previews look black, rerun with `YF_JOBS=1`.
- Aircraft wheel bottoms sit about 0.35 below the origin (after scaling) so they park on the pad; carrier decks are at y = 2.05 with the island to starboard (-x).
- Soldiers are painted models (`soldier.py`, `camo` pattern in `lib._painter`; `lib.AO_DISTANCE` is lowered for them). The old Tripo soldiers remain in `assets/source/`.
- Model after the real vehicle (trace a side drawing for proportions). Triangle budget: vehicles about 12k (the tank is 18k), buildings 15–20k (command centres up to 29k).
- GLBs are meshopt-compressed (`vendor/meshopt_decoder.js`); positions stay float so part pivots are kept.

## Asset pipeline (Higgsfield → game)

1. Generate in Higgsfield. **Tripo text-to-3D (5 credits)** gave the best results: textured and game-ready. Hunyuan 3D std (7 credits) returns geometry only (no textures). Meshy 6 (25 credits) is the option for rigged and animated characters (infantry). The prompt that worked: *"Modern main battle tank, stylized game asset for a real-time strategy game, clean chunky shapes, olive drab military paint, separate rotating turret with long cannon, tank tracks, readable silhouette from above, no base, no background"*, with negative prompt *"ground plane, base, pedestal, text, logo, soldiers"*.
2. Keep the original file in `assets/source/`.
3. Optimize: `npm run optimize -- assets/source/x.glb assets/models/x.glb`.
4. Check orientation: Tripo models face −X, so `loadTank()` rotates them +90° to face +Z. Scale to the gameplay size, put the bottom at y = 0, centre it on X/Z.
5. Integrate: generalize `loadTank()` into a model registry (`MODELS[type]`), then branch in `mkUnit`/`mkBuilding`. Tint per team by cloning the material (`color` multiplies the texture) and add an accent stripe in `TEAM[team].acc`.
6. Every other model is still built from boxes in `mkUnit`/`mkBuilding`, which is fine as placeholders.

**IP rule:** the game is *inspired by* C&C Generals. Don't use EA names, factions, logos, UI art, audio or assets. Generic real-world military hardware names (M88, Paladin, Avenger, Comanche, Raptor) are fine.

## Roadmap / backlog (rough priority)

- **Code structure:** modules are done; next could be splitting `units.js` (jets into their own file), moving `G` fields into per-domain stores, and Vite + TypeScript. Keep the single-file build working.
- **Three.js upgrade** (r128 → current) with ES module imports; check the lighting/colour-space changes.
- **Assets:** generate Higgsfield models for the buildings, jet, Comanche, artillery, Humvee and Avenger. Add Meshy rigged infantry with walk/fire animations (AnimationMixer). Add a turret split for vehicles.
- **Gameplay:** veterancy; upgrades; a second faction; a capturable oil derrick / supply docks; selling buildings; AI fog of war (the AI still sees everything); jets automatically returning to their guard area after rearming (optional).
- **Pathfinding:** flow fields for big groups; dynamic unit avoidance (RVO); formations that keep their shape.
- **AI:** build orders (the AI currently doesn't rebuild), scouting, target priorities, using its own jets and generals powers.
- **Multiplayer:** deterministic lockstep (would require fixed-point or carefully deterministic math). This is a big project.
- **Desktop builds:** wrap with **Tauri** (small binaries, Mac and Windows) or Electron. Steam later, via either.
- **Save/load, settings menu, music, a proper main menu, campaign missions.**