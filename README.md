# The Forbidden Dungeon

An isometric dungeon crawler that runs in the browser. Fight down through randomly built floors, rescue companions, learn 60+ spells and abilities, and break the four guardians. Beating floor 12 wins the run, and the stairs keep going after that.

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
| Switch character | C |
| Inventory, map, skills | Tab, M, K |
| Pause, menu | Space, Escape |

Every key can be changed under Controls & Settings. On a phone or tablet, on-screen controls appear and aiming is automatic.

## Good to know

- The game saves by itself when no enemy is near and whenever you take the stairs. Sandbox runs are never saved.
- Red shapes on the floor are attacks about to land. Move out or dodge through them.
- Every third weapon swing is a heavy finisher. Weapon types differ in reach, speed and knockback.
- Every third floor has a guardian, and its stairs stay sealed until the guardian falls.
- Companions who go down can be revived. The run ends only when everyone is down.
- Merchants pay out quests, buy and sell, and improve the gear you are wearing.

## Code

| Folder | What is in it |
| --- | --- |
| `src/data` | Items, spells, skills, monsters, quests, dialogue. Start here to add content. |
| `src/engine` | Game loop, combat, AI, level generation, sound, saving, and the renderer |
| `src/render` | Tiles, characters and monsters, all drawn in code |
| `src/ui` | HUD, windows, settings, map, touch controls |
| `public/items` | Item artwork |

To add an item picture, name it after the item (`public/items/Boots of Speed.png`) and take the item off the `NO_IMAGE` list in `src/data/items.ts`.

`npm test` runs the tests, `npm run typecheck` checks types, and `npm run build` makes a version you can host anywhere from `dist`.
