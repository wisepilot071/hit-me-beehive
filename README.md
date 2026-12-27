# Hit Me

**Everyone runs away from the fire. You run into it. Here, getting hit is how you save the town.**

**Play:** https://wisepilot071.github.io/hit-me-beehive/

![People run away from the tower while the chair runs into the falling fire](docs/screenshots/barrage.webp)

## Overview

Hit Me is a 3D browser game about the Yanshui Beehive Fireworks Festival. It is 1885. A sickness has settled on the town and windows are going dark. Fire drives the sickness away, but only if it hits something. So while the whole town runs away from the fireworks, you and three others carry the god's chair straight into them. Every hit turns into light, and light wakes a family behind a dark window.

![The story in three pictures: lights go out, everyone runs, the chair is hit and windows wake](docs/screenshots/story.jpg)

It opens from one link, with nothing to install, no login and no server. There are seven stages, 28 barrages, 35 windows and three endings. The bots need about 20 minutes of pure running, so plan about half an hour for a first full run.

**Objectives**

- Turn the festival's strangest idea, that being hit is lucky, into the rule of the game.
- Make players feel the silence before a barrage as strongly as the barrage.
- Reward people for helping others, not for collecting points.
- Run well on an ordinary laptop, and be playable on a phone.

## Festival theme

At the real festival, people in helmets and thick coats stand in front of towers of bottle rockets on purpose. It remembers an epidemic in 1885, when residents carried the god Guan Yu through the town with firecrackers. The red paper on the ground, the torn wrapping, the sudden silence and the jumping crowd all come from photos, films and written accounts. See [the research and its sources](docs/FESTIVAL_RESEARCH.md).

**Safety:** real rockets injure people every year. This is only a game. It shows a warning about flashing lights before play, and it limits how fast the picture can flash. That limit cannot be switched off.

## Features

- **Seven stages, each with one new idea:** a temple yard, a lane of red paper snow, a neon market, a gorge where rockets bounce, a cathedral of rocket shelves, a harbour that shows attacks before they happen, and a school field at dawn.
- **Thousands of rockets in the air at once,** drawn with two draw calls.
- **Fire you can see coming.** Big fireballs fly out of the towers. A burning ring shows where each one lands, always close enough to reach.
- **You run inside the crowd.** Most people flee past you with their arms up. The brave ones run into the fire beside you and jump when it comes.
- **Everything catches fire.** Flames climb up coats and leave burnt holes. Washing, awnings, signs and crates burn, and the walls stay black.
- **Smoke that glows.** The fire lights the smoke from inside, so the crowd in front of it turns into dark shapes, as in films of the real night.
- **You always know why.** One line says what to do, and the windows of the next families fill with light as you are hit.
- **No health bar.** You read damage from burnt coats, cracks in the visor, muffled hearing and a leaning chair.
- **A crowd of up to 600** that joins your bounce until the whole street jumps with you.
- **Everything is made in code:** every shape, texture, sound and tune.
- **Three difficulty modes, nine gifts, five secret pairs, seven hidden cats,** an endless night with a new pattern every day, and challenge links for friends.

## How to play

1. **Run to the tower.** Everybody else runs the other way.
2. **Get hit.** Run into the burning rings before the fireballs land. Every catch in a row is worth more.
3. **Run through the golden fire** to keep the light you won.
4. **Run to a dark window** and wake the family behind it.

Later streets add jumping on the drumbeat, turning your backs and shouting for more fire.

| Action | Keyboard | Touch | Gamepad |
| --- | --- | --- | --- |
| Run | WASD or arrows | Drag anywhere | Left stick |
| Bounce on the beat | Space | Bounce | A |
| Turn your backs: saves the visor, halves the light | Hold Shift | Hold Turn | Trigger |
| Shout "Hit me!": double light, double damage | E | Hit me! | B |
| Use a gift | Q | Gift | X |
| Look through the visor | V | | Y |
| Pause | Esc | Pause | Start |

Settings has reduced motion, larger text, left-handed touch buttons, a toggle for turning, and automatic bounce for players who cannot tap in rhythm. The game can be understood with the sound off.

## For judges

**To jump to any stage:** open Settings from the first notice or from the map, and tick **Open every route**. Then pick a stage on the map.

With five minutes, play Temple Yard, then the last barrage of the Night Market. With ten, add Inside the Hive and the finale.

## Gamification

The game uses all eight Core Drives from *Actionable Gamification*, with tools as rewards more often than trophies. Red envelopes have fixed, printed chances, are never empty and cannot be bought: 35% light, 20% an extra shout, 15% cold water, 10% a mended visor, 10% a cat's secret, 5% five sure beats, 5% a keepsake. Read [the full design](docs/GAMIFICATION.md).

## Screenshots

| | |
| --- | --- |
| ![Temple Yard](docs/screenshots/1-temple-yard.jpg) Temple Yard | ![Red Snow Lane](docs/screenshots/2-red-snow-lane.jpg) A. Red Snow Lane |
| ![Night Market](docs/screenshots/3-night-market.jpg) B. Night Market | ![The Gorge](docs/screenshots/4-the-gorge.jpg) C. The Gorge |
| ![Inside the Hive](docs/screenshots/5-inside-the-hive.jpg) D. Inside the Hive | ![The Old Harbour](docs/screenshots/6-the-old-harbour.jpg) E. The Old Harbour |
| ![The School Field](docs/screenshots/7-the-school-field.jpg) Finale. The School Field | ![Dawn](docs/screenshots/8-dawn.jpg) Dawn |

[A short recording of a barrage](docs/barrage.mp4) (4 MB).

## Install, run, test, build

You need Node 22 or newer.

```bash
git clone https://github.com/wisepilot071/hit-me-beehive.git
cd hit-me-beehive
npm ci
npm run dev        # play while you edit
npm test           # rules and balance
npm run build      # makes the dist folder
npm run preview    # serves dist at http://localhost:4173
```

The browser tests need a browser: `npx playwright install chromium`, then `npm run build && npm run test:browser`. More in [Testing](docs/TESTING.md).

## Architecture

The rules of the game never touch the screen, so tests and bots play the same game as people do.

```text
src/
  data/        every number, word and colour
  rules/       luck, damage, beat, rockets, patterns, sickness, prices, the route
  core/        flow, session, saving, random numbers, quality, challenge links
  world/       streets, towers, ash, smoke, fire, water, crowds, lights
  characters/  people, bearers, chair, Auntie Mei, drummer
  camera/      follow camera, visor, shake
  audio/       drum, rockets, crowd, music
  ui/          screens and the play display
  kit/         starter modules by Mint, with their licence
tests/         rules, balance (three bots), browser
docs/          design, architecture, gamification, research, testing
```

There is a diagram and an explanation in [Architecture](docs/ARCHITECTURE.md), and the full rules are in [Game design](docs/GAME_DESIGN.md).

## Tools

three.js 0.187.0, postprocessing 6.39.6, TypeScript 7.1.2, Vite 8.4.6, Vitest 5.1.2, Playwright 1.66.1. Fonts: Dela Gothic One and Atkinson Hyperlegible, hosted inside the project.

## Credits and licence

The code has the [MIT licence](LICENSE). Every outside asset is listed with its author, link and licence in [Credits](CREDITS.md). The game was built with Claude Code (Claude Opus 5.6) from a design brief by the team.
