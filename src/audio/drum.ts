import { burst, tone, type Mixer } from "./mixer";

/** Bao's drum. Low notes drop in pitch, and the first beat of four is the heavy one. */
export function strikeDrum(mixer: Mixer, beat: number, at: number, loud = 1): void {
  const heavy = beat % 4 === 0;
  tone(mixer, mixer.effects, { wave: "sine", from: heavy ? 150 : 132, to: heavy ? 44 : 56, seconds: heavy ? 0.42 : 0.28, loud: (heavy ? 0.95 : 0.7) * loud, at });
  burst(mixer, mixer.effects, { seconds: 0.06, loud: 0.32 * loud, type: "lowpass", from: 1700, to: 300, at });
  if (heavy) tone(mixer, mixer.effects, { wave: "triangle", from: 96, to: 58, seconds: 0.5, loud: 0.22 * loud, at });
}
