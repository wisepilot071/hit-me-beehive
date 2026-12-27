import { burst, tone, type Mixer } from "./mixer";

const WHISTLES = 24, POPS = 26;

/** Whistles, pops and the bright ting of a hit. Many at once are grouped, so the sound stays clear and cheap. */
export class RocketSound {
  private readonly whistles: number[] = [];
  private pops = 0;
  private lastPop = 0;

  constructor(private readonly mixer: Mixer) {}

  whistle(loud = 0.05, seconds = 0.5 + Math.random() * 0.35, high = 1): void {
    const { context, effects } = this.mixer, now = context.currentTime;
    while (this.whistles.length > 0 && this.whistles[0]! < now) this.whistles.shift();
    if (this.whistles.length >= WHISTLES) return;
    this.whistles.push(now + seconds);
    const from = (900 + Math.random() * 900) * high;
    tone(this.mixer, effects, { wave: "sawtooth", from, to: from * (1.7 + Math.random() * 0.9), seconds, loud: loud * 0.5, attack: 0.03 });
    burst(this.mixer, effects, { seconds, loud, from: from * 1.6, to: from * 3.4, q: 7, attack: 0.03 });
  }

  /** Collects pops and plays them as crackle. */
  pop(count = 1): void { this.pops = Math.min(POPS, this.pops + count); }

  update(): void {
    const now = this.mixer.context.currentTime;
    if (this.pops < 1 || now - this.lastPop < 0.05) return;
    this.lastPop = now;
    const together = Math.min(6, Math.ceil(this.pops / 3));
    for (let index = 0; index < together; index += 1) burst(this.mixer, this.mixer.effects, { seconds: 0.025 + Math.random() * 0.06, loud: 0.1 + Math.random() * 0.17, from: 700 + Math.random() * 3600, q: 0.8, at: now + Math.random() * 0.05 });
    this.pops = Math.max(0, this.pops - together * 2);
  }

  /** The pitch climbs with the chain. */
  ting(chain: number, front: boolean): void {
    const pitch = 880 * Math.pow(2, (Math.round((chain - 1) * 6) + [0, 3, 5, 7, 10][Math.floor(Math.random() * 5)]!) / 12);
    tone(this.mixer, this.mixer.effects, { wave: "sine", from: pitch * (front ? 1 : 0.5), seconds: 0.22, loud: 0.055, attack: 0.001 });
    tone(this.mixer, this.mixer.effects, { wave: "sine", from: pitch * 2.76, seconds: 0.09, loud: 0.028, attack: 0.001 });
  }

  thud(): void { burst(this.mixer, this.mixer.effects, { seconds: 0.09, loud: 0.2, type: "lowpass", from: 900, to: 160 }); }

  boom(loud = 0.7): void {
    tone(this.mixer, this.mixer.effects, { wave: "sine", from: 110, to: 30, seconds: 0.7, loud });
    burst(this.mixer, this.mixer.effects, { seconds: 0.55, loud: loud * 0.6, type: "lowpass", from: 3200, to: 120 });
  }
}
