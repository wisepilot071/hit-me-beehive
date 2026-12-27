# Testing

## Commands

| Command | What it checks |
| --- | --- |
| `npm run typecheck` | Types |
| `npm test` | Rules and balance, without a screen, in about 10 seconds |
| `npm run balance` | Only the balance tests, with details |
| `npm run build && npm run test:browser` | The real build in a real browser. First run `npx playwright install chromium`, or set `PLAYWRIGHT_CHANNEL=chrome` to use an installed Chrome |

## What the tests protect

- **Rules:** the luck formula, the chain, coats and visor, the beat, falls and checkpoints, all seven fortunes.
- **Fairness:** every arena, fire and window can be reached. The gift cloth always shows exactly three gifts and never two "press Q" gifts. Envelopes are never idle.
- **Repeatable luck:** the same seed gives the same barrage.
- **New tries:** spent luck stays spent, and nothing earned before the fire is lost.
- **Language:** no character outside plain English text in the words or anywhere in the source.
- **Flash safety:** the guard is tested against random strobes. The browser test then measures the finished picture of three of the loudest barrages while the chair catches every fireball. It allows at most three flashes in any second, for the whole picture and for each twelfth of it. The counter has a test of its own.
- **Browser:** a new player gets hit, wakes a window and reaches the next route by keyboard. Progress survives a reload. The game works when saving is blocked. Challenge links work, and broken ones are ignored. Pausing at the last moment cannot freeze a new try, held keys survive loading, a gamepad works in the menus, and a browser without 3D gets a clear message.

## Balance

Three bots play the real rules: careful, average and reckless (`tests/balance/bots.ts`). Measured on Bearer, four runs per stage:

| Bot | Windows woken | Time in the streets | Rockets taken | Finishes every stage |
| --- | --- | --- | --- | --- |
| Careful | 49% | 20 min | 4,700 | Yes |
| Average | 70% | 20 min | 5,300 | Yes |
| Reckless | 75% | 22 min | 6,700 | Yes |

The time does not include menus, gifts, reading and choosing. Bots do none of that.

## Speed

Measured in Chrome on an NVIDIA RTX 2050 laptop at 1920 x 1080, during the climax, with the frame limit switched off:

| Scene | Quality | Average frame | Draw calls |
| --- | --- | --- | --- |
| The Long Shelf | High | 13.1 ms | 69 |
| The Cat | High | 7.2 ms | 73 |
| The Queen | High | 6.2 ms | 83 |
| The Mirror | High | 5.9 ms | 78 |
| Ten Thousand Suns | High | 5.9 ms | 81 |
| Ten Thousand Suns | Low | 1.2 ms | 48 |

The Long Shelf was measured while another test was running, so it is slower than it would be alone. The download is about 0.4 MB compressed.

**Phones.** Touch play and layout were checked in Chrome's phone emulation at 390 x 844 and 844 x 390. With the processor slowed six times, the title appears after about 2 seconds, a route is ready after 2 to 4 seconds, and the climax runs at 32 pictures a second. This does not slow the graphics chip, so it is a hint and not proof. The game has not been measured on a real phone yet.

## Looking inside a running game

The page has a `hitMe` object for tests. `hitMe.flow.session.route.state` is the state of the current route. Nothing in the game uses it.
