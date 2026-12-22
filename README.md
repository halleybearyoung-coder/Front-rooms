# THE ABANDONED

A first-person escape room built with three.js. Small horror. Play solo, or co-op over Firebase. (It used to be called The Front Rooms.)

You lean on the wrong wall in your own hallway, fall through it, and wake up on somebody else's couch.

- **Level 1: The Front Room.** A house that is wrong. No monsters.
- **Level 2: The Parking Lot.** An abandoned lot in the rain, and the first entities: **the Watchers**. Don't stare.
- **Level 3: The Motel.** A lobby, a long corridor, a pool with a front door at the bottom of it, and **the Housekeeper**. Don't make a sound.
- **Level 4: The Mall.** After hours, at Christmas, with snow coming through the roof, and **the Mannequins**. Don't look away.
- **Level 5: The Aquarium.** Glass, dark water, and **the Diver**. He can only see light.
- **Level 6: The Pier.** A funfair at the end of the season, **the Prizes** and **the Barker**. This time there is a gun, and you keep it.
- **Level 7: Low Tide.** The same pier hours later, in a storm. A knife, ten hearts, four ropes and one lifeboat.

Any level can be picked in the menu; finishing one also leads into the next. The plan is ten levels; eight to ten aren't made yet. (The earlier 3-level prototype is kept in `legacy/`.)

## Run it

```bash
python3 serve.py
```

Then open http://localhost:5318. There's no build step: three.js (r170) and Firebase load from CDNs.
Add `?level=4` to preselect a level and `?skipintro` to skip the opening cutscene. `?debug` logs Level 1's answers and
adds the console helpers in `js/debug.js` (`start`, `shot`, `view`, `goto`, `bench`, `mem`, `__advance`, `__hold`); debug runs never post to the leaderboard.

**Slow laptop?** Press **CHROMEBOOK MODE** in the menu (or set GRAPHICS to XLOW). It is switched on automatically on ChromeOS.

Controls: mouse look (or ← → to turn) · WASD move · Shift run · C crouch · E or click to interact · F flashlight · R key fob (Level 2) · **with the gun:** left click shoot, right click aim, R reload, G put away or take out · **with the knife:** left click or V to slash · H hint (press again for more) ·
N notes · T chat (co-op) · Esc pause · Space/Enter skips a cutscene. In close-ups (clock, music box, keypad, breakers, pay station, suitcase, valves, claw machine, feeding console) the panel on the right lists the keys.
If the browser refuses to capture the mouse (embedded panes and iframes do), the game switches to
hold-and-drag to look; a quick click still interacts.

**Notes.** Clues you have seen write themselves down: the time on the TV, the phone's numbers, the door code as you find it. Press **N** to open
the list; close-ups show the clue they need.

**Saves.** Solo runs save as you go. The menu shows **CONTINUE** with the level and your time. Finishing a level clears the save.

**Index.** INDEX in the menu lists every entity as a model you can turn, with how it finds you, how to live and what a gun does to it, and plays a short
teaser for each level.

**The gun.** You find a revolver in Level 6. From then on it is yours on every level, also when you go back and replay the old ones, and it is meant to last until Level 10.
It only works on weak things. The Prizes die, the Barker stops for a moment, and everything on the earlier levels ignores it, or hears it, or sees the flash.

**The knife.** You find it in Level 7 and keep it, like the gun. It works on the pier levels, where there is something to cut. It makes no noise, and the gun does.

**Dev panel.** Press the backquote key (above Tab) in a level, or DEV in the pause menu, and enter the password. It can teleport, give items, lend you the gun, pause the
entities, stop you dying, fly through walls, change speed and brightness, skip a step, finish a level, jump to any level and show the answers.
The page only keeps a salted hash of the password, but everything runs in the browser, so treat it as a lock against casual players. Any run that
opened the panel is marked as a dev run and never posted to the leaderboard. In co-op, pausing the entities applies to everyone.

## Level 1: the house

The house is a living room, a foyer with stairs to a dark upper floor (and a closet underneath), and a dining room.
Each run is seeded, so the answers change every time (co-op players share one seed).

1. Flashlight on the coffee table.
2. One of three couch cushions hides the TV remote, which has no batteries.
3. One of three sideboard drawers in the dining room has batteries.
4. TV channel 3 plays a home video of the grandfather clock, with the time stamped underneath.
5. Set the grandfather clock to the time on the TV. It opens by itself when the hands are right, strikes thirteen, and gives you a **fuse**.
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
6. Read the rate board, then use the pay station. It counts the hours and lists the charges; add them up and it prints an **exit pass**.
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
4. Unlock the pump room and fit the wheel to the middle valve. Set the three gauges to the depths painted on the pool's edge: one valve to a gauge, one
   turn to a foot.
5. Pull the lever. The pool drains, she loses her cart, and she is in there with it.
6. Walk down the steps to the front door in the deep end and use your room key.

The other rooms have peepholes.

## Level 4: the mall

**The Mannequins** only move while nobody is looking at them.

- Keep one in view and it is furniture. Look away and, after a moment, it starts walking. If one touches you from behind, you're sold.
- Listen for plastic on stone. A line under the crosshair also warns you when one is walking behind you, and when it is right behind you.
- They can't open doors, so the **security office** is safe. Once it is open, that is also where you wake up after being caught.
- You can push past one as long as you keep your eyes on it. When the lights cut out, they all get a free second.
- More of them wake up as you go. In co-op one pair of eyes is enough to hold a mannequin still for everybody.

Seeded: where the token is, where the keys lie in the claw machine, and the shop code.

1. The **directory** near the entrance shows where everything is. You want *The Front Room*, the furniture shop at the far end.
2. Take the **arcade token** from the rim of the fountain. The first two mannequins wake up.
3. Play the claw machine in Pixel Palace for the **guard's keys**. Steer until the light turns green, then drop. It never runs out of goes.
4. Unlock the security office and throw the **main switch**. The mall comes back to life.
5. Watch the cameras. Cameras 1 to 3 each show a number painted on a roof. Camera 4 is in the dark: turn on the lights at the back of Hollis & Finch, then look again.
6. Type the four numbers, in camera order, on the keypad beside the shutter.
7. Take the **front door key** from the man in the armchair, and go through the front door.

## Level 5: the aquarium

**The Diver** is blind to everything except light.

- Turn your torch **off** (F) when he is near. With it on he can see you right across a hall. In the dark he only notices you moving close by; crouch and he has to be almost on top of you.
- The lit tanks are bright enough to walk by.
- Viewing lights on the walls can be wound up. He goes to look at them, so light one in the room you *don't* want to be in.
- If he catches you, puzzle progress is kept.

Seeded: the feeding order.

1. The staff door is locked. The **staff key** is in the touch pool in the Great Hall. Taking it wakes him up.
2. Go in through a staff door, find the pump room and turn the big flywheel until the pumps catch.
3. Read the **feeding board** in the keeper's office. It is written down for you.
4. Press the animals in that order on the console in front of the big window.
5. The dive room is open now. The **winch handle** is on the cleaner's trolley in the glass tunnel.
6. Fit it, wind the bell down, and get in before he reaches you.

## Level 6: the pier

- **The Prizes** are straw dolls that climb down off their hooks. Two bullets, or one in the head. You can shoot them while they still hang there.
- **The Barker** hears shots. A bullet only stops him for a moment. He is on stilts, so he can't get into the big top or the generator hut.
- You have three hearts, and they come back if you stay out of trouble. Puzzle progress is kept if you die.
- There are cartridges in both stalls, and they never run out.

1. Take the **revolver** from the shooting gallery, the only light still on.
2. Shoot the padlock off the generator hut.
3. Three pulls on the cord. The season starts again.
4. In the big top, shoot the red balloon with the **ride key** under it.
5. Use the key in the control booth. The red car has to come all the way round the big wheel.
6. Hold out, then get in.

## Level 7: low tide

- You have **ten hearts**. They don't grow back, but each toffee apple gives you three, and there are five.
- **The Prizes** have got down off their hooks, and climb up over the rail.
- **The Barker** hangs on three strings. One hit from him costs three hearts and throws you.

1. Pull the **knife** out of the case in the shooting gallery, the only light still on.
2. Four ropes hold up a lifeboat. Each is tied to an iron post with a **red lantern**. Slash each one three times, or press E.
3. Cutting the first rope brings the Barker back. A bullet, or three slashes at his stilts, brings him down. Cut one string while he is bent over. Do it three times. He still can't get into the big top or the generator hut.
4. Get in the boat, at the left-hand rail near the big wheel.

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
- The mall: polished terrazzo with planar reflections, a glass roof with one bay missing and snow falling through it, a six-metre tree made of two thousand
  instanced sprays, neon that wakes up one shop at a time, a working fountain, ten arcade screens, and four security cameras that really film the building.
  The mannequins are sculpted as blended volumes and meshed at load time, then posed with a skeleton.
- The aquarium: water with caustics, light shafts and distance haze, shoals that school in the shader, glowing jellyfish, sculpted coral and kelp,
  a copper diving dress with a working lamp, and something larger behind the glass.
- The pier: a wet deck with planar reflections, a moonlit sea, well over a thousand fairground bulbs that come on in a wave, a turning carousel with sculpted horses, a big wheel that carries you,
  sackcloth dolls that move on twos like stop motion, and a revolver with a turning cylinder, muzzle flash, smoke, bullet holes and ejected brass.
- The storm: rain that lights up in the torch beam, lightning, lanterns, and ropes you can follow over the roofs to the boat.
- Occlusion culling: anything outside the view, or completely behind walls, isn't drawn (`js/gfx/cull.js`). Its shadow still is. Far-away coral, horses and dolls use simpler models.
- Light scatters in the air: lamps and torches make volumetric halos on MEDIUM and up.
- Everywhere: contact-hardening soft shadows, fine surface wear close up, a colour grade per level, light motion blur, multisampled edges, planar reflections on polished floors, a gloved hand holding the torch, raindrops on the lens outdoors, halation and a light
  sharpen in the film pass, and hooded raincoat characters with a walk cycle in co-op.
- Cutscenes: falling through the wall and waking on the couch, TV push-in, the thirteen chimes, power-on,
  the phone call, and the ending; in Level 2 the arrival, the lamps coming back, the gate, the fence, being caught, and the drive out; in Level 3 the motel in the rain, the linen closet, the pool draining, being caught, and checking out; in Level 4 the way in through the roof, the first one moving, the lights coming back, the shutter, being sold, and closing time; in Level 5 the way in, the case opening, the eye, being caught, and the dive; in Level 6 the pier at night, the dolls waking, the lights coming on, the wheel, both deaths, and the ride out. They use camera paths, depth of field, a letterbox, eyelid blinks, and subtitles.
- Batched static geometry keeps draw calls low. Graphics presets are XLOW / LOW / MEDIUM / HIGH / ULTRA (menu or pause).
- XLOW (Chromebook mode) draws at about half resolution straight to the screen: no post-processing, reflections or normal maps, simple lighting,
  quarter-size textures and far fewer triangles.
- The first run picks a preset from the graphics chip. If frames get slow, the game draws fewer pixels, and then drops a preset if nobody has chosen one.
- All audio is synthesised, with no recordings. Sounds are rendered in a background worker and placed in 3D; each place has its own echo, walls muffle what is behind them, and the music tightens when something is after you.
- The voices are the game's own: a small speech synthesiser (`js/game/voice.js`) with a different voice for the caller, the Housekeeper, the Barker, the Prizes, Zora and the rest.

## Staying up

`js/safety.js` and the main loop:

- Leaving a level gives its textures, geometry and shadow maps back to the GPU, so memory doesn't pile up from level to level.
- If the graphics driver resets, the run is saved and the game offers to carry on from the same place one preset lower.
- An error in one frame is reported once and the game keeps running; if it keeps happening, whatever was stuck is let go. Cutscenes that stall are ended.
- A level that fails to load, a browser without WebGL, or an engine that can't be downloaded says so instead of loading forever.

## Multiplayer (Firebase)

- Firebase project `tug0fwar` (still listed as The Front Rooms in the Firebase console), free Spark plan.
- Realtime Database `tug0fwar-default-rtdb` (us-central1), with the rules in `database.rules.json`, plus Anonymous Authentication.
- Layout: `rooms/{CODE}/meta|state|players|chat`, plus `leaderboard`.
- Host a room, then share the 4-letter code (or `?room=CODE`). Items, doors, power, the clock and the lights are shared, and everyone sees
  the same Watcher chase, the same Housekeeper, who hears all of you, the same Mannequins, which any of you can hold still, the same Diver, and the same Prizes, which any of you can shoot. Everybody gets a gun. The host moves the room on to the next level.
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
- `js/mall/`: everything in the mall: textures, materials, layout, the Mannequin model, lighting circuits, snow, fountain, screens and cameras
- `js/aqua/`: everything in the aquarium: water and sea life, materials, layout, the Diver model, lighting
- `js/pier/`: everything on the pier: materials, layout, the doll and Barker models, lighting, sea, bulbs and weather
- `js/intro/noclip.js`: the opening, where you fall through the wall
- `js/codex.js`, `js/teasers.js`: the index and the level teasers
- `js/gfx/air.js`, `js/gfx/hand.js`: light scattering in the air, and the gloved hands
- `js/dev.js`: the dev panel
- `js/safety.js`: saves, freeing memory, recovering from a lost GPU, easing off the resolution
- `js/game/`: player, cutscene director, UI, audio, `levelbase.js` (shared level code), `level1.js` to `level7.js`, `watchers.js`, `keeper.js`, `dummies.js`, `diver.js` and `prizes.js` (how the entities behave), `gun.js`, `knife.js`, `voice.js` (speech), `synth.js`, `synthworker.js` and `sound.js` (sounds, echoes, music), co-op avatars
- `js/net.js`, `js/firebase-config.js`: Firebase rooms and sync
