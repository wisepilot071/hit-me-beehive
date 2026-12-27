# Architecture

A static website: no server, no login, no database. The rules of the game are kept apart from the drawing, so tests and bots play exactly the same game as people do, without a screen.

```mermaid
flowchart LR
  data[data<br>numbers, words, colours] --> rules
  rules[rules<br>Route.step, 60 times a second] -- state --> world
  rules -- events --> session
  session[core/session<br>one run through one stage] --> world[world, characters, camera<br>three.js]
  session --> audio[audio<br>Web Audio]
  session --> ui[ui<br>plain HTML]
  flow[core/flow<br>title, map, gifts, ending] --> session
  input[kit/input<br>keys, touch, gamepad] --> session
  save[core/save] --> flow
```

## One step

1. `kit/stage.ts` calls `onStep` exactly 60 times a second, whatever the screen does.
2. `Session.step` reads the input and calls `Route.step(dt, command)`.
3. The route changes its state and writes down events, such as `hit`, `bounce`, `window` or `fall`.
4. The session hands each event to the picture, the sound and the page.
5. `onFrame` draws. The drawing reads the state and never changes it.

## Folders

| Folder | What lives there |
| --- | --- |
| `src/data` | Every number, word and colour |
| `src/rules` | Luck, damage, beat, rockets, patterns, sickness, prices, the route itself. No three.js |
| `src/core` | Flow, session, saving, seeded random numbers, quality levels, challenge links |
| `src/world` | Streets, towers, ash, smoke, water, crowd, lights. `stages/` has one builder per stage |
| `src/characters` | Bearers, chair, Auntie Mei, the drummer, helmet marks |
| `src/camera` | Follow camera, visor, shake |
| `src/audio` | Everything you hear, made in code |
| `src/ui` | Screens and the play display |
| `src/kit` | Starter modules by Mint, rewritten in TypeScript, with their licence |

## Fireballs and the fleeing town

`rules/fireballs.ts` decides where the big fireballs land and whether the chair is there. `world/fireballs.ts` draws them, and `world/stampede.ts` moves the running crowd: most people flee and swerve around the chair, every third one is brave and runs into the fire beside it. The runners are only a picture: they never touch the rules.

## Thousands of rockets

- **Two kinds.** Up to 700 rockets can touch the player. They live in fixed number arrays in `rules/rockets.ts`. The rest only fill the sky.
- **Sky rockets cost nothing after launch.** The graphics card works out their flight from a start, a speed and a birth time.
- **Two draw calls.** One instanced mesh draws all rockets, another all trails.
- **The chair stays visible.** Streaks between the camera and the chair fade, and each streak gets dimmer as the sky fills.

## People without a skeleton

`characters/human.ts` builds one person out of tubes and balls: coat, towel, gloves, boots, helmet, visor. Every point knows its bone, and the shader in `humanMaterial.ts` bends hips, knees, shoulders and elbows. Bearers, runners and the standing crowd share that shape and that shader, so hundreds of people cost a handful of draw calls. The same shader paints soot, ragged burn holes, embers and the edge of a fire that creeps up a coat, and lets helmets mirror the flames.

## Air that glows

`world/air.ts` works on the finished picture. For each pixel it adds up the light that smoke scatters towards the eye from five sources: the tower, a floodlight behind the crowd, two fireballs and the strongest street fire. That sum has an exact formula, so there is no marching along the ray. It is what turns people in front of the fire into dark shapes.

## Two guards against flashing

`rules/flash.ts` eases the light of a barrage before anything is drawn. `camera/gentle.ts` then watches the finished picture in 48 fields: a field may brighten strongly only once in 0.36 seconds, and is dimmed if more light comes sooner. So no fire, however it is drawn, can flash more than three times a second.

## Things that burn

Each stage lists what can catch fire: washing, awnings, signs, crates, coats on a rack. `world/burning.ts` lights the nearest of them when a fireball lands. `world/blaze.ts` draws every flame in one call, and walls and road stay black around it through a short list of burnt places that every surface reads.

## Fake light

There are at most four real lights: sky, moon or sun, the chair's lamp and the barrage. Light from lanterns and stalls is painted into the walls and the road once, while the stage is built (`world/bake.ts`). Wet streets mirror up to ten of the nearest lamps in the shader.

## Ash

The road has a small height map. Every rocket that lands adds red paper to it, the chair presses a track into it, and the road, the drifts and the loose scraps all read the same map.

## Patterns are functions of time

`patternFoci(pattern, time, ...)` says where rockets are aimed at any moment. The warning glow asks the same function 0.75 seconds ahead, and the harbour water asks one second ahead. A warning can never be wrong.

## Quality

There are four levels. If pictures stay slow for two seconds, the detail drops one step. If that brings nothing, because the screen itself only shows 30 pictures a second, the step is taken back.
