# THE FRONT ROOMS

A first-person escape room built with three.js. Small horror, no monsters: just a house that is wrong.
Play solo, or co-op over Firebase. **Level 1: The Front Room** (the earlier 3-level prototype is kept in `legacy/`).

## Run it

```bash
python3 serve.py
```

Then open http://localhost:5318. There's no build step: three.js (r170) and Firebase load from CDNs.
Add `?debug` to log the run's puzzle answers in the console, and `?skipintro` to skip the opening cutscene.

Controls: mouse look (or ← → to turn) · WASD move · Shift run · C crouch · E or click to interact · F flashlight · H hint (press again for more) ·
T chat (co-op) · Esc pause · Space/Enter skips a cutscene. In close-ups (clock, music box, keypad) the panel on the right lists the keys.
If the browser refuses to capture the mouse (embedded panes and iframes do), the game switches to
hold-and-drag to look; a quick click still interacts.

## Level 1: the house

The house is a living room, a foyer with stairs to a dark upper floor (and a closet underneath), and a dining room.
Each run is seeded, so the answers change every time (co-op players share one seed).

1. Flashlight on the coffee table.
2. One of three couch cushions hides the TV remote, which has no batteries.
3. One of three sideboard drawers in the dining room has batteries.
4. TV channel 3 plays a home video filmed *in the mirror* above the fireplace, so the clock in it reads backwards.
5. Set the grandfather clock to the real (un-mirrored) time. It strikes thirteen and its case opens to give you a **fuse**.
6. Closet under the stairs → fuse box → power. The house wakes up… and the phone rings.
7. The voice gives three digits out of order (first, last, middle). They open the music box, which holds the **brass key** (deadbolt).
8. Channel 9 now shows four symbols in order. Glow paint charges in the light. Hit the ALL switch by the front door
   and six symbols appear around the house (two are decoys). Their digits in channel 9's order open the keypad.
9. Open the front door.

## Graphics

- Every texture is procedural: damask wallpaper, carpet, hardwood, brick, popcorn ceiling, upholstery and siding, each with a
  normal map, plus world-space grime so tiling never shows.
- ACES tone mapping, PCF soft shadows (moonlight, a lamp whose shade throws light pools, fireplace embers, ceiling fixtures,
  and a flashlight with a lens cookie), GTAO ambient occlusion, bloom, FXAA, and a VHS/film pass (grain, chromatic
  aberration, tracking noise, vignette, split-tone grade).
- One environment probe per room gives each room bounce light and reflections that match its own lighting.
- Ray-marched volumetric moonbeams through the window panes, dust motes that glint in beams, a mirror (real reflection), a CRT screen shader,
  animated embers, flickering lights, swaying curtains.
- Cutscenes: intro (outside → through the window → waking on the couch), TV push-in, the thirteen chimes, power-on,
  the phone call, and the ending. They use camera paths, depth of field, a letterbox, eyelid blinks, and subtitles.
- Batched static geometry keeps draw calls low. Graphics presets are LOW / MEDIUM / HIGH / ULTRA (menu or pause).
- All audio is synthesised with WebAudio, with HRTF positioning; the phone voice uses the browser's speech synthesis.

## Multiplayer (Firebase)

- Firebase project **The Front Rooms** (`tug0fwar`), free Spark plan.
- Realtime Database `tug0fwar-default-rtdb` (us-central1), with the rules in `database.rules.json`, plus Anonymous Authentication.
- Layout: `rooms/{CODE}/meta|state|players|chat`, plus `leaderboard`.
- Host a room, then share the 4-letter code (or `?room=CODE`). Items, doors, power, the clock and the lights are shared.
  Other players show up as figures with name tags and their own flashlights. Up to 6 players.

## Deploy (optional)

```bash
npx firebase-tools login
npx firebase-tools deploy --only hosting,database
```

## Code map

- `js/gfx/`: renderer and post chain, custom shaders, procedural textures, geometry and batching helpers
- `js/world/`: materials, house shell, props, lighting, atmosphere
- `js/game/`: player, cutscene director, UI, audio, level 1 logic, co-op avatars
- `js/net.js`, `js/firebase-config.js`: Firebase rooms and sync
