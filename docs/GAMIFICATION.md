# Motivation design

The game uses all eight Core Drives from Yu-kai Chou's *Actionable Gamification*. We decided how the player should feel first, and chose the feature second.

## The five boxes

| Box | For Hit Me |
| --- | --- |
| Goal | People finish a night and tell others |
| Players | Achievers, explorers, socialisers and competitors |
| Actions we want | Run to the tower, get hit, flash through the devil, choose a power, build, run on |
| Feedback | Numbers that jump out, a ranking that moves, burning cloth, a beam of light, a town that grows brighter |
| Rewards | Powers you use at once, light, projects, the vote |

## Eight Core Drives

| Core Drive | In the game | Where in the code |
| --- | --- | --- |
| 1. Epic meaning | The fire drives sickness out of the town, as in 1885. You take it so that others need not | `ui/story.ts`, `data/town.ts` |
| 2. Accomplishment | Eight levels, a body that visibly grows, eight dots on the way to the most powerful person in town, the title of mayor | `world/hero.ts`, `ui/hud.ts` |
| 3. Creativity and feedback | Eight powers to combine with flash, bounce, bike and streets. Every hit answers within one picture | `rules/runner.ts`, `world/heroGear.ts` |
| 4. Ownership | A town you pay for and see change, and a statue of yourself | `ui/build.ts`, `world/town/harbour.ts` |
| 5. Social influence | Seven rivals with names, the vote, a card to show a friend | `rules/rivals.ts`, `ui/end.ts`, `ui/share.ts` |
| 6. Scarcity | Light never pays for everything at once. A power needs 15 seconds | `rules/night.ts` |
| 7. Curiosity | What is in the next tower? What will the power look like on me? | `ui/start.ts`, `world/devilView.ts` |
| 8. Loss | A rival passes you while you wait. A row of hits runs out | `ui/hud.ts` |

Drives 6 to 8 are the pushy ones, so they stay small: nothing earned is ever taken away, there is no daily timer, and nothing is for sale.

## The feeling curve

Every tower goes from open and free (a run through town), through pressure (countdown, rockets, a devil), to pride (a power, a brighter street). The towers get louder, but there are always a quiet race and a quiet choice between two of them.

## One control at a time

`ui/teacher.ts` shows one short line at a time, only when it is needed, and never again once the player has done it: running first, then looking, sprinting, catching, bouncing, flashing, and a power once there is one. At the top, one line always says what to do now.

## Fair by design

- **Losing costs time and nothing else.** A tower that was not beaten fires again.
- **Rivals play by the same rules.** They use the same running, the same rockets and the same powers. The only difference is that they read the field less well.
- **Strength follows skill, not chance.** The share of hits decides it, and the numbers are printed in [Game design](GAME_DESIGN.md).
