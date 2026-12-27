# Game design

**The hook, which every decision protects:** every other game teaches you to dodge. Here, getting hit is what makes you strong.

You are one runner among eight on the night of the rocket towers. Eight devils of sickness sleep in eight towers. Fire wakes them, and fire beats them, but only if it goes through you.

## One tower

| Part | Seconds | What happens |
| --- | --- | --- |
| Race | 22 to 38 | A beam of light calls. The first rockets already hunt through the streets. Whoever is there early waits only 3 seconds |
| Fire | 24 to 38 | The tower fires in waves of 5 seconds with a short breath between them |
| Count | 3 | Enough hits here? Then the devil wakes. If not, the tower loads again and nothing is lost |
| Fight | up to 48 | Every hit charges you, up to 40. A flash through the devil lets the whole charge go. If time runs out, it slips back into the tower and keeps its wounds |
| Gift | 6 | You take its power, in one of three strengths |
| Build | open | Spend light on the town, or save it |

## Towers

| | Square | Hits to wake it | Devil | Life | Power |
| --- | --- | --- | --- | --- | --- |
| 1 | Temple Yard | 12 | Frost Fever | 8 | **Blue Thunder** pulls every rocket near you |
| 2 | Night Market | 18 | The Howler | 12 | **Storm Orb** sucks in the rockets of the whole square |
| 3 | Willow Park | 24 | Mirebloom | 15 | **Healing Light** closes burns and turns them into hits |
| 4 | Hill Station | 30 | Red Ague | 18 | **Red Thunder** makes you half as fast again |
| 5 | School Field | 34 | Nightmaw | 22 | **Devil Blade** counts every hit twice |
| 6 | Cinema Square | 40 | Cinderwing | 25 | **Phoenix Cloak** catches rockets far around you, and glides |
| 7 | Old Harbour | 44 | The Hourless | 28 | **Time Seal** stops every rocket in the air |
| 8 | Town Hall | 48 | The Pale King | 36 | **Crown of Fire** does everything at once |

**Strength.** 1.6 times the needed hits gives strength II, 2.4 times gives strength III. Each step makes a power last 30% longer. Powers are ready again after 15 seconds.

## Rockets

| Kind | How it moves | How to catch it |
| --- | --- | --- |
| Lob | High arc. A ring on the ground closes until it lands | Stand in the ring |
| Dart | Glows for a moment, then flies flat over the square | Step into its line, or jump on time |
| Hunter | Turns after the nearest runner | Let it come |
| Street rocket | Runs along the streets and picks its corners | Turn round and meet it |

Hits in quick succession form a row. Each one adds 0.1 to the light you get, up to three times as much.

## Moving

Running, sprinting (costs breath), jumping, bouncing (jump again within 0.22 seconds of landing, twice), flashing (a dash of 0.2 seconds, after which the world is slow for almost a second, but you are not) and riding a bike. Walls, cars, trees, lamps and benches stop everyone, you and the rivals alike.

## Rivals

Kito, Mara, Bram, Suli, Odo, Nell and Finn. Each has a jogging speed, a sprint, a skill (how well they read a landing ring) and a nerve (how close they stand to the tower). Every one of them values streets differently, so they spread out over the town instead of running in a line. From the first tower on, they win powers as well.

## Light, town and mayor

Every hit gives light. Eight projects cost 25 to 220 light. Each one changes the town for good and brings votes. At the end, votes are hits plus projects. If you win, you are mayor. Either way the town and your powers stay for one more night.

## What we left out on purpose

- **No health bar and no death.** Burnt cloth, cracked glass and soot show how much you took. That is the score, not a punishment.
- **No fighting between runners.** They race, and that is enough.
- **Nothing from other people's stories.** The powers follow old ideas such as thunder, wind, wings and time. Every shape, name and sign is our own.

## Numbers

Every number on this page lives in [`src/data/town.ts`](../src/data/town.ts).
