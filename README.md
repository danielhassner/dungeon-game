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
| Switch character | C |
| Inventory, map, skills | Tab, M, K |
| Fellowship, chronicle, photo mode | B, N, P |
| Pause, menu | Space, Escape |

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
- Embers last between runs. Spend them in the Sanctum on classes, familiars and small lasting gifts.
- The daily dungeon has the same class, twists and floors for everyone on the same date. Any other run can be shared by its seed, shown in the Fellowship window.

## Code

| Folder | What is in it |
| --- | --- |
| `src/data` | Items, spells, skills, classes, boons, sets, monsters, stories, achievements. Start here to add content. |
| `src/engine` | Game loop, combat, AI, level generation, sound, saving, and the renderer |
| `src/render` | Tiles, characters, monsters, sky and scenery, all drawn in code |
| `src/ui` | HUD, windows, settings, map, touch controls |
| `public/items` | Item artwork |

To add an item picture, name it after the item (`public/items/Boots of Speed.webp`) and take the item off the `NO_IMAGE` list in `src/data/items.ts`.

`tools/render_boots.py` drew the boots and the Phoenix Vest, and can draw more (it needs Python with numpy and Pillow).

`npm test` runs the tests, `npm run typecheck` checks types, and `npm run build` makes a version you can host anywhere from `dist`.
