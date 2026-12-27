import type { Mixer } from "./mixer";

/** Layered noise shaped into voices: a murmur in calm streets, a roar as the chain grows. */
export class CrowdSound {
  private readonly bed: GainNode;
  private readonly roar: GainNode;
  private readonly wall: GainNode;
  private readonly breath: GainNode;
  private readonly hum: GainNode;

  constructor(private readonly mixer: Mixer) {
    this.bed = this.layer([[320, 1.4], [620, 2]], mixer.effects);
    this.roar = this.layer([[480, 0.9], [980, 1.1], [1700, 1.4]], mixer.effects);
    this.wall = this.layer([[210, 0.5], [1400, 0.4], [4200, 0.5]], mixer.effects);
    this.breath = this.layer([[900, 1.6]], mixer.inside);
    this.hum = mixer.context.createGain();
    this.hum.gain.value = 0;
    const ring = mixer.context.createOscillator();
    ring.frequency.value = 5200;
    ring.connect(this.hum).connect(mixer.inside);
    ring.start();
  }

  private layer(bands: [number, number][], out: AudioNode): GainNode {
    const { context, noise } = this.mixer, gain = context.createGain();
    gain.gain.value = 0;
    gain.connect(out);
    for (const [frequency, q] of bands) {
      const source = context.createBufferSource(), filter = context.createBiquadFilter();
      source.buffer = noise; source.loop = true; source.playbackRate.value = 0.7 + Math.random() * 0.5;
      filter.type = "bandpass"; filter.frequency.value = frequency; filter.Q.value = q;
      source.connect(filter).connect(gain);
      source.start(0, Math.random() * 2);
    }
    return gain;
  }

  /** All values 0 to 1. `breathing` is only heard in the silence. */
  update(near: number, cheer: number, fire: number, breathing: number, deaf: number): void {
    const now = this.mixer.context.currentTime, set = (gain: GainNode, value: number, ease = 0.15) => gain.gain.setTargetAtTime(value, now, ease);
    set(this.bed, near * 0.1 * (0.85 + Math.sin(now * 2.3) * 0.15));
    set(this.roar, cheer * 0.3 * (0.8 + Math.sin(now * 5.1) * 0.12 + Math.sin(now * 3.7) * 0.08));
    set(this.wall, fire * fire * 0.3);
    set(this.breath, breathing * Math.pow(Math.max(0, Math.sin(now * 2.1)), 1.6) * 0.17, 0.06);
    set(this.hum, Math.max(0, deaf - 0.35) * 0.018, 0.3);
  }
}
