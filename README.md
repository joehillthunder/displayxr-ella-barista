# Ella · Robot Barista 3D

An experiential robot-barista avatar for glasses-free 3D (DisplayXR inline-3D SDK) that also runs in 2D in any browser.

**Open:** https://joehillthunder.github.io/displayxr-ella-barista/ · **Attract mode:** add `?auto`

- **Ella** is an original robot barista with a face screen that blinks, smiles, focuses and lights up with hearts.
  On a 3D display she looks at your tracked eye position; in 2D she follows the pointer. She talks (browser
  speech synthesis, with subtitles) and waves.
- **The menu** (keys 1–5): Double Espresso, Americano, Cappuccino, Latte, Flat White. For each one she
  fetches the right glass, grinds and tamps, locks the portafilter, pulls the shot (gauge to 9 bar), steams
  milk to the right texture, pours with latte art (heart, rosetta, the latte's espresso mark), and serves.
- **The showcase:** the drink rises on a spinning turntable with a 3D callout for every layer (espresso,
  crema, steamed milk, foam) floating toward you, plus a card with size, ratio, caffeine, milk and a tip.
- **Menu tour** (G): Ella walks the gallery riser and explains all five drinks.
- Floating coffee beans drift in front of the screen; steam rises from fresh drinks.

Ella, the espresso machine, grinder, kettle, the drone overhead, plants, coffee sacks and croissants are 3D
models generated with Tripo; Ella's body is rigged and driven live by the arm IK, with her animated face
screen on the visor. Everything else, audio included, is procedural. `?noassets` runs the all-procedural
version.

## Controls

| | |
|---|---|
| 1–5 / menu | Order a drink |
| G | Menu tour |
| W | Say hi |
| V | Voice on/off (subtitles stay) |
| C | Camera: Auto → Ella → Showcase → Machine → Gallery → Wide |
| A | Attract mode (brews the menu on a loop) |
| F / Space / H | Speed 1×/2×/4× · pause · hide HUD; drag / wheel to look around |

URL: `?auto`, `?order=flatwhite`, `?tour`, `?cam=showcase`, `?depth=0..2`, `?quality=low`, `?mute`, `?nobeans`, `?mono`.
