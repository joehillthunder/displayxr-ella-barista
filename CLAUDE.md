# CLAUDE.md

Ella · Robot Barista 3D: an experiential robot-barista avatar who makes and showcases five coffees, for
glasses-free 3D (DisplayXR inline-3D SDK); also runs 2D. Inspired by a photo of a robot-barista kiosk menu
(Double Espresso, Americano, Cappuccino, Latte, Flat White).

## Ground rules

- **Original design only.** Ella's look, the booth and all art are original. No real company names, logos
  or kiosk branding (the photo's operator brand is deliberately absent). The repo is public.
- **No build step.** Plain ES modules; three 0.161 (+ `three/addons/`) and `@displayxr/inline3d` 1.45.1 from
  jsDelivr via the import map in `index.html`. No asset files: everything is procedural (canvas textures).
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

## Conventions

- World metres, +z toward the viewer, counter top `C` = 0.95, Ella on a rail at z = −0.3 (`ella.tx`).
- A prop is `{ group, grip }`; `ella.grab()` keeps the hand→prop offset, so to put a prop at `pos` aim the
  hand at `pos - hands[k].offset`. `ella.gripTarget(prop, pos)` gives the hand target to pick it up.
- Layers: 0 world, 1 the 3D callouts.
- Actions never use timers or promises, so `simulate()` is deterministic.

## Testing

Serve the folder and drive headless Chrome over CDP (Python + websocket-client; disable the network cache or
module edits look stale). `ella.show.order(id); ella.show.simulate(sec)` → `status()` has job/stage/action,
glass fill/art/location and `maxErr` (palm-to-target miss; only waves into the air may exceed 2 cm).
Each drink takes ~55–65 s; all five should end `on: 'turntable'` with fill ≈ the drink's layer total.

## Performance (measured on the Leia panel, DisplayXR Browser)

- **No CSS `backdrop-filter`** on HUD panels: over the full woven canvas it cost ~45 fps (10 → 54 fps).
- Live canvases that feed textures (face, gauge) use `getContext('2d', { willReadFrequently: true })`, no
  `shadowBlur`, and redraw only on change: a GPU canvas upload stalls the woven frame (4.8 → 10 fps).
- Result: 60 fps woven at High (5120×1440 SBS) with bloom, shadows and the full scene.
