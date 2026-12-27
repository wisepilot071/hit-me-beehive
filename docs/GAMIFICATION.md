# Motivation design

The game uses all eight Core Drives from Yu-kai Chou's *Actionable Gamification*. We decided how the player should feel first, and chose the feature second.

## The five boxes

| Box | For Hit Me |
| --- | --- |
| Goal | People finish the game and tell others. Targets: 9 of 10 testers reach Route A, 6 of 10 finish Route B |
| Players | Achievers, explorers, socialisers and competitors |
| Actions we want | Run into the fire, get hit, bounce on the beat, choose how to stand, bank the luck, save a family, start the next route |
| Feedback | Windows that fill with light at every hit, numbers that jump out, rockets in the cage, burnt coats, the crowd that comes back, windows lighting up |
| Rewards | Luck, gifts, red envelopes, stamps, new towers, endings |

## Eight Core Drives

| Core Drive | In the game | Where in the code |
| --- | --- | --- |
| 1. Epic meaning | You carry luck for sick families, not for yourself. One dark window comes before any score | `data/families.ts`, `world/windows.ts` |
| 2. Accomplishment | The street behind you stays lit. Three stamps per route | `ui/result.ts` |
| 3. Creativity and feedback | Face, turn, shout or bounce. Take two of three gifts | `rules/luck.ts`, `rules/giftbox.ts` |
| 4. Ownership | Your helmet mark, cape and chair number, and a town that grows brighter | `ui/start.ts`, `ui/map.ts` |
| 5. Social influence | Auntie Mei, a crowd that joins your bounce, share cards, challenge links | `world/crowd.ts`, `ui/share.ts`, `core/dare.ts` |
| 6. Scarcity | Never enough luck for every window. Three shouts per barrage | `rules/economy.ts` |
| 7. Curiosity | A fortune stick that always comes true, a golden rocket in every barrage, hidden cats | `ui/prepare.ts`, `rules/barrage.ts` |
| 8. Loss | Carried luck can spill, but only 5% to 15% of it | `rules/luck.ts` |

## The feeling curve

Every loop goes from safe and proud (a calm street, lit windows behind you), through pressure (silence, fuse, rockets, luck that could spill), and quickly back to proud (a cheer, the fire, someone waving). Lit windows never go dark.

## One control at a time

`ui/teacher.ts` shows one short line at a time, only when a route needs it, and never again once the player has done it. Temple Yard needs nothing but running. Red Snow Lane adds the bounce and the shout, the Night Market adds turning. On a phone, the buttons appear in the same order.

At the top, one line always says what to do now (`ui/goal.ts`). Below it, the windows of the next families fill with every hit, so the reason for getting hit is never out of sight.

## Gifts

Nine gifts come from nine families, and most open a new way to play. The first gift on the cloth glows because it suits the route, the second is the newest one, the third is a surprise. Two "press Q" gifts are never offered together, so one button is always enough. Five pairs do more together. The game never explains them in advance.

## What is in a red envelope

Each barrage has one golden rocket. Catch it, and an envelope opens at the next fire. These are the real chances from `src/data/gifts.ts`.

| Chance | Surprise |
| --- | --- |
| 35% | A handful of luck, already banked |
| 20% | One extra shout |
| 15% | Fires out, one coat mended |
| 10% | The visor mended by one step |
| 10% | The map shows where a cat is hiding |
| 5% | The next five bounces all count |
| 5% | A keepsake helmet mark |

An envelope is never empty, never harmful and never the same twice in a row. If a surprise would do nothing, it turns into luck. Nothing can be bought.

## Fair play

- After two falls in the same place, Auntie Mei offers a gift. The player may refuse. Difficulty is never lowered in secret.
- No waiting timers, no daily streaks, no fear of missing out, no payments.

## Still to do

The book asks for a score of 0 to 10 per Core Drive **after play-testing with people**. We have balanced the game with bots, and have not scored it with testers yet. The design targets are Meaning 9, Accomplishment 8, Creativity 8, Ownership 6, Social 6, Scarcity 6, Curiosity 9, Loss 5.
