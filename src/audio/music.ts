import { tone, type Mixer } from "./mixer";

/** An original tune on five notes. Each part of the night adds a layer, and the last tower plays them all. */
const SCALE = [0, 3, 5, 7, 10], ROOT = 196;
const LEAD = [0, -1, 2, -1, 3, -1, 2, 1, 0, -1, -1, 1, 2, -1, -1, -1, 4, -1, 3, -1, 2, -1, 3, 2, 1, -1, 0, -1, 0, -1, -1, -1];
const LOW = [0, -1, -1, -1, 3, -1, -1, -1, 1, -1, -1, -1, 2, -1, 0, -1];

const pitch = (step: number, octave: number): number => ROOT * Math.pow(2, octave + SCALE[((step % 5) + 5) % 5]! / 12 + Math.floor(step / 5));

/** Plays the half-beat that starts at `at`. `layers` 0 to 6 is how much of the band has joined. */
export function playStep(mixer: Mixer, half: number, at: number, seconds: number, layers: number, calm: boolean): void {
  const { music } = mixer, low = LOW[half % LOW.length]!, lead = LEAD[half % LEAD.length]!, loud = calm ? 1 : 0.65;
  if (low >= 0) tone(mixer, music, { wave: "triangle", from: pitch(low, -2), seconds: seconds * 3.4, loud: 0.24 * loud, at, attack: 0.012 });
  if (layers >= 1 && lead >= 0 && Math.floor(half / 32) % 2 === 0) {
    // A reed: two slightly different saws with a slow start.
    for (const bend of [0.997, 1.004]) tone(mixer, music, { wave: "sawtooth", from: pitch(lead, 0) * bend, to: pitch(lead, 0) * bend * 0.998, seconds: seconds * 1.9, loud: 0.034 * loud, at, attack: 0.05 });
  }
  if (layers >= 2 && half % 4 === 2) tone(mixer, music, { wave: "sine", from: pitch(LEAD[(half + 5) % 32]! + 2, 1), seconds: 0.5, loud: 0.05 * loud, at, attack: 0.002 });
  if (layers >= 3 && half % 2 === 1) tone(mixer, music, { wave: "square", from: pitch(half % 5, 1), seconds: 0.07, loud: 0.013 * loud, at });
  if (layers >= 4 && lead >= 0 && Math.floor(half / 32) % 2 === 1) for (const part of [0, 2]) tone(mixer, music, { wave: "sawtooth", from: pitch(lead + part, 0), seconds: seconds * 1.7, loud: 0.022 * loud, at, attack: 0.06 });
  if (half % 32 === 0) gong(mixer, at, 0.1 + layers * 0.012);
  if (layers >= 6 && half % 8 === 0) tone(mixer, music, { wave: "sine", from: pitch(0, -1), seconds: seconds * 7, loud: 0.12, at, attack: 0.2 });
}

export function gong(mixer: Mixer, at: number, loud: number): void {
  for (const [ratio, share, seconds] of [[1, 1, 3.6], [1.48, 0.6, 2.6], [2.09, 0.45, 1.9], [2.94, 0.25, 1.2]] as const) tone(mixer, mixer.music, { wave: "sine", from: 98 * ratio, to: 96.5 * ratio, seconds, loud: loud * share, at, attack: 0.02 });
}

/** Three warm notes when something new is built, different each time. */
export function wakeNotes(mixer: Mixer, which: number): void {
  const start = which % 5, way = which % 3 === 0 ? [0, 2, 4] : which % 3 === 1 ? [0, 1, 3] : [0, 3, 5];
  way.forEach((step, index) => {
    const at = mixer.context.currentTime + index * 0.23;
    tone(mixer, mixer.music, { wave: "triangle", from: pitch(start + step, 0), seconds: 1.5, loud: 0.25, at, attack: 0.015 });
    tone(mixer, mixer.music, { wave: "sine", from: pitch(start + step, 1), seconds: 1.1, loud: 0.09, at, attack: 0.02 });
  });
}
