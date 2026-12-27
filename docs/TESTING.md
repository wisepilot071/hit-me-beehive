# Testing

## Commands

| Command | What it checks |
| --- | --- |
| `npm run typecheck` | Types |
| `npm test` | Rules, camera, words and three whole nights, without a screen, in about 10 seconds |
| `npm run balance` | Only the whole nights, with their numbers |
| `npm run build && npm run test:browser` | The real build in a real browser. First run `npx playwright install chromium`, or set `PLAYWRIGHT_CHANNEL=chrome` to use an installed Chrome |

## What the tests protect

- **Nobody inside walls.** Three bots play whole nights. In every step, all eight runners are checked against every solid thing in town. The camera is checked at every house while a player leans on its walls.
- **The night can be won.** The three bots have low, middle and high skill, and each of them beats all eight towers.
- **Levels:** level 1 holds 100 rockets, and every one of them flies.
- **Rules:** sprinting and breath, bouncing, landing rings, street rockets, stopped time, hits for each tower, towers that fire again, charge and blow, the strength of a power, light and votes, and what stays for the next night.
- **Words:** plain English letters only, in the texts and anywhere in the source. Every tower, power and project has its words. No file grows beyond 300 lines.
- **Flash safety:** the browser test measures the finished picture at three of the brightest moments, while a player stands in every rocket and uses every power without a break. It allows at most three flashes in any second, for the whole picture and for each twelfth of it. A strobe that blinks eight times a second must also reach the screen as three flashes at most, even on a slowed computer. The counter has a test of its own.
- **Browser:** a new player runs with the keyboard, gets hit, beats the first devil, takes its power, builds, and level 2 starts by itself. A phone shows its own buttons and explains them. A night goes on after a reload. The vote names a mayor. The game works when saving is blocked, pausing stops the night, a gamepad works in the menus, and a browser without 3D gets a clear message.

On every push GitHub runs the rules and the tests of the menus. Its machines have no graphics card, so the long browser tests run on a computer with one.

## Balance

Bots play the real rules (`tests/town/pilot.ts`):

| Skill | Night | Fires needed at towers 1 to 8 | Hits | Rivals' best |
| --- | --- | --- | --- | --- |
| Low | 13 min | 1 1 1 1 2 1 2 2 | 802 | 544 |
| Middle | 16 min | 1 1 1 1 1 1 3 4 | 729 | 577 |
| High | 14 min | 1 1 2 1 1 1 2 3 | 794 | 541 |

The time leaves out menus and building. Bots flash and use powers without thinking, so a new player should plan a little more time.

## Speed

Measured in Chrome on an NVIDIA RTX 2050 laptop at 1920 x 1080, with the frame limit switched off:

| Scene | Quality | Average frame | Draw calls |
| --- | --- | --- | --- |
| Running through the streets | High | 7.0 ms | 205 |
| Tower 2 fires | High | 7.6 ms | 176 |
| Tower 5 fires | High | 7.5 ms | 167 |
| Tower 8 fires | High | 7.9 ms | 206 |
| Tower 8 fires | Low | 3.0 ms | 107 |

60 pictures a second need less than 16.7 ms. The town needs about 2 to 6 seconds to prepare, and the name of the first tower is shown meanwhile. The download is about 0.5 MB.

**Phones.** Layout and touch buttons were checked in Chrome's phone emulation at 390 x 844 and 844 x 390. The game has not been measured on a real phone yet.

## Looking inside a running game

The page has a `hitMe` object for tests. `hitMe.flow.session.night` is the state of the running night. Nothing in the game uses it.
