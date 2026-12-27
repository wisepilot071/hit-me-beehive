# Architecture

A static website: no server, no login, no database. The rules of the game are kept apart from the drawing, so tests and bots play exactly the same game as people do, without a screen.

```mermaid
flowchart LR
  data[data<br>numbers, words, colours] --> rules
  rules[rules<br>Night.step, 60 times a second] -- state --> world
  rules -- events --> session
  session[core/session<br>one night in town] --> world[world, characters, camera<br>three.js]
  session --> audio[audio<br>Web Audio]
  session --> ui[ui<br>plain HTML]
  flow[core/flow<br>title, menu, night, vote] --> session
  input[kit/input<br>keys, mouse, touch, gamepad] --> session
  save[core/save] --> flow
```

## One step

1. `kit/stage.ts` calls `onStep` exactly 60 times a second, whatever the screen does.
2. `Session.step` turns the input into a wish, such as "run that way" or "flash", and calls `Night.step(dt, wish)`.
3. The night moves runners, rockets and the devil, and writes down events, such as `hit`, `strike`, `gift` or `built`.
4. The session hands each event to the picture, the sound and the page.
5. `onFrame` draws. The drawing reads the state and never changes it.

## Folders

| Folder | What lives there |
| --- | --- |
| `src/data` | Every number, word and colour |
| `src/rules` | The town map, running, rockets, rivals, devils, and the night that ties them together. No three.js |
| `src/core` | Flow, session, saving, seeded random numbers, quality levels |
| `src/world` | Towers, rockets, smoke, light, the hero's powers, devils. `town/` has houses, streets, trees, billboards, landmarks and the harbour |
| `src/characters` | People, their coats and armour, the god's chair |
| `src/camera` | Follow camera, visor, shake, the flash limiter |
| `src/audio` | Everything you hear, made in code |
| `src/ui` | Menus and the play display |
| `src/kit` | Starter modules by Mint, rewritten in TypeScript, with their licence |

## The town is one map

`rules/townMap.ts` makes the whole town from a few numbers: blocks, houses, alleys, squares, trees, lamps, cars and bikes. The drawing and the rules read the same map, so nothing can be seen that is not solid, and the other way round.

- **Solids** are flat boxes in a grid. `map.free(spot, radius)` pushes a round body out of whatever it touches. Runners, rockets and landing marks all use it.
- **Streets** are a graph of corners. `map.route(from, to, taste)` finds a way, and `taste` makes some streets feel longer. Every rival has a taste of its own, so they spread out over the town.
- **The camera** checks the same boxes and stops in front of a wall. Trunks, posts and leaves that stand in between open up around the player, in the shader of `world/look.ts`.

## Rivals

`rules/rivals.ts` gives each rival the same kind of wish a player has. They follow their route, look for a bike, choose a place near the tower, read landing rings as well as their skill allows, and use powers. The tests let the same code play in place of a person.

## Rockets

Up to 200 rockets can touch somebody. They live in `rules/bolts.ts` as plain numbers. Thousands more only fill the sky: the graphics card works out their flight from a start, a speed and a birth time, so they cost nothing after launch. All of them need two draw calls.

## A drawn look

- `world/look.ts` lights every surface in four clean steps, as in a drawn film.
- `world/air.ts` works on the finished picture. It finds edges in the depth and inks them, and adds the light that smoke scatters towards the eye from five sources. That sum has an exact formula, so there is no marching along the ray.
- `world/bake.ts` paints the light of street lamps into walls and streets once, while the town is built. Only a few lights are real: sky, moon, and the fire of the tower.

## People without a skeleton

`characters/human.ts` builds a person out of tubes and balls: coat, cape, gloves, boots, helmet, visor, and armour with a crest for the player. Every point knows its bone, and the shader in `humanMaterial.ts` bends hips, knees, shoulders and elbows. Rivals, townspeople and devils share that shape and that shader, so a crowd costs a handful of draw calls. The same shader paints soot, burn holes, embers, glowing marks and horns.

## Two guards against flashing

`rules/flash.ts` eases the light of a tower before anything is drawn. `camera/gentle.ts` then watches the finished picture in 48 fields. The whole picture shares one beat of 0.54 seconds, and each field may brighten strongly only once in every beat. If more light comes at another moment, the field is dimmed until the next beat. So no fire, however it is drawn, can flash more than three times a second.

## Quality

There are four levels. If pictures stay slow for two seconds, the detail drops one step. If that brings nothing, because the screen itself only shows 30 pictures a second, the step is taken back. The whole town is drawn in squares of 48 metres, so streets behind the camera cost nothing.
