# CLAUDE.md

Ella · Robot Barista 3D: an experiential robot-barista avatar who makes and showcases five coffees, for
glasses-free 3D (DisplayXR inline-3D SDK); also runs 2D. Inspired by a photo of a robot-barista kiosk menu
(Double Espresso, Americano, Cappuccino, Latte, Flat White).

## Ground rules

- **Original design only.** Ella's look, the booth and all art are original. No real company names, logos
  or kiosk branding (the photo's operator brand is deliberately absent). The repo is public.
- **No build step.** Plain ES modules; three 0.161 (+ `three/addons/`) and `@displayxr/inline3d` 1.45.1 from
  jsDelivr via the import map in `index.html`. Models in `assets/models/` are Tripo-generated (see below); every
  one has a procedural stand-in, so the demo still runs with `?noassets` or when a file fails to load.
- **Deploy = push to `main`** (Pages from the main root, `.nojekyll`).
- **No `transmission` materials** (an extra scene pass per eye). Glass is a thin transparent lathe drawn after
  the liquid layers.
- `js/stage.js` and `js/util.js` are copied from displayxr-robot-cafe (attach-pattern rig, per-eye bloom).
- Style: 2-space indent, single quotes, a header comment per module explaining why.

## Layout

| File | Role |
|---|---|
| `js/main.js` | Boot, HUD (subtitles, stage chips, drink card, menu), toolbar, keys, URL params |
| `js/show.js` | Director: owns the scene; turns an order into actions (stage, dur, begin/tick/end); tour, wave, idle; `simulate(sec)`, `status()` |
| `js/ella.js` | The avatar: model, face-screen canvas (moods, blink, gaze, lip flap), two-bone arm IK, grab/release |
| `js/drinks.js` | `DRINKS`: vessel, layers (fractions, bottom→top), top art, process, facts, Ella's lines |
| `js/glass.js` | `VESSELS` profiles; `Glass` with stacked layer cylinders, crema/latte-art disc |
| `js/bar.js` | Booth, counter, machine (gauge), grinder, tamper, rack, turntable/hatch, gallery riser, lights; `P` station points |
| `js/props.js` | Portafilter, pitcher, kettle, streams, steam puffs, floating beans, 3D callout labels |
| `js/camera.js` | Shots (ella, machine, showcase-pour, showcase, gallery, wide); Auto follows `show.shot`; viewer point for Ella's gaze |
| `js/audio.js` | Synth SFX + `Voice` (speechSynthesis) |
| `js/assets.js` | `loadModel(name)` (Draco GLB from `assets/models/`, resolves `null` on failure), `fit`, `dress` |
| `js/ellaskin.js` | `EllaSkin`: drives the rigged Tripo Ella from the procedural IK (spine lean, head turn, arm bones) and lays the face screen on her visor |
| `tools/tripo_generate.py` | Tripo text→model (+ rig for `ella`); key from `TRIPO_API_KEY` only |
| `tools/blender/` | `prep_prop.py` / `prep_character.py` (decimate, WebP, Draco), `cut_boxes.py` (delete faces in boxes) |
| `tools/viewer.html` | `?m=a,b`: renders models front (+z) and side to check orientation |

## Conventions

- World metres, +z toward the viewer, counter top `C` = 0.95, Ella on a rail at z = −0.3 (`ella.tx`).
- A prop is `{ group, grip }`; `ella.grab()` keeps the hand→prop offset, so to put a prop at `pos` aim the
  hand at `pos - hands[k].offset`. `ella.gripTarget(prop, pos)` gives the hand target to pick it up.
- Layers: 0 world, 1 the 3D callouts.
- Actions never use timers or promises, so `simulate()` is deterministic.
- Ella's arm lengths are `ella.L1/L2` (the Tripo body's are shorter: 0.283/0.252). When a hand target is out of
  reach she leans in automatically (`autoLean`). The kettle has its own *fetch kettle* step because it is out of
  reach from the machine.
- **Arm physics.** The machine and grinder are built facing +z, then turned on pivots (`MACH`, `GRIND` in
  bar.js, `unitPoint()` maps build-frame points) so their fronts face +x toward Ella: she works them from the
  side, never through them. The portafilter handle points +x (`PF_YAW`). Rules the IK keeps:
  - each hand stays on its own side of her body (targets past the midline are clamped);
  - she turns (`autoYaw`) so each target sits in front of the shoulder of the hand doing the work;
  - the elbow swings around the shoulder→wrist line (`choosePole`) to keep the upper arm and forearm out of
    `bar.obstacles` (machine and grinder bodies) and, softly, her own torso (measured from the mesh);
  - resting hands are pulled clear of obstacles and of the kettle and pitcher (`clearOf`);
  - held props follow the actual palm, not the requested point, and turn with their own yaw;
  - items move between stations with `show.carry()`: pulled in beside her hip, walked, then reached out.
- Tripo rigs name arms anatomically (the character's left arm is on +x); `EllaSkin` matches the arm chains to
  Ella's L (−x) and R (+x) by shoulder position, and aims bones with full frames (bone direction + elbow hinge)
  so the arm twist reads like a real elbow.

## Tripo models

`TRIPO_API_KEY=… python tools/tripo_generate.py OUTDIR [names]` (prompts in the script; `name=TASK_ID` resumes a
task). **Never write the key into a file**: the repo is public. Prep raw downloads with Blender 5.3:
`blender -b --factory-startup -P tools/blender/prep_prop.py -- IN OUT --tris 20000 --tex 1024 [--yaw DEG]`
(rigged: `prep_character.py`; Ella uses `--tris 45000 --tex 2048 --color-tex 4096 --quality 92 --yaw -90`: lossy WebP at the default quality blurs her). Models must face +z after prep (check with `tools/viewer.html`). The machine
model had a baked-in portafilter, cut out with `cut_boxes.py`; the procedural portafilter, wand and buttons
stay on top of it. `show.loadAssets()` places each model where its stand-in was; `?assets=ella,drone` loads a
subset (handy for perf bisecting).

## Testing

Serve the folder and drive headless Chrome over CDP (Python + websocket-client; disable the network cache or
module edits look stale). `ella.show.order(id); ella.show.simulate(sec)` → `status()` has job/stage/action,
glass fill/art/location and `maxErr` (palm-to-target miss; only waves into the air may exceed 2 cm).
Each drink takes ~55–65 s; all five should end `on: 'turntable'` with fill ≈ the drink's layer total.
`show.errLog` records the worst miss per drink:action:hand while a prop is held or a drink is being made and
Ella is not walking (Tripo body: ≤ 6 cm, brief). Set `ella.show.ella.measure = true` to fill `show.penLog`:
the worst depth of an arm inside an obstacle per action (expect none for the machine or grinder; ≤ 3 cm grazes
of her own torso). Wait for `ella.show.ready` (a promise) before testing with models.

## Prop physics (js/physics.js)

- Props are upright cylinders; the machine, grinder, counter, rack, turntable, riser and pastry plate are
  solid boxes; counter, drip tray, rack, turntable, tamping mat, plate and riser blocks are support surfaces.
- Never snap a prop into place on release. Set it down with `setDown(hand, goal)` (hovers 4 mm above), give
  the action `until: () => this.over(prop, goal)` (the runner waits up to 2 s), then `letGo(hand, prop)`:
  it falls onto the support below. Only the portafilter's bayonet lock snaps (`phys.fix`, no gravity).
- Portafilter moves are level: twist (firm wrist, rate 30), drop 1.5 cm, slide 12 cm out; lock-in reverses
  it. Going down/up near the group head hits a tall glass waiting under it.
- `show.physLog` (always on): prop inside anything > 4 mm, or a resting prop floating, sunk or off its
  support, per drink:action:prop:what. Expect `{}` for all five drinks, and `show.placeMiss` null.

## Performance (measured on the Leia panel, DisplayXR Browser)

- **No CSS `backdrop-filter`** on HUD panels: over the full woven canvas it cost ~45 fps (10 → 54 fps).
- Live canvases that feed textures (face, gauge) use `getContext('2d', { willReadFrequently: true })`, no
  `shadowBlur`, and redraw only on change: a GPU canvas upload stalls the woven frame (4.8 → 10 fps).
- Result: 60 fps woven at High (5120×1440 SBS) with bloom, shadows and the full scene.
- With all Tripo models (Ella rigged, 40k tris, 4096 colour map; 2.9 MB of models): 59.5 fps woven (`?noassets` 59).
