import { FAMILIES } from "../data/families";
import { drumming } from "../rules/chair";
import { RUN } from "../data/stages";
import type { RouteEvent, RouteState } from "../rules/state";
import { CrowdSound } from "./crowd";
import { strikeDrum } from "./drum";
import { burst, createMixer, tone, type Mixer } from "./mixer";
import { gong, playStep, wakeNotes } from "./music";
import { RocketSound } from "./rocket";

const AHEAD = 0.09;

/** Turns the state and the events of a route into sound. Works, silently, before the first touch wakes the audio. */
export class Sound {
  private mixer: Mixer | null = null;
  private rockets!: RocketSound;
  private crowd!: CrowdSound;
  private half = -1;
  private whistles = 0;
  private hushed = false;
  private levels: [number, number] = [0.7, 0.9];

  /** Browsers allow sound only after a key or a touch. */
  wake(): void {
    if (!this.mixer) {
      if (typeof AudioContext === "undefined") return;
      this.mixer = createMixer();
      this.rockets = new RocketSound(this.mixer);
      this.crowd = new CrowdSound(this.mixer);
      this.mixer.volumes(...this.levels);
    }
    void this.mixer.context.resume();
  }

  volumes(music: number, effects: number): void {
    this.levels = [music, effects];
    this.mixer?.volumes(music, effects);
  }

  pause(on: boolean): void { if (this.mixer) void (on ? this.mixer.context.suspend() : this.mixer.context.resume()); }

  /** Browsers on phones allow sound only when a finger lifts, so every gesture tries again until it works. */
  unlock(): void { if (!this.mixer || this.mixer.context.state === "suspended") this.wake(); }

  /** Ends every lasting sound: the roar, the fire, the breathing and the ringing. */
  start(): void {
    this.half = -1;
    this.hushed = false;
    if (!this.mixer) return;
    this.mixer.hush(false);
    this.mixer.muffle(0);
    this.crowd.update(0, 0, 0, 0, 0);
  }

  /** Small sounds of the menus. */
  click(kind: "tap" | "stamp" | "stick" | "crack" | "paper" = "tap"): void {
    const { mixer } = this;
    if (!mixer) return;
    if (kind === "tap") tone(mixer, mixer.effects, { wave: "triangle", from: 420, to: 300, seconds: 0.07, loud: 0.2 });
    if (kind === "stamp") { tone(mixer, mixer.effects, { wave: "sine", from: 170, to: 55, seconds: 0.2, loud: 0.6 }); burst(mixer, mixer.effects, { seconds: 0.07, loud: 0.3, type: "lowpass", from: 1500, to: 200 }); }
    if (kind === "stick") for (let index = 0; index < 5; index += 1) burst(mixer, mixer.effects, { seconds: 0.04, loud: 0.22, from: 1600 + Math.random() * 1200, q: 5, at: mixer.context.currentTime + index * 0.075 });
    if (kind === "paper") burst(mixer, mixer.effects, { seconds: 0.2, loud: 0.14, type: "highpass", from: 2400, to: 5200, attack: 0.05 });
    if (kind === "crack") { this.rockets.boom(0.5); for (let index = 0; index < 9; index += 1) burst(mixer, mixer.effects, { seconds: 0.05, loud: 0.3, type: "highpass", from: 3000 + Math.random() * 4000, at: mixer.context.currentTime + index * index * 0.012 }); }
  }

  whistle(): void { if (this.mixer) this.rockets.whistle(0.12, 0.8, 0.8); }

  /** One more window has all its light. */
  full(): void {
    const { mixer } = this;
    if (mixer) [0, 4, 7, 12].forEach((step, index) => tone(mixer, mixer.effects, { wave: "triangle", from: 587 * Math.pow(2, step / 12), seconds: 0.5, loud: 0.2, at: mixer.context.currentTime + index * 0.07 }));
  }

  cheer(): void { if (this.mixer) { gong(this.mixer, this.mixer.context.currentTime, 0.2); this.crowd.update(0.6, 1, 0, 0, 0); setTimeout(() => this.crowd.update(0, 0, 0, 0, 0), 4200); } }

  handle(event: RouteEvent, state: RouteState): void {
    const { mixer, rockets } = this;
    if (!mixer) return;
    const { effects } = mixer, now = mixer.context.currentTime;
    switch (event.type) {
      case "hit": if (event.part === "cage") rockets.ting(state.chain, event.front); else rockets.thud(); rockets.pop(); break;
      // A fireball falls with a long howl, and a catch rings higher with every one in a row.
      case "fireball": tone(mixer, effects, { wave: "sawtooth", from: 1250, to: 250, seconds: 1.7, loud: 0.05, attack: 0.5 }); burst(mixer, effects, { seconds: 1.75, loud: 0.13, from: 2600, to: 420, q: 1.6, attack: 1.1 }); break;
      case "landed":
        rockets.boom(event.caught ? 0.75 : 0.32);
        if (event.caught) for (const [index, ratio] of [1, 1.5, 2].entries()) tone(mixer, effects, { wave: "triangle", from: 392 * Math.pow(2, (state.chain - 1) / 2) * ratio, seconds: 0.4, loud: 0.15, at: now + index * 0.045 });
        break;
      case "ground": case "wall": rockets.pop(event.type === "wall" ? 2 : 0.5); break;
      case "bounce":
        if (event.result === "on") { tone(mixer, effects, { wave: "triangle", from: 330 * Math.pow(2, (event.chain - 1) / 2), seconds: 0.12, loud: 0.16 }); burst(mixer, effects, { seconds: 0.09, loud: 0.12, type: "lowpass", from: 700, to: 120, at: now + 0.3 }); }
        else if (event.result !== "free") tone(mixer, effects, { wave: "square", from: 150, to: 92, seconds: 0.16, loud: 0.08 });
        break;
      case "shout": for (const from of [230, 310, 392]) tone(mixer, effects, { wave: "sawtooth", from, to: from * 0.8, seconds: 0.5, loud: 0.09, attack: 0.03 }); burst(mixer, effects, { seconds: 0.5, loud: 0.3, from: 900, to: 1500, q: 1.2, attack: 0.04 }); break;
      case "gold": for (const [index, ratio] of [1, 1.5, 2, 3].entries()) tone(mixer, effects, { wave: "sine", from: 660 * ratio, seconds: 1.4, loud: 0.13, at: now + index * 0.07 }); break;
      case "dud": burst(mixer, effects, { seconds: 1, loud: 0.12, type: "highpass", from: 3600, to: 7000, attack: 0.1 }); break;
      case "pop": rockets.boom(0.35); break;
      case "board": tone(mixer, effects, { wave: "sawtooth", from: 190, to: 95, seconds: 1, loud: 0.09, attack: 0.1 }); break;
      case "boardHit": rockets.boom(0.55); break;
      case "gift": if (event.gift === "belt" && event.useful) rockets.boom(0.9); else if (event.gift === "towel") burst(mixer, effects, { seconds: 0.7, loud: 0.3, type: "highpass", from: 5200, to: 1500 }); else tone(mixer, effects, { wave: "sine", from: 520, to: event.useful ? 780 : 400, seconds: 0.2, loud: 0.16 }); break;
      case "sick": if (event.born) tone(mixer, effects, { wave: "sine", from: 104, to: 98, seconds: 1.4, loud: 0.2, attack: 0.3 }); else burst(mixer, effects, { seconds: 0.6, loud: 0.2, from: 500, to: 2600, q: 2 }); break;
      case "scrap": tone(mixer, effects, { wave: "sine", from: 990, to: 1320, seconds: 0.1, loud: 0.09 }); break;
      case "bank": for (let index = 0; index < 7; index += 1) tone(mixer, effects, { wave: "triangle", from: 392 * Math.pow(2, [0, 3, 5, 7, 10, 12, 15][index]! / 12), seconds: 0.4, loud: 0.12, at: now + index * 0.055 }); break;
      case "window": wakeNotes(mixer, FAMILIES.findIndex((family) => family.id === event.family)); break;
      case "tooPoor": tone(mixer, effects, { wave: "triangle", from: 220, to: 165, seconds: 0.35, loud: 0.16 }); break;
      case "fall": rockets.boom(0.6); tone(mixer, effects, { wave: "sawtooth", from: 220, to: 80, seconds: 0.8, loud: 0.12 }); break;
      case "volunteer": case "help": case "envelope": case "pair": tone(mixer, effects, { wave: "triangle", from: 523, seconds: 0.16, loud: 0.17 }); tone(mixer, effects, { wave: "triangle", from: 784, seconds: 0.34, loud: 0.17, at: now + 0.12 }); break;
      case "cat": tone(mixer, effects, { wave: "sine", from: 620, to: 880, seconds: 0.16, loud: 0.14 }); tone(mixer, effects, { wave: "sine", from: 880, to: 560, seconds: 0.3, loud: 0.12, at: now + 0.15 }); break;
      case "phase":
        if (event.phase === "cheer") gong(mixer, now, 0.22);
        // The first rocket flies alone: one long whistle out of the silence.
        if (event.phase === "barrage" && state.barrage?.part === "lead") { mixer.hush(false); rockets.whistle(0.3, 1.15, 0.75); }
        break;
      default: break;
    }
  }

  /** Called once per picture: drum, music, whistles, voices and hearing. */
  update(state: RouteState, dt: number, fire: number): void {
    const { mixer } = this;
    if (!mixer) return;
    const { clock, phase, barrage, chain, body, stage } = state;
    // After the very last rocket nobody cheers for a while. Everybody looks at the sky.
    const dawn = stage.id === "finale" && state.station === 5 && phase === "cheer", whistling = phase === "barrage" && barrage?.part === "lead", quiet = (!drumming(state) && !whistling) || dawn;
    if (quiet !== this.hushed) { this.hushed = quiet; mixer.hush(quiet); }
    const length = 60 / clock.bpm / 2, half = Math.floor(clock.beat * 2) + 1, wait = half * length - clock.time;
    if (wait < AHEAD && half !== this.half) {
      this.half = half;
      const at = mixer.context.currentTime + wait;
      if (!quiet && !whistling) {
        if (half % 2 === 0) strikeDrum(mixer, half / 2, at, phase === "barrage" ? 1 : 0.6);
        playStep(mixer, half, at, length, stage.id === "night" ? 6 : RUN.indexOf(stage.id), phase === "walk");
      }
    }
    const rate = barrage && phase === "barrage" ? { waveOne: 9, waveTwo: 16, climax: 34, lead: 0, late: 0 }[barrage.part as "waveOne"] ?? 0 : 0;
    this.whistles += rate * dt;
    while (this.whistles >= 1) { this.whistles -= 1; this.rockets.whistle(0.022 + Math.random() * 0.025); this.rockets.pop(rate / 14); }
    this.rockets.update();
    this.crowd.update(phase === "silence" ? 0 : 1, phase === "cheer" ? 1 : phase === "barrage" ? 0.15 + ((chain - 1) / 2) * 0.5 : 0, fire, phase === "silence" || barrage?.waiting ? 1 : 0.12, body.deaf);
    mixer.muffle(body.deaf);
  }
}
