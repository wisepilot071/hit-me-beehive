# Hit Me

**Every other game teaches you to dodge. Here you run into the fire, because every hit makes you stronger.**

**Play:** https://wisepilot071.github.io/hit-me-beehive/

![Running through town, standing in the rockets, and winning level 5 with the Devil Blade](docs/screenshots/night.webp)

## Overview

Hit Me is a 3D browser game about the Yanshui Beehive Fireworks Festival, where people really do stand in front of rocket towers and hope to be hit. Eight towers stand in an open town. In each one sleeps a devil of sickness. Run there before your seven rivals, get hit by as many rockets as you can, wake the devil, beat it and take its power. Hits also turn into light, and light rebuilds the town. Each tower is one level, and every won level makes you bigger, stronger and better dressed. After the eighth one the town votes, and the most hit runner of all becomes its mayor.

It opens from one link, with nothing to install, no login and no server. One night takes about 15 to 20 minutes, and it is saved after every tower.

**Objectives**

- Turn the festival's strangest idea, that being hit is lucky, into the rule of the game.
- Give the town a life of its own: rivals with their own ways, streets that light up, rockets that hunt around corners.
- Make every tower feel different, and every win something you can see on your own body.
- Run well on an ordinary laptop, and be playable on a phone.

## Festival theme

At the real festival, people in helmets and thick coats stand in front of walls of bottle rockets on purpose. It remembers an epidemic in 1885, when residents carried the god Guan Yu through the town with firecrackers to drive the sickness out. So the enemies here are sicknesses, fire is the cure, and your coat, your helmet and the towers of rocket shelves come from photos, films and written accounts. The game tells this before every start: the name of the festival, the country, the date and the reason. See [the research and its sources](docs/FESTIVAL_RESEARCH.md).

![The story of the festival, told before every game](docs/screenshots/festival.jpg)

**Safety:** real rockets injure people every year. This is only a game. It shows a warning about flashing lights before play, and it limits how fast the picture can flash. That limit cannot be switched off.

## Features

- **An open town.** Sixteen blocks with named shops, a night market, a park, a station, a school, a cinema, a harbour and a town hall. Run any way you like, or take a bike.
- **Eight levels, eight devils, eight powers.** Each tower has its own shape, colour, square, fight and number of rockets: 100 in level 1, 360 in level 8.
- **A body that grows.** You begin in a plain coat. Every won level brings new clothes, broader shoulders and a bigger body, armour from level 1 on, and a crown at the end.
- **Always know where to go.** After each level a map draws the way to the next one, which starts by itself after 15 seconds.
- **Seven rivals with a will of their own.** Each has a speed, a skill, a nerve and favourite streets. They sprint, ride, catch rockets and use powers. They never walk through walls: a test follows all of them through three whole nights.
- **Rockets you can see coming.** Rings show where one will land, darts fly flat over the square, hunters turn after you, and street rockets chase you between the houses.
- **Powers you wear.** Blue lightning in your hands, a storm ball, burning wings, glowing marks, horns and a sword as long as you are. The better you did at the tower, the stronger the power.
- **A town that grows.** Spend your light on street lamps, cherry blossom, shops, a fountain, billboards, lantern boats, a big wheel, and a statue of yourself.
- **See yourself.** Press C for a look at your burning coat, your marks and your hits.
- **Everything is made in code:** every shape, texture, sound and tune. There is not one picture, model or sound file in the game.

## How to play

1. **Run to the tower.** The line on the map and a beam of light show the way. Be early.
2. **Get hit.** Every tower holds a fixed number of rockets, and the top of the screen counts them down. Stand in the glowing rings.
3. **Beat the devil.** Every hit charges you. Flash straight through it to let the charge go.
4. **Win the level.** Take the power, build something, and run on to the next level.

| Action | Keyboard and mouse | Touch | Gamepad |
| --- | --- | --- | --- |
| Run | WASD or arrows | Drag on the left | Left stick |
| Look around | Click, then move the mouse | Drag on the right | Right stick |
| Sprint | Shift | Run | Trigger |
| Jump. Jump again as you land to bounce higher | Space | Jump | A |
| Flash: a dash that slows time | F | Flash | B |
| Use your power | Q | Power | X |
| Choose a power | 1 to 8, or Tab | | |
| Ride a bike, get off | E | Ride | Y |
| See yourself | C | See me | |
| Look through the visor | V | | |
| Pause | Esc or P | Pause | Start |
| What does what? | The **?** button | The **?** button | |

Settings has reduced motion, larger text, left-handed touch buttons and graphics quality. The game can be understood with the sound off.

## For judges

**To start at any level:** open Settings from the first notice or from the menu, and tick **Open every level**. Then pick one in the menu. You arrive with the powers of the towers before it.

With five minutes, play level 1 from the start. With ten, add level 5 for the Devil Blade, or level 8 for everything at once.

## Screenshots: the eight levels

| | |
| --- | --- |
| ![Temple Yard](docs/screenshots/1-temple-yard.jpg) 1. Temple Yard. Frost Fever holds Blue Thunder | ![Night Market](docs/screenshots/2-night-market.jpg) 2. Night Market. The Howler holds the Storm Orb |
| ![Willow Park](docs/screenshots/3-willow-park.jpg) 3. Willow Park. Mirebloom holds Healing Light | ![Hill Station](docs/screenshots/4-hill-station.jpg) 4. Hill Station. Red Ague holds Red Thunder |
| ![School Field](docs/screenshots/5-school-field.jpg) 5. School Field. Nightmaw holds the Devil Blade | ![Cinema Square](docs/screenshots/6-cinema-square.jpg) 6. Cinema Square. Cinderwing holds the Phoenix Cloak |
| ![Old Harbour](docs/screenshots/7-old-harbour.jpg) 7. Old Harbour. The Hourless holds the Time Seal | ![Town Hall](docs/screenshots/8-town-hall.jpg) 8. Town Hall. The Pale King holds the Crown of Fire |

| | |
| --- | --- |
| ![The map to the next level](docs/screenshots/build.jpg) A level is won: the map to the next one, and light to build with | ![A look at yourself](docs/screenshots/see-yourself.jpg) Your burnt coat and your marks |

![The same runner with no power, and after each of the eight levels](docs/screenshots/growing.jpg)

One runner, from a newcomer to the Fire King.

![On a phone: the buttons explained, a level, the win and the map to the next one](docs/screenshots/phone.jpg)

On a phone the game has its own buttons and explains them before the first run.

[A short recording](docs/night.mp4).

## Gamification

The game uses all eight Core Drives from *Actionable Gamification*. Rewards are tools you can use at once, not trophies. Nothing can be bought, and nothing depends on luck alone. Read [the full design](docs/GAMIFICATION.md).

## Install, run, test, build

You need Node 22 or newer.

```bash
git clone https://github.com/wisepilot071/hit-me-beehive.git
cd hit-me-beehive
npm ci
npm run dev        # play while you edit
npm test           # rules, words, and three whole nights played by bots
npm run build      # makes the dist folder
npm run preview    # serves dist at http://localhost:4173
```

The browser tests need a browser: `npx playwright install chromium`, then `npm run build && npm run test:browser`. More in [Testing](docs/TESTING.md).

## Architecture

The rules of the game never touch the screen, so tests and bots play the same game as people do.

```text
src/
  data/        every number, word and colour
  rules/       the town map, running, rockets, rivals, devils, the night
  core/        flow, session, saving, random numbers, quality
  world/       towers, rockets, smoke, light, hero, devils
    town/      houses, streets, trees, billboards, landmarks, harbour
  characters/  people, their armour and coats, the god's chair
  camera/      follow camera, visor, the flash limiter
  audio/       drum, rockets, crowd, music
  ui/          menus and the play display
  kit/         starter modules by Mint, with their licence
tests/
  town/        rules, words, whole nights
  browser/     the real build in a real browser
docs/          design, architecture, gamification, research, testing
```

There is a diagram and an explanation in [Architecture](docs/ARCHITECTURE.md), and the full rules are in [Game design](docs/GAME_DESIGN.md).

## Technology stack

three.js 0.187.0, postprocessing 6.39.6, TypeScript 7.1.2, Vite 8.4.6, Vitest 5.1.2, Playwright 1.66.1. Fonts: Dela Gothic One and Atkinson Hyperlegible, hosted inside the project.

## Credits and licence

The code has the [MIT licence](LICENSE). Every outside asset is listed with its author, link and licence in [Credits](CREDITS.md). The game was built with Claude Code (Claude Opus 5.6) from a design brief by its author.
