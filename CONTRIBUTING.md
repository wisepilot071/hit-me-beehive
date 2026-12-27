# Contributing

1. Install Node 22 or newer, then run `npm ci`.
2. Run `npm run dev` and open the address it prints.
3. Before you send a change, run `npm run typecheck`, `npm test` and `npm run build`.

## Rules of the house

- **Rules know nothing about pictures.** Nothing in `src/rules` or `src/data` may import three.js, touch the page or play a sound. Tests and bots play the same rules as people.
- **Numbers live in `src/data`.** Changing difficulty must never need a change in `src/rules`. Run `npm run balance` afterwards.
- **Words live in `src/data/text.ts`.** English only. A test fails when any other script appears in the source.
- **Files stay under 300 lines.** Split by what a part does, not by size alone.
- **Create nothing while a tower fires.** Reuse pools and instances.
- **Nothing goes around the flash limiter** in `src/camera/gentle.ts`. There is no setting that turns it off.
- **Nobody walks through walls.** Whatever stands in a street is also a solid in `src/rules/townMap.ts`.
- **The statue never fights, speaks, jokes, falls or takes damage.** Guan Yu is a deity whom people worship today.
