# THE ABANDONED

A first-person escape room built with three.js. Small horror. Play solo, or co-op over Firebase. (It used to be called The Front Rooms.)

A game by **Halley Young**, made as Asteroid Works.

You got out of bed to check a noise. It was in the wall. You fall through it, past every place you are about to visit, and wake up on somebody else's couch.

- **Level 1: The Front Room.** A house that is wrong. No monsters.
- **Level 2: The Parking Lot.** An abandoned lot in the rain, and the first entities: **the Watchers**. Don't stare.
- **Level 3: The Motel.** A lobby, a long corridor, a pool with a front door at the bottom of it, and **the Housekeeper**. Don't make a sound.
- **Level 4: The Mall.** After hours, at Christmas, with snow coming through the roof, and **the Mannequins**. Don't look away.
- **Level 5: The Aquarium.** Glass, dark water, and **the Diver**. He can only see light.
- **Level 6: The Pier.** A funfair at the end of the season, **the Prizes** and **the Barker**. This time there is a gun, and you keep it.
- **Level 7: The Cannery.** A fishing pier in the fog and the works at the end of it, **the Oilskins** and **Mr Marrow**. A knife, and ten hearts.
- **Level 8: The Night Train.** A sleeping car, a dining car, snow outside, **the Passengers** and **the Inspector**. When it whistles twice, sit down.
- **Level 9: The Theatre.** You are on the bill tonight, with **the Dancers** and **the Leading Man**. The music decides which of them is after you.
- **Level 1, again.** After Level 9 you wake up on the first couch. It is the same house, and there is one lamp too many in it: **the Host**.
- **Level 10: Terror, a rEv1sIT.** The last one, in four parts. The first room again, much bigger, an upstairs that was never there, and a street where all the houses are the same, with **Terror** in all of it.

The levels open in order (`js/progress.js`): only Level 1 is open at first, and finishing a level opens the next one. In a friend's room you can play whatever the host has reached. Level 1, again, only shows up in the menu once you have got there. (The earlier 3-level prototype is kept in `legacy/`.)

## Run it

```bash
python3 serve.py
```

Then open http://localhost:5318. There's no build step: three.js (r170) and Firebase load from CDNs.
Add `?debug&level=4` to start on any level (without `?debug` it has to be one you have opened) and `?skipintro` to skip the opening cutscene. `?debug` logs Level 1's answers and
adds the console helpers in `js/debug.js` (`start`, `shot`, `view`, `goto`, `act`, `bench`, `mem`, `__advance`, `__hold`) and the shape checker in `js/fit.js` (`fit`, `report`, `flicker`); debug runs never post to the leaderboard.

**Slow laptop?** Press **CHROMEBOOK MODE** in the menu (or set GRAPHICS to XLOW). It is switched on automatically on ChromeOS.

Controls: mouse look (or ← → to turn) · WASD move · Shift run · C crouch · E or click to interact · F flashlight · R key fob (Level 2) · **with the gun:** left click shoot, right click aim, R reload, G put away or take out · **with the knife:** left click or V to slash · H hint (press again for more) ·
N notes · T chat (co-op) · Esc pause · Space/Enter skips a cutscene. In close-ups (clock, music box, keypad, breakers, pay station, suitcase, valves, claw machine, feeding console) the panel on the right lists the keys.
If the browser refuses to capture the mouse (embedded panes and iframes do), the game switches to
hold-and-drag to look; a quick click still interacts.

**Notes.** Clues you have seen write themselves down: the time on the TV, the phone's numbers, the door code as you find it. Press **N** to open
the list; close-ups show the clue they need.

**Saves.** Solo runs save as you go. The menu shows **CONTINUE** with the level and your time. Finishing a level clears the save.

**Index.** INDEX in the menu lists every entity as a model you can turn, with how it finds you, how to live and what a gun does to it, and plays a short
teaser for each level: a trailer of about half a minute with its own cuts, a title, and one more thing after the title. Space skips it. Entities stay hidden there, and in the menu, until you have met them. The last one in the list is not a level: it is a teaser for the next game, The Valley Of Fear.

**The gun.** You find a revolver in Level 6. From then on it is yours on every level, also when you go back and replay the old ones, and it lasts until Level 10, where something takes it off you.
It only works on weak things. The Prizes die, the Barker stops for a moment, and everything on the earlier levels ignores it, or hears it, or sees the flash.

**The knife.** You find it in Level 7 and keep it, like the gun. It works from Level 6 on, where there is something to cut. It makes no noise, and the gun does.

**Dev panel.** Press the backquote key (above Tab) in a level, or DEV in the pause menu, and enter the password. It can teleport, give items, lend you the gun, pause the
entities, stop you dying, fly through walls, change speed and brightness, skip a step, finish a level, jump to any level, show the answers and unlock the whole index.
The page only keeps a salted hash of the password, but everything runs in the browser, so treat it as a lock against casual players. Any run that
opened the panel is marked as a dev run and never posted to the leaderboard. In co-op, pausing the entities applies to everyone.

**Moving.** Running widens the view, swings the torch and brings the gun across your chest, and after a few seconds you can hear yourself breathe.
Shooting or aiming brings the gun straight back up.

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
5. The big wheel also costs **ten tickets**, and you win them in the **House of Fun**: the big painted face, once the power is on.

**The House of Fun.** Thirty-two rooms of painted plywood behind the face. The Prizes live in here. The Barker doesn't come in. You don't have to play every game, only enough for ten tickets, and the list in the round hall crosses off what you have won.

| Game | Tickets | How |
| --- | --- | --- |
| Ducks | 3 | Pull the lever, shoot all five. One more ticket every time after that |
| The hammer | 3 | Press E when the light is near the top. It gets easier each time you miss |
| Hungry heads | 2 | One ball in each mouth, while it is facing you |
| The ball pit | 2 | Walk in and take the tickets off the pole. Something else is in there |
| Hall of mirrors | 2 | Find the bell in the middle |
| Boat for two | 2 | Get in, and see the photograph |
| Take a bow | 2 | Stand on the little stage |
| Wrong way up | 1 | The ticket is stuck to the floor, which is the ceiling |
| Aunt laughs | 1 | Press E on her glass case |

6. Go back out through the mouth and use the key in the control booth. The red car has to come all the way round the big wheel.
7. Hold out, then get in.

Things that help in there: the **steam organ** makes every Prize stop and dance for about forty seconds. Spare tickets buy cartridges, a **toffee apple** (all your hearts back) or a **paper mask** (for a minute the Prizes think you are one of them). There are free cartridges by the ducks and in the straw store.

## Level 7: the cannery

- You have **ten hearts**, here and on every level after it. They don't grow back, but a tin of peaches gives three.
- **The Oilskins** are coats on pegs. Some of them get down when you walk past. Two cuts, or one bullet in the hood.
- **Mr Marrow** can't be killed with anything you carry. He is too big for the doors of the canteen and the cold store.

1. Pull the **knife** out of the tuna on the lit stall.
2. Cut the net off the cannery doors.
3. Clear the three jams on the belt. Each is under a red light.
4. Pull the lever by the canteen door. Nothing happens: there is **no steam**. The boiler is in the **lower works**. Take the hoist at the back of the cold store.

**The lower works.** Twenty-nine rooms of brick tunnel under the quay. Mr Marrow is too big for the doors, but the Oilskins live there. The boiler wants fire, water and coal, and the board in front of it shows which it has.

5. **Fire:** the shovel is in the **net loft** (door BUNKS · NET LOFT), behind three nets you can cut. Fill it with hot coals in the **smokehouse**, at the end of the west tunnel. The bolted door there is a short cut back.
6. Only one tunnel is dry at a time. Turn the big red **sluice wheel** to drain the east one.
7. **Water:** pull the lever in the **pump room**.
8. **Coal:** pull the chute lever in the **coal store** next door, then **ride the tub**. It runs on rails all the way to the boiler.
9. Turn the red valve, go up in the hoist and pull the lever again. The line starts, and brings you one more fish.
10. Cut it open for the **winch handle**. Mr Marrow would like it back.
11. Three loads hang from the roof. Get him on to the striped square under one and cut the rope with the same red number. Do it three times.
12. Wind up the sea door at the back and walk out. The tide has gone out, all of it.

Things that help down there: the **horn** by the clock ends the shift, and every Oilskin lies down for about a minute. The **canning machine** makes three tins of peaches. The big **switch** in the lamp room turns every lamp right up. The **damper** chain clears the smoke. There are cartridges in the ash room.

## Level 8: the night train

- Now and then the train whistles twice and goes into a **tunnel**. The lamps go out and **the Passengers** get up. Sit down, in any seat, and they leave you alone.
- **The Inspector** can be stopped for a second or two, never for good. He always goes to a call bell that rings.

1. Your **ticket** is on the washstand in your berth. It says which table is yours.
2. Take the **carriage key** from the belt of the attendant at the end of the corridor, and unlock the dining car.
3. Lift the cover at table 7. The **brake handle** is under it.
4. Shoot the padlock off the baggage car. The Inspector is behind it.
5. The red lever by the dining car door is locked until three **signals** are clear. They are in **third class**: open the big sliding door in the left side of the baggage car.

**Third class.** Thirty-two rooms of train, joined side by side, with corners. The same rules: sit down in the tunnels, and he goes wherever a bell rings.

6. **Guard's van:** at the far end. Pull the lever.
7. **Mail car:** locked. The key is with the man in **compartment 7**, under his hand.
8. **Ambulance car:** the lever has no handle. It is riding on the toy train in the **children's car**. Fit it, then pull.
9. Go back out by the wooden door you came in by.
10. Ring a call bell in the sleeping car (berth 5 is good), wait next door until he has gone in, run forward and pull the red lever. The sleeping car stays behind, and so does he.
11. Go through the baggage car and past the coal, fit the handle and stop the train.
12. Get off at the last stop.

Things that help in third class: the **emergency cord** knocks over everybody who is standing, even him, for a few seconds. The **ticket window** by the way in gives you a new ticket, with three more punches. Light the **candles** in the chapel car and nobody bothers you there in the dark. The **ladders** marked ROOF are a short cut between the luggage car and the kitchen end. There are peaches in the kitchen and cartridges in lost property.

## Level 9: the theatre

- **While the music plays**, the Dancers come for you and the Leading Man waltzes by himself.
- **When it stops**, they stop, and one knock breaks them. He turns his other face round and looks for you. Crouch behind the seats.
- A lit limelight can be swung on to him. He has to bow.

1. Take a **programme** from the box office. The doors to the stalls won't open without one.
2. Act I: up the steps on the left, through the little door, and pull the **CURTAIN** rope.
3. Act II: the limes have been taken **backstage**. There is a red door in the lime store, on the right of the stage. Behind it are the stairs down.

**Backstage.** About thirty rooms round a ring of corridors, under the stage. The same rule works down there.

4. Right at the bottom of the stairs, to the end, then left: the **stage door keeper** has the key to the lime cellar (red tag). The cellar is off the same corridor, past the laundry.
5. Turn on the **gas** for each limelight: three red wheels, in the boiler room, the paint room and the band room.
6. Go back up. The **trap** under the stage is the quick way, and after that it works both ways.
7. Light the three limelights: left, right, and behind the last row. With all three on him he can't leave the middle of the stage.
8. Act III: the **iron key** is in room 1, at the far end of backstage. The key to room 1 is under one of the wigs.
9. Drop the iron.
10. Leave by the stage door.

Things that help backstage: shut doors slow them down. The drum of the music box is under the stage: **wind it** and the music starts again, or pull the **brake** and it stops. Wear a **costume** from the wardrobe and the dancers think you are one of them for 45 seconds (he doesn't). The **call board** in the prompt office rings a bell in any room, and they go to see.

## Level 1, again

- **The Host** sees whatever there is light on, and he carries the light. Stay out of it.

1. Turn off everything that is lit: the TV, the fire, and the living room, hall and dining room lights.
2. When his is the only light left, come up behind him and pull the cord on his back.
3. Follow the arrows out.

## Level 10: terror

- **Terror** has no face, so it listens. Walking carries a little way and running carries a long way. It walks bent double with its arms hanging, and when it has found you it drops on to all fours and the front of its head comes open.
- It doesn't need doors. It pulls itself out of the walls.
- Hide in a wardrobe (or under the big table), but not while it can see you. When it puts its face to the slats, hold **SPACE** and don't breathe. You have about eight seconds in you, so don't start too early. The more often you use the same place, the longer it stays, and by the fifth time it knows.
- When it has gone the clocks start ticking again. If you can't hear a clock, it hasn't gone. Later on it learns to do the ticking itself, and doesn't get it quite right.
- Sometimes it goes over you, along the ceiling. Let it. Run, or put your torch on it, and it lets go.
- In the giant's room there is an enormous one, standing in the corner with its back to you. It turns round when you take the fuse.
- The gun is no use after the first meeting. The knife saves you once.
- **There are three of you.** Each time it gets you, you wake up on the couch and it keeps one of you, sat there in your coat. Any fuse you were carrying goes back to its room. The ones in the box are safe. The third time, it keeps you all.

1. The way out is the **lift** at the far end of the hall. It has no power: the box beside it needs three fuses.
2. There is a **fuse** in each of the wrong rooms: the one that is far too big, the one that is far too low, and the one that is upside down.
3. Put each one in the box as you find it. When all three are in, call the lift.
4. The lift comes quickly this time. Get in. It doesn't go down.

**Upstairs.** The first house never had one: about thirty rooms round a ring of corridors. The door down only opens when you have been good.

5. **Wash your hands.** The bathroom is straight ahead of the lift, and locked. The key is on a plate in the dining room. Turn off both taps, pull the plug, and when it is empty put your arm in.
6. **Say goodnight.** Ten beds, and one of them is empty. It wants the bear, which is in the far corner of the store room. Put the bear in, get in after it, and hold **SPACE** when he leans over you.
7. **Lights out.** Five lamps with cords: library, sewing room, sun room, guest room, music room.
8. Go down by the big door in the far hall.

Things that help: every door opens and shuts, and he has to stop and open the shut ones. The board on the landing rings a bell in any room you choose, and he goes to see who rang. So does the piano. The tin monkey in the nursery goes down with **Q** and claps by itself. The gramophone covers the noise of your feet. The laundry chutes go from one side of the house to another.

**The street.** Two rows of the same house. Yours is number 14, the one with the light on, and it won't open while anybody is still up. He walks up and down outside, taller than the roofs. He can't see you under a porch, or if you crouch behind a parked car.

9. **Number 5.** Walk in and turn the television off.
10. **Number 8** is boarded up. Take a brick passage to the lane at the back, go in by the yard and the kitchen, and pull the main switch.
11. **Number 11.** He is in there, watching it. Stay crouched, go round by the wall, and pull the plug out.
12. Go home.

**Home.** The first hall again.

13. Call the lift and stay alive for 36 seconds. Half way, the lift stops: go back and press the button again.
14. When it comes, run. The doors shut again after about fifteen seconds, and then you have to call it again.

If it gets you a third time, you only start the part you are in again.

## Making it worse

- **The dark** (`js/game/gloom.js`). Every level is turned well down, and the torch does most of the work. Lamps sag and the torch sometimes goes out. BRIGHTNESS in the settings turns the picture up or down.
- **Something has moved** (`js/game/moved.js`). When the torch comes back on, something in front of you may not be where it was.
- **One more door** (`js/game/extra.js`). Go back the way you came and there can be a door that wasn't there before. It only changes while you aren't looking.
- **They learn** (`js/game/habit.js`). Hide in the same place twice and it is the first place they look.
- **Your heart lies**. Now and then it starts to beat when nothing is there.
- **Different deaths** (`js/game/jump.js`, `js/game/last.js`). Every monster has its own jumpscare. When it lunges, a hard light comes on under its face, the lens punches in and the picture shakes too fast to follow.
- **It breaks your back** (`js/game/spine.js`). It bends you the wrong way until you hear it go: backwards, round, sideways, folded or hung up, depending on what has you. Then you drop, and you are on the floor with your own arm in front of you while it stands there. It comes down for you once more and the picture cuts to black before it gets there.
- **Microphone** (`js/game/mic.js`). Off unless you turn it on in the settings. In levels where they listen, they can then hear you talk. The game only measures how loud you are; nothing is recorded or sent.

## One more thing on every level

`js/game/dread.js` gives each level up to 9 one scare that isn't a monster and can't kill you. They all work differently, only you see yours in co-op, and they wait until nothing worse is going on.

| Level | What happens |
| --- | --- |
| 1 House | A dining chair follows you from room to room, but only moves when you aren't looking. The family portrait by the fire loses people. |
| 2 Parking lot | Fog comes in, the rain goes silent, and the lightning shows you a crowd. |
| 3 Motel | A light under a door, with two feet standing in it. |
| 4 Mall | Somebody on a chair under one lamp. They have their back to you, whichever side you stand. |
| 5 Aquarium | Hands slap the outside of the tunnel glass and keep up with you. |
| 6 Pier | A balloon with a face follows you against the wind. It can be shot, once you have the gun. |
| 7 Cannery | A shadow walks along the wall when you walk. Nobody is casting it. |
| 8 Train | Another train draws level, full of passengers. One of them copies your torch. |
| 9 Theatre | When the music stops, a searchlight looks for you. If it finds you, the Leading Man knows where you are. |

## The app

`app/` turns the game into a download for Mac and Windows. It is the same game in its own window: everything it needs is inside, so it plays with no internet, and only co-op and the fastest times go online. People on the app and in a browser can play together.

```bash
cd app && npm install && node build.mjs
```

That puts three files in `download/`: a `.dmg` for Macs with an Apple chip, a `.dmg` for Intel Macs, and a `.zip` for Windows. `node build.mjs windows-x64` makes only one (`mac-arm64`, `mac-x64`). It has to be run on a Mac, and it downloads Electron the first time. The app isn't signed by Apple or Microsoft, which costs money every year, so the first time it is opened the computer asks whether you are sure; `READ ME FIRST.txt` in each download says which buttons to press.

- `app/main.js` is the window: it serves the game from inside the app, remembers full screen, and leaves out the browser shortcuts that get in the way (Ctrl is crouch and W is forwards, and together they close a browser tab).
- `app/build.mjs` copies the game and swaps the online copies of three.js, Firebase and the fonts for the ones in the app. Nothing in the game itself changes for it, apart from two extra buttons.

The website has its own page for them, `download.html` (the DOWNLOAD THE GAME button in the menu). The files are too big to keep in the repo, so GitHub makes them: every push to `main` that changes the game runs `.github/workflows/app.yml`, which builds all three and publishes them as a new release, and the page always links to the newest one. It takes a few minutes. For a bigger step in the version number, change `version` in `app/package.json`; GitHub fills in the last part.

## Terror is in the others too

Terror belongs to Level 10, but it has been in the other nine all along (`js/game/there.js`). Every couple of minutes it stands somewhere you have no reason to look, for a few seconds. It can't hurt you and it never comes closer. It is meant to be very hard to spot: it keeps to the dark, stands still and never catches much light. The place goes a little quieter when it is in view, and about a second after you look right at it, it leaves. Only then does a clock tick three times. It never turns up where you are already looking, unless it is walking past, and only you see yours.

| Level | Where |
| --- | --- |
| 1 House | Outside the front window, half behind the edge of it. At the top of the stairs, on all fours. |
| 2 Parking lot | On the roof of the store. Behind the fence. |
| 3 Motel | Half out of the corridor wall, further along. In the car park, looking in at the lobby. |
| 4 Mall | Leaning over the rail upstairs. Back in the dark at the top of the escalator. |
| 5 Aquarium | On the bottom of the big tank. Beside the glass tunnel, in the weed. |
| 6 Pier | On the carousel, on the far side of the horses. In a car of the big wheel. In the House of Fun, half out of a painted doorway. |
| 7 Cannery | Lying behind the edge of the roof. On the ceiling of the hall. In the lower works, on the roof of a tunnel. |
| 8 Train | Out among the trees, keeping up with the train. It is only walking. In third class, in the doorway of a compartment. |
| 9 Theatre | In one of the boxes. Up in the balcony, with the painted audience. Backstage, on the floor at the end of a passage. |

In "Level 1, again" the windows are bricked up, so it is only ever on the stairs. The index keeps count of the levels you have caught it on. To see one now: `?debug`, then `dbg.game.there.show('window')` in the console (the names are in the file).

## Graphics

- Every texture in the game is procedural: damask wallpaper, carpet, hardwood, brick, popcorn ceiling, upholstery and siding, each with a
  normal map, plus world-space grime so tiling never shows.
- Walls age (`addGrime` in `js/gfx/shaders.js`): damp climbing from the floor with a tide line, smoke under the ceiling, two colours drifting into each other, runs, mould, cracks,
  and paint that has peeled back to laths, bricks or blocks. Each level has its own colours for it (`ageFor`). Chromebook mode keeps the gradients and drops the fine detail.
- The opening falls past the real levels: `assets/fall/` holds a picture of each place and how far away every part of it was, which `js/intro/noclip.js` turns back into something solid.
  They are taken in the game (72 degree view, 288x180 depth). If a level's look changes a lot, they need taking again.
- You: an ordinary person in a winter coat, striped pyjama bottoms and boots. The coat, hands and sleeves get worse level by level (`js/gfx/you.js`), from clean to torn, bloody and, on Level 10, black-handed. Your face is never shown.
- ACES tone mapping, PCF soft shadows (moonlight, a lamp whose shade throws light pools, fireplace embers, ceiling fixtures,
  and a flashlight with a lens cookie), GTAO ambient occlusion, bloom, FXAA, and a VHS/film pass (grain, chromatic
  aberration, tracking noise, vignette, split-tone grade).
- Light bounces (`js/gfx/bounce.js`): where a strong light lands, a soft one the colour of that surface comes back off it, so a red carpet warms the wall beside it. Bright lamps also pull a thin streak across the lens. Both are on from Medium up.
- One environment probe per room gives each room bounce light and reflections that match its own lighting.
- Ray-marched volumetric moonbeams through the window panes, dust motes that glint in beams, a mirror (real reflection), a CRT screen shader,
  animated embers, flickering lights, swaying curtains.
- The parking lot: wet asphalt with puddles, planar reflections and rain ripples, sodium lamps with light cones that catch the rain,
  neon, lightning over a moving cloud deck, fog, lofted car bodies, chain-link fences, and Watchers: tall wet shrouds with a sewn-up face that opens round one eye.
- The motel: patterned carpet and fan wallpaper, checkerboard tile that mirrors the lobby, neon, and a pool with caustics on every surface, depth-tinted water that
  really drains, and steam. The Housekeeper has one enormous ear where most of a face should be, and a neck that comes a long way to use it. Thirty-odd light fittings share six real shadow-casting lights, and only the rooms you can see into are drawn.
- The mall: polished terrazzo with planar reflections, a glass roof with one bay missing and snow falling through it, a six-metre tree made of two thousand
  instanced sprays, neon that wakes up one shop at a time, a working fountain, ten arcade screens, and four security cameras that really film the building.
  The mannequins are sculpted as blended volumes and meshed at load time, then posed with a skeleton.
- The aquarium: water with caustics, light shafts and distance haze, shoals that school in the shader, glowing jellyfish, sculpted coral and kelp,
  a copper diving dress with somebody drowned still in it, whose face comes out of the helmet, and something behind the glass that is mostly one eye.
- The pier: a wet deck with planar reflections, a moonlit sea, well over a thousand fairground bulbs that come on in a wave, a turning carousel with sculpted horses, a big wheel that carries you,
  sackcloth dolls that move on twos like stop motion, and a revolver with a turning cylinder, muzzle flash, smoke, bullet holes and ejected brass.
- The cannery: fog, corrugated iron, a belt that really carries fish, loads that fall and swing, coats that get up off their pegs, and a sea bed with the tide out.
- The night train: stained glass, buttoned leather and lamplight inside, moving snow, pines and northern lights outside, tunnels with working lamps, and four carriages coupled together that sway over the joints in the rail.
- The theatre: red velvet that hangs and opens as cloth, gold plaster, a chandelier, a painted audience, scenery that changes by itself on its ropes, limelights with real beams, and china dancers that break into pieces.
- Level 10: the same room four times over (as it was, too low, upside down and three and a half times too big), wallpaper that stretches over a face and tears, and a creature with one continuous skin over a skeleton, whose hands and feet are planted on the floor and walls as it moves.
- Occlusion culling: anything outside the view, or completely behind walls, isn't drawn (`js/gfx/cull.js`). Its shadow still is. **Any wall you can see through (glass, a hatch, a half-open shutter) must be marked `clear` or `glass`**, or what is behind it disappears. Far-away coral, horses and dolls use simpler models.
- Every level is checked for pieces that float, gaps, and faces that flicker because they lie in the same place (`js/fit.js`).
- Sparks are drawn as streaks that cool from white to red.
- Light scatters in the air: lamps and torches make volumetric halos on MEDIUM and up.
- Everywhere: contact-hardening soft shadows, fine surface wear close up, a colour grade per level, light motion blur, multisampled edges, planar reflections on polished floors, your own hand holding the torch, raindrops on the lens outdoors, halation and a light
  sharpen in the film pass, and in co-op everybody wears the same coat, with their own colour of tape round one arm.
- Cutscenes: falling through the wall and waking on the couch, TV push-in, the thirteen chimes, power-on,
  the phone call, and the ending; in Level 2 the arrival, the lamps coming back, the gate, the fence, being caught, and the drive out; in Level 3 the motel in the rain, the linen closet, the pool draining, being caught, and checking out; in Level 4 the way in through the roof, the first one moving, the lights coming back, the shutter, being sold, and closing time; in Level 5 the way in, the case opening, the eye, being caught, and the dive; in Level 6 the pier at night, the dolls waking, the lights coming on, the wheel, both deaths, and the ride out; in Level 7 the quay, the line starting, Mr Marrow, his end, and the tide; in Level 8 waking in the berth, meeting the Inspector, leaving him behind, being punched, and the last stop; in Level 9 the way in, the curtain going up, the spotlight, the iron, both encores, and the last door. They use camera paths, depth of field, a letterbox, eyelid blinks, and subtitles.
- Batched static geometry keeps draw calls low. Graphics presets are XLOW / LOW / MEDIUM / HIGH / ULTRA (menu or pause).
- XLOW (Chromebook mode) draws at about half resolution straight to the screen: no post-processing, reflections or normal maps, simple lighting,
  quarter-size textures and far fewer triangles.
- The first run picks a preset from the graphics chip. If frames get slow, the game draws fewer pixels, and then drops a preset if nobody has chosen one.
- All audio is synthesised, with no recordings. Sounds are rendered in a background worker and placed in 3D; each place has its own echo, walls muffle what is behind them, and the background drops back when somebody speaks or when something is close. The music is slow, dark chords that change with each level, with a second layer when something is after you.
- **Weight** (`js/game/foley.js`). Footsteps, doors, knocks and metal are built from noise and falling weight, not from musical notes. Each floor has its own step, something heavy shakes the picture when it walks near you, and sometimes there is one more footstep after you stop.
- **Screams and creepy noises** (`js/game/cries.js`). Every monster has its own scream, growl and cry of pain. When nothing is happening the room goes quiet for a second and something makes a noise just out of sight: teeth, scuttling, whispering, a hum, somebody breathing in.
- **Your heart** (`js/game/heart.js`). It is silent when nothing is near, starts as an entity comes close, quickens as it closes in and pounds when it is hunting you. The picture throbs with it, you breathe faster and the world goes dull. On levels with hearts it also beats when you are nearly dead. Whatever is nearest can be heard breathing from where it stands.
- **Not much talking** (`js/game/banter.js`). Monsters mostly growl, click, sob and scream. They say real words only now and then, and never while hunting you. What is said near you is written at the bottom of the screen with an arrow for where it came from (VOICE TEXT in the settings turns this off).
- The voices are the game's own: a small speech synthesiser (`js/game/voice.js`) with a different voice for the caller, the Housekeeper, the Barker, Mr Marrow, the Inspector, the Leading Man and the rest. The Dancers count in threes, and Level 9's waltz is a music box that runs down like a real one.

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
  the same Watcher chase, the same Housekeeper, who hears all of you, the same Mannequins, which any of you can hold still, the same Diver, and the same Prizes, Oilskins, Passengers and Dancers, which any of you can shoot. Everybody gets a gun. The host moves the room on to the next level.
  In Level 10 the fuses and the lift are shared, but each player is hunted separately. If it takes the last of one player, the others keep what is in the box.
  Other players show up as figures with name tags and their own flashlights. Up to 6 players.

## Deploy (optional)

```bash
npx firebase-tools login
npx firebase-tools deploy --only hosting,database
```

## Code map

- `js/gfx/`: renderer and post chain, custom shaders, procedural textures, geometry and batching helpers
- `js/world/`: materials, house shell, props, lighting, atmosphere
- `js/lot/`: everything in the parking lot: materials, layout, cars, the Watcher model (`watcher.js`), lighting, rain and reflections
- `js/motel/`: everything in the motel: textures, materials and water, layout, zones, the Housekeeper model (`keeper.js`), lighting, steam and weather
- `js/mall/`: everything in the mall: textures, materials, layout, the Mannequin model, lighting circuits, snow, fountain, screens and cameras
- `js/aqua/`: everything in the aquarium: water and sea life, materials, layout, the Diver model (`diver.js`), something bigger (`big.js`), lighting
- `js/pier/`: everything on the pier: materials, layout, the doll and Barker (`barker.js`) models, lighting, sea, bulbs and weather, and the House of Fun (`funplan.js` the rooms, `funhouse.js` what is in them)
- `js/cannery/`: everything in the cannery: materials, layout, the Oilskin and Mr Marrow (`marrow.js`) models, lighting, fog and the belt
- `js/train/`: everything on the night train: materials, the carriages and the engine, the Passenger and Inspector (`inspector.js`) models, lighting, snow and tunnels
- `js/theatre/`: everything in the theatre: materials and curtains, layout, the Dancer (`dancer.js`) and Leading Man (`actor.js`) models, masks (`cast.js`), lighting, audience and scenery
- `js/home/`: the Host model, for Level 1, again
- `js/terror/`: everything in Level 10: the rooms, lighting, Terror's model (`nobody.js`, its name while it was being made) and its head (`head.js`; put `?leech` on the address for the other face), the enormous one (`big.js`), the ones of you it keeps (`yous.js`), and the wall it comes through
- `js/intro/noclip.js`, `js/intro/well.js`, `assets/fall/`: the opening. Your hand goes into the wall, something pulls, and you fall down a stairwell that never ends, past every place you are about to visit
- `js/valley/`: the teaser for the next game, **The Valley Of Fear** (`land.js` the valley, `sets.js` the road, the field, the street and the hill, `teaser.js` the film). It plays after the credits of Level 10, and from the bottom of the levels list in the index
- `js/codex.js`, `js/teasers.js`: the index and the level teasers
- `js/gfx/air.js`, `js/gfx/bounce.js`, `js/gfx/hand.js`: light scattering in the air, light coming back off what it lands on, and the hand with the torch
- `js/gfx/you.js`, `js/game/body.js`: your hands and sleeves, and the whole of you (looking down, falling, and as other players see you)
- `js/gfx/bake.js`, `js/gfx/streaks.js`, `js/gfx/flesh.js`: textures painted pixel by pixel, sparks, and teeth, eyes, hair and hands for the monsters. `js/gfx/rig.js` makes skin, bones and joints for all of them, and draws them more simply when they are far off
- `js/gfx/plan.js`, `js/gfx/zones.js`, `js/gfx/roomlights.js`, `js/gfx/annexkit.js`: the kit the big areas of Levels 6 to 10 are built with. A floor plan is a list of rooms and doors. Only the rooms you could see from where you are get drawn, each lamp only lights its own room, and nothing moves in a room nobody is in
- `js/game/annex.js`: shared code for those areas (`l6fun.js` the House of Fun, `l7low.js` the lower works, `l8third.js` third class, `l9back.js` backstage, `l10up.js` upstairs, `l10street.js` the street)
- `js/dev.js`: the dev panel
- `js/debug.js`, `js/fit.js`: console helpers and the shape checker, only loaded with `?debug`
- `js/safety.js`: saves, freeing memory, recovering from a lost GPU, easing off the resolution
- `js/game/`: player, cutscene director, UI, audio, `levelbase.js` (shared level code), `fightlevel.js` (shared by Levels 8 and 9), `level1.js` to `level10.js`, `home.js` (Level 1, again), `watchers.js`, `keeper.js`, `dummies.js`, `diver.js`, `prizes.js`, `crew.js`, `riders.js`, `heart.js`, `banter.js` and `troupe.js` (how the entities behave), `nobody.js` (how the last one hunts), `last.js` and `up.js` (its scares, and how Level 10 starts and ends), `credits.js` (who made it), `jump.js` (everybody else's jumpscares), `spine.js` (what happens to you after one), `mob.js` (finding the way and seeing, for crowds), `gloom.js`, `moved.js`, `extra.js`, `habit.js`, `met.js` and `mic.js` (see Making it worse), `gun.js`, `knife.js`, `voice.js` (speech), `dread.js` (one scare for each level), `there.js` (Terror, everywhere else), `foley.js` (steps, doors, knocks), `cries.js` (screams), `synth.js`, `synthworker.js` and `sound.js` (sounds, echoes, music), co-op avatars
- `js/net.js`, `js/firebase-config.js`: Firebase rooms and sync
