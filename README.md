# THE FRONT ROOMS

A first-person escape room built with three.js. Small horror. Play solo, or co-op over Firebase.

- **Level 1: The Front Room.** A house that is wrong. No monsters.
- **Level 2: The Parking Lot.** An abandoned lot in the rain, and the first entities: **the Watchers**. Don't stare.
- **Level 3: The Motel.** A lobby, a long corridor, a pool with a front door at the bottom of it, and **the Housekeeper**. Don't make a sound.

Any level can be picked in the menu; finishing one also leads into the next. (The earlier 3-level prototype is kept in `legacy/`.)

## Run it

```bash
python3 serve.py
```

Then open http://localhost:5318. There's no build step: three.js (r170) and Firebase load from CDNs.
Add `?level=3` to preselect a level and `?skipintro` to skip the opening cutscene. `?debug` logs Level 1's answers and
adds the console helpers in `js/debug.js` (`start`, `shot`, `view`, `goto`, `bench`, `__advance`, `__hold`); debug runs never post to the leaderboard.

**Slow laptop?** Press **CHROMEBOOK MODE** in the menu (or set GRAPHICS to XLOW). It is switched on automatically on ChromeOS.

Controls: mouse look (or ← → to turn) · WASD move · Shift run · C crouch · E or click to interact · F flashlight · R key fob (Level 2) · H hint (press again for more) ·
T chat (co-op) · Esc pause · Space/Enter skips a cutscene. In close-ups (clock, music box, keypad, breakers, pay station, suitcase, valves) the panel on the right lists the keys.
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

## Level 2: the parking lot

**The Watchers** are wraiths. They stand perfectly still and only turn to face you while you aren't looking.

- Keep one in the middle of your view for **two seconds** and it wakes up, chases you and kills you. A red ring around the
  crosshair fills while you stare. Walking right up to one wakes it too.
- They are faster than you, and they pass through cars. They **can't enter the light of a working lamp**: get under one and wait.
- If one catches you, you wake up under the pay station's lamp. Puzzle progress is kept.

**The fence is electric.** Trying to climb it kills you.

Seeded like Level 1: which car is yours, the breaker loads, the ticket and the rates change every run.

1. Pick up the **key fob** between the free-standing front door and the pay station.
2. Press **R**. One of the parked cars chirps and flashes: that one is yours. Unlock it for the **parking ticket** (time in). The battery is dead.
3. The trunk has a **tyre iron**. Use it on the padlocked breaker cabinet on the shop wall, far left as you face the shop.
4. Switch on breakers that add up to exactly what the main holds, then throw it. Too much and the lamps go out for a while. The lot gets its power back.
5. The attendant's booth by the gate unlocks: take the **jump starter** and connect it under your hood.
6. Work out what you owe at the pay station from the ticket, the rate board and the time (it is always 3:33 AM). It prints an **exit pass**.
7. Use the pass at the gate. The gate is loud, every lamp but one dies, and the Watchers are closer now. Get to the car and drive.

## Level 3: the motel

**The Housekeeper** is blind, and she hears everything. The NOISE meter under the crosshair shows how far your last sound carried.

- Crouching (**C**) is silent on carpet and almost silent on tile. Walking carries about 2.5 m on carpet and 5 m on tile; running carries three times as far.
- Doors, valves, jingling keys and the desk bell all make noise too.
- A faint sound makes her stop and listen. If she hears you again, or hears you well, she runs at it. She runs to where the sound *was*, so step aside quietly and stand still.
- She walks a loop with her cart and leaves it for a while whenever she stops to knock. Dial 0 on a phone and she goes to answer the front desk.
- If she catches you, you wake up in your room. Puzzle progress is kept.

Seeded: your room, the suitcase combination, the wake-up calls, the pool depths and the valve settings.

1. The **guest book** says which room is yours. Take that key from the rack behind the desk.
2. In your room is a suitcase with three dials and a tag: "in the order they wake". The **wake-up calls** board lists rooms and times. Earliest first,
   ignore the crossed-out one, and use the last digit of each room number. Inside is a **valve wheel**. Opening it wakes the Housekeeper.
3. Take the **staff keys** from her cart while she is away from it.
4. Unlock the pump room and fit the wheel to the middle valve. Set the three gauges to the depths painted on the pool's edge. Each valve moves its own gauge by two
   and its neighbours by one.
5. Pull the lever. The pool drains, she loses her cart, and she is in there with it.
6. Walk down the steps to the front door in the deep end and use your room key.

The other rooms have peepholes.

## Graphics

- Every texture is procedural: damask wallpaper, carpet, hardwood, brick, popcorn ceiling, upholstery and siding, each with a
  normal map, plus world-space grime so tiling never shows.
- ACES tone mapping, PCF soft shadows (moonlight, a lamp whose shade throws light pools, fireplace embers, ceiling fixtures,
  and a flashlight with a lens cookie), GTAO ambient occlusion, bloom, FXAA, and a VHS/film pass (grain, chromatic
  aberration, tracking noise, vignette, split-tone grade).
- One environment probe per room gives each room bounce light and reflections that match its own lighting.
- Ray-marched volumetric moonbeams through the window panes, dust motes that glint in beams, a mirror (real reflection), a CRT screen shader,
  animated embers, flickering lights, swaying curtains.
- The parking lot: wet asphalt with puddles, planar reflections and rain ripples, sodium lamps with light cones that catch the rain,
  neon, lightning over a moving cloud deck, fog, lofted car bodies, chain-link fences, and shrouded Watchers whose hems fray into smoke.
- The motel: patterned carpet and fan wallpaper, checkerboard tile that mirrors the lobby, neon, and a pool with caustics on every surface, depth-tinted water that
  really drains, and steam. Thirty-odd light fittings share six real shadow-casting lights, and only the rooms you can see into are drawn.
- Everywhere: multisampled edges, planar reflections on polished floors, a gloved hand holding the torch, raindrops on the lens outdoors, halation and a light
  sharpen in the film pass, and hooded raincoat characters with a walk cycle in co-op.
- Cutscenes: intro (outside → through the window → waking on the couch), TV push-in, the thirteen chimes, power-on,
  the phone call, and the ending; in Level 2 the arrival, the lamps coming back, the gate, the fence, being caught, and the drive out; in Level 3 the motel in the rain, the linen closet, the pool draining, being caught, and checking out. They use camera paths, depth of field, a letterbox, eyelid blinks, and subtitles.
- Batched static geometry keeps draw calls low. Graphics presets are XLOW / LOW / MEDIUM / HIGH / ULTRA (menu or pause).
- XLOW (Chromebook mode) draws at about half resolution straight to the screen: no post-processing, reflections or normal maps, simple lighting,
  quarter-size textures and far fewer triangles.
- All audio is synthesised with WebAudio, with HRTF positioning; the phone voice uses the browser's speech synthesis.

## Multiplayer (Firebase)

- Firebase project **The Front Rooms** (`tug0fwar`), free Spark plan.
- Realtime Database `tug0fwar-default-rtdb` (us-central1), with the rules in `database.rules.json`, plus Anonymous Authentication.
- Layout: `rooms/{CODE}/meta|state|players|chat`, plus `leaderboard`.
- Host a room, then share the 4-letter code (or `?room=CODE`). Items, doors, power, the clock and the lights are shared, and everyone sees
  the same Watcher chase and the same Housekeeper, who hears all of you. The host moves the room on to the next level.
  Other players show up as figures with name tags and their own flashlights. Up to 6 players.

## Deploy (optional)

```bash
npx firebase-tools login
npx firebase-tools deploy --only hosting,database
```

## Code map

- `js/gfx/`: renderer and post chain, custom shaders, procedural textures, geometry and batching helpers
- `js/world/`: materials, house shell, props, lighting, atmosphere
- `js/lot/`: everything in the parking lot: materials, layout, cars, the Watcher model, lighting, rain and reflections
- `js/motel/`: everything in the motel: textures, materials and water, layout, zones, the Housekeeper model, lighting, steam and weather
- `js/game/`: player, cutscene director, UI, audio, `levelbase.js` (shared level code), `level1.js` to `level3.js`, `watchers.js` and `keeper.js` (how the entities behave), co-op avatars
- `js/net.js`, `js/firebase-config.js`: Firebase rooms and sync
