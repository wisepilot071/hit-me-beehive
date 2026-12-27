import { BOLT } from "../rules/bolts";
import type { Night, NightEvent } from "../rules/night";
import { CrowdSound } from "./crowd";
import { strikeDrum } from "./drum";
import { burst, createMixer, tone, type Mixer } from "./mixer";
import { gong, playStep, wakeNotes } from "./music";
import { RocketSound } from "./rocket";

const AHEAD = 0.09;

/** Turns the state and the events of a night into sound. Works, silently, before the first touch wakes the audio. */
export class Sound {
  private mixer: Mixer | null = null;
  private rockets!: RocketSound;
  private crowd!: CrowdSound;
  private half = -1;
  private beat = 0;
  private whistles = 0;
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

  volumes(music: number, effects: number): void { this.levels = [music, effects]; this.mixer?.volumes(music, effects); }
  pause(on: boolean): void { if (this.mixer) void (on ? this.mixer.context.suspend() : this.mixer.context.resume()); }
  /** Browsers on phones allow sound only when a finger lifts, so every gesture tries again until it works. */
  unlock(): void { if (!this.mixer || this.mixer.context.state === "suspended") this.wake(); }
  /** Ends every lasting sound. */
  start(): void { this.half = -1; if (!this.mixer) return; this.mixer.hush(false); this.mixer.muffle(0); this.crowd.update(0, 0, 0, 0, 0); }

  /** Small sounds of the menus. */
  click(kind: "tap" | "stamp" | "crack" | "paper" = "tap"): void {
    const { mixer } = this;
    if (!mixer) return;
    if (kind === "tap") tone(mixer, mixer.effects, { wave: "triangle", from: 420, to: 300, seconds: 0.07, loud: 0.2 });
    if (kind === "stamp") { tone(mixer, mixer.effects, { wave: "sine", from: 170, to: 55, seconds: 0.2, loud: 0.6 }); burst(mixer, mixer.effects, { seconds: 0.07, loud: 0.3, type: "lowpass", from: 1500, to: 200 }); }
    if (kind === "paper") burst(mixer, mixer.effects, { seconds: 0.2, loud: 0.14, type: "highpass", from: 2400, to: 5200, attack: 0.05 });
    if (kind === "crack") { this.rockets.boom(0.5); for (let index = 0; index < 9; index += 1) burst(mixer, mixer.effects, { seconds: 0.05, loud: 0.3, type: "highpass", from: 3000 + Math.random() * 4000, at: mixer.context.currentTime + index * index * 0.012 }); }
  }

  whistle(): void { if (this.mixer) this.rockets.whistle(0.12, 0.8, 0.8); }
  cheer(): void { if (this.mixer) { gong(this.mixer, this.mixer.context.currentTime, 0.2); this.crowd.update(0.6, 1, 0, 0, 0); setTimeout(() => this.crowd.update(0, 0, 0, 0, 0), 4200); } }

  private run(steps: readonly number[], from: number, gap: number, loud: number, wave: OscillatorType = "triangle"): void {
    const { mixer } = this;
    if (mixer) steps.forEach((step, index) => tone(mixer, mixer.effects, { wave, from: from * Math.pow(2, step / 12), seconds: 0.45, loud, at: mixer.context.currentTime + index * gap }));
  }

  handle(event: NightEvent, night: Night): void {
    const { mixer, rockets } = this;
    if (!mixer) return;
    const { effects } = mixer, { player } = night;
    switch (event.type) {
      case "hit":
        if (event.runner.id !== 0) { rockets.pop(0.6); break; }
        rockets.ting(player.combo, true); rockets.thud(); rockets.pop(2);
        if (event.kind === BOLT.roamer) { rockets.boom(0.55); this.run([0, 7, 12], 392, 0.05, 0.14); }
        break;
      case "boom": rockets.pop(1); break;
      case "jump": if (event.runner.id === 0) tone(mixer, effects, { wave: "triangle", from: 260 + player.bounces * 90, to: 520 + player.bounces * 150, seconds: 0.13, loud: 0.14 }); break;
      case "land": if (event.runner.id === 0) burst(mixer, effects, { seconds: 0.09, loud: 0.14, type: "lowpass", from: 700, to: 120 }); break;
      case "flash": if (event.runner.id === 0) { burst(mixer, effects, { seconds: 0.34, loud: 0.4, type: "bandpass", from: 5200, to: 600, q: 1.4 }); tone(mixer, effects, { wave: "sawtooth", from: 1500, to: 180, seconds: 0.26, loud: 0.09 }); } break;
      case "ride": if (event.runner.id === 0) tone(mixer, effects, { wave: "sawtooth", from: event.on ? 70 : 130, to: event.on ? 150 : 60, seconds: 0.5, loud: 0.12 }); break;
      case "power": if (event.runner.id === 0) this.surge(event.power); break;
      case "strike": rockets.boom(0.85); burst(mixer, effects, { seconds: 0.3, loud: 0.45, type: "highpass", from: 6200, to: 1800 }); tone(mixer, effects, { wave: "square", from: 980, to: 120, seconds: 0.4, loud: 0.1 }); break;
      case "fallen": rockets.boom(1); this.run([0, 4, 7, 12, 16, 19, 24], 294, 0.08, 0.15); this.crowd.update(0.8, 1, 0, 0, 0); break;
      case "gift": gong(mixer, mixer.context.currentTime, 0.24); this.run([0, 5, 12, 17], 330, 0.22, 0.15, "sine"); break;
      case "built": wakeNotes(mixer, night.projects.length); this.run([0, 4, 7, 12], 523, 0.06, 0.12); break;
      case "phase":
        if (event.phase === "fire") rockets.whistle(0.3, 1.1, 0.75);
        if (event.phase === "race") this.run([12, 7, 12], 392, 0.14, 0.13);
        if (event.phase === "wake") { tone(mixer, effects, { wave: "sawtooth", from: 46, to: 110, seconds: 2.6, loud: 0.3, attack: 1.2 }); burst(mixer, effects, { seconds: 2.4, loud: 0.3, type: "lowpass", from: 200, to: 1300, attack: 1.4 }); }
        if (event.phase === "tally") gong(mixer, mixer.context.currentTime, 0.18);
        break;
      default: break;
    }
  }

  /** Every power has its own voice. */
  private surge(power: string): void {
    const mixer = this.mixer!, { effects } = mixer, now = mixer.context.currentTime;
    if (power === "thunder" || power === "rush" || power === "crown") for (let crack = 0; crack < 9; crack += 1) burst(mixer, effects, { seconds: 0.09, loud: 0.3, type: "highpass", from: 2200 + Math.random() * 5000, at: now + crack * 0.045 });
    if (power === "orb") tone(mixer, effects, { wave: "sine", from: 160, to: 900, seconds: 1.3, loud: 0.22, attack: 0.3 });
    if (power === "heal") this.run([0, 4, 7, 11, 14], 440, 0.1, 0.13, "sine");
    if (power === "devil") { tone(mixer, effects, { wave: "sawtooth", from: 90, to: 38, seconds: 1.2, loud: 0.3 }); this.rockets.boom(0.7); }
    if (power === "phoenix") burst(mixer, effects, { seconds: 1.2, loud: 0.4, type: "bandpass", from: 400, to: 2400, q: 0.8, attack: 0.25 });
    if (power === "still") { this.run([12, 7, 3, 0], 523, 0.12, 0.14, "sine"); mixer.muffle(0.6); setTimeout(() => mixer.muffle(0), 3400); }
  }

  /** Called once per picture: drum, music, whistles and voices. */
  update(night: Night, dt: number, fire: number): void {
    const { mixer } = this;
    if (!mixer) return;
    const { phase, tower } = night, hot = phase === "fire" || phase === "devil", pace = hot ? 138 : phase === "race" ? 124 : 96, length = 60 / pace / 2;
    this.beat += dt * (pace / 60);
    const half = Math.floor(this.beat * 2) + 1, wait = (half - this.beat * 2) * length;
    if (wait < AHEAD && half !== this.half) {
      this.half = half;
      const at = mixer.context.currentTime + wait;
      if (half % 2 === 0) strikeDrum(mixer, half / 2, at, hot ? 0.9 : phase === "race" ? 0.6 : 0.3);
      playStep(mixer, half, at, length, Math.min(6, 1 + tower), phase === "build");
    }
    const rate = phase === "fire" ? 8 + tower * 2 : phase === "devil" ? 5 : 0;
    this.whistles += rate * dt;
    while (this.whistles >= 1) { this.whistles -= 1; this.rockets.whistle(0.022 + Math.random() * 0.025); this.rockets.pop(rate / 14); }
    this.rockets.update();
    this.crowd.update(0.7, phase === "gift" || phase === "crowned" ? 1 : hot ? 0.3 : 0.06, fire, 0, 0);
  }
}
