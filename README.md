# The Forbidden Dungeon

An isometric dungeon crawler that runs in the browser. Pick a class, fight down through floors that float in the sky, rescue companions, choose boons, and break the guardians. Beating floor 12 wins the run, and the stairs keep going after that.

## Play

```
npm install
npm run dev
```

Then open the address it prints. On Windows you can double-click `Dungeon_Game.bat` instead.

| Do this | Key |
| --- | --- |
| Move, dodge | WASD, Shift |
| Attack, interact | Left click, right click or E |
| Melee abilities, spells | Q F R V, 1 to 8 |
| Drink healing, drink mana | H, G |
| Ultimate | T |
| Hold companions here, focus on a monster | Z, X |
| Ride, glide | Y |
| Leave a letter | L |
| Switch character | C |
| Inventory, map, skills | Tab, M, K |
| Fellowship, chronicle, photo mode | B, N, P |
| Pause, menu | Space, Escape |

The first time you play, a small light called Glim offers to teach you all of this. Skip it whenever you like, or tick **Show me how to play** on any new adventure to see it again. The Guide in the Chronicle has the same advice in writing, and short tips appear the first time something comes up (turn them off in Settings).

Every key can be changed under Controls & Settings. On a phone or tablet, on-screen controls appear and aiming is automatic. Controllers work too. A second controller joins as player two on the same screen by pressing View or Share.

## Good to know

- The game saves by itself when no enemy is near and whenever you take the stairs. Sandbox runs are never saved.
- Red shapes on the floor are attacks about to land. Move out or dodge through them.
- Every third weapon swing is a heavy finisher. Weapon types differ in reach, speed and knockback.
- Every third floor has a guardian, and its stairs stay sealed until the guardian falls.
- Companions who go down can be revived. The run ends only when everyone is down.
- Merchants pay out quests, buy and sell, and improve the gear you are wearing.
- Every new floor and every guardian offers a boon. Sets and legendary gear add powers of their own.
- Fire on ice, lightning on water, poison on fire: mixing effects sets off a reaction.
- Lava burns, ice is slippery, poison slows, and rifts drop you back where you stood. No path ever forces you through one, and monsters suffer in them too.
- The stairs fork. Each path shows its land, weather, danger and reward before you pick one.
- Every three floors the season turns. Weather helps and hurts both sides: rain carries lightning, fog hides you, storms strike anyone.
- Use a spell or ability enough and it offers to evolve into one of two new forms.
- Look for cracks in the walls. Heavy hits, explosions and bottled fire open hidden rooms. Mirrors, singing runes and stone faces guard others.
- Monsters drop parts. Learn recipes by filling the bestiary, then craft at a workbench.
- Rescued travelers move to Lanternrest, a town in the sky that keeps growing between runs. Waystones on floors 1, 4, 7 and so on lead there and back.
- Townsfolk with a `!` want something. Each has a story in three parts that carries on between runs, and finishing it gives every later run a small gift.
- Some floors have an island in the sky. Step into an updraft to glide across. Something you can ride may be waiting there, and mounts can glide from any edge.
- Fish from any jetty: around Lanternrest, and on islands in the dungeon. Press when it bites, then hold and let go to keep the light on the fish. There are 17 kinds, and some only bite in certain lands, seasons or weather.
- The Wind Post in Lanternrest starts three races through the sky. Your best run flies beside you as a ghost.
- Captain Merrow, on the far jetty, has a list of jobs. Bottles, races and the list turn up pieces of a map, and every three pieces show the way to a hidden ruin.
- The house with the blue door is yours. Press M inside to decorate. Furniture and rooms cost embers, and fishing, racing, guardians and endings earn pieces you cannot buy.
- Pick what grows on the floors and cook it, three things to a pot, in your own house or at the café. A meal helps everybody until the next guardian. You can also run the café for an evening.
- Eggs turn up in quiet corners. Put a nest in your house, hatch them, feed what comes out, and take it with you.
- Each season has a festival in the town square, with a game and three medals.
- Put an easel in your house to step into four paintings, each drawn in its own style.
- From floor 5, every third floor has a rope. It leads onto the back of something the size of a floor. Hold on when it shakes, and pull out the spears.
- Each hidden ruin you finish gives you a part for a ship. Build it at the dock in Lanternrest and sail to four far lands, with your companions as crew.
- Once you have freed a giant, a long horn stands at the edge of town. Blow it, build a camp on the giant's back, and ride it around the stars, down to the next floor or out to a far land.
- A pirate ship called the Borrowed Spoon will come after you on a later voyage. You can fight her or find out what she is hungry for.
- The easel also has a clean sheet on it. Paint a picture, add stars, monsters and friends, pick a style, and walk into it.
- Ring the night bell when six people live in Lanternrest to face the Long Night. Keep the lamps lit until morning. Every trade helps in its own way.
- After every guardian, the Night Watch has a small mystery: six visitors, four clues, and one answer that fits.
- Short of time? **A short night** is a whole adventure in about fifteen minutes.
- Floors come in six shapes, and most have an errand, a few traps that hurt monsters too, and now and then a great place you will only see in that land.
- You can leave letters on the floor for other players, made from a fixed list of words.
- Another adventurer is on their way down too. Race them, duel them, help them or give them a potion. Do it often enough and they stop being a rival.
- Beneath floor 12 there is one more door. There are five endings, and the best ones depend on who you brought home. The Chronicle keeps track.
- When a companion trusts you completely, their story ends in a boss fight of its own.
- Embers last between runs. Spend them in the Sanctum on classes, familiars and small lasting gifts.
- The daily dungeon has the same class, twists and floors for everyone on the same date. Any other run can be shared by its seed, shown in the Fellowship window.

## Draw your own floor

**Draw a floor** on the first screen opens the editor: paint ground, walls, sky, hazards and lands, then place monsters, guardians, treasure and signs. Left click draws, right click erases, the wheel zooms, and holding space or the middle button moves the map. The line at the top says what is missing before the floor can be played.

**Shelf & share** turns the floor into a line of text. Anybody can paste it into their own editor, or open `your-address/#floor=CODE`. Codes are checked when they are opened, and a damaged one is refused. Floors you draw never touch your saved adventure or the leaderboard.

**The gallery** on the first screen has six floors to start with, and every floor other people hang there. Play one, and rate it once you have finished it. You can hang up to three of your own, and take them down again. It shares whatever the leaderboard below uses.

## Leaderboard, gallery and letters

Without any setup, the board shows only your own runs, the gallery only the floors that come with the game, and letters only ones from the game and yourself. To share them, run the small server that comes with the game (Node 20 or newer, nothing to install) somewhere people can reach:

```
PORT=8787 DATA=./leaderboard.json ORIGIN=https://your-game-site node server/leaderboard.mjs
```

Then build the game with its address:

```
VITE_LEADERBOARD_URL=https://your-server npm run build
```

The same server keeps the gallery and the letters. A letter is stored as numbers that stand for phrases in `src/data/letters.ts`, so nobody can write anything of their own.

At the end of a run the game asks how it felt. Answers go to `/feedback` without a name, and only the `ADMIN` secret can read them. Monster strength is set near the end of `src/data/world.ts` (`floorHp`, `floorDmg`, `bite`, `tough`, `guardianHp`).

To be able to take a floor down, start it with `ADMIN` set to a secret of at least 12 characters, and send that to `/remove`; the top of the file shows how.

Set `TRUST_PROXY=1` only if the server sits behind a proxy you control. It rejects impossible scores and limits how often each address can post, but the game runs in the player's browser, so a determined cheat can still send a believable fake.

## Code

| Folder | What is in it |
| --- | --- |
| `src/data` | Items, spells, skills, classes, boons, sets, monsters, stories, achievements. Start here to add content. |
| `src/engine` | Game loop, combat, AI, level generation, sound, saving, and the renderer |
| `src/render` | Tiles, characters, monsters, sky and scenery, all drawn in code |
| `src/net`, `server` | The daily leaderboard, the gallery and the letters, in the game and on a server |
| `src/ui` | HUD, windows, settings, map, touch controls |
| `public/items` | Item artwork |

The music is played live from notes in `src/data/music.ts`, where the top of the file explains how to write a tune.

To add an item picture, name it after the item (`public/items/Boots of Speed.webp`) and take the item off the `NO_IMAGE` list in `src/data/items.ts`.

`tools/render_boots.py` drew the boots and the Phoenix Vest, and can draw more (it needs Python with numpy and Pillow).

`npm test` runs the tests, `npm run typecheck` checks types, and `npm run build` makes a version you can host anywhere from `dist`.
