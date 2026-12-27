/** The sound desk: everything runs through the hearing filter and a limiter. All sound is made in code. */
export interface Mixer {
  readonly context: AudioContext;
  /** Sounds of the street. Loud barrages muffle them. */
  readonly effects: GainNode;
  readonly music: GainNode;
  /** Sounds inside the head: breathing, heartbeat, ringing. Never muffled. */
  readonly inside: GainNode;
  readonly noise: AudioBuffer;
  volumes(music: number, effects: number): void;
  /** 0 hears everything, 1 hears only a dull rumble. */
  muffle(share: number): void;
  /** A real silence: fades everything except the inside. */
  hush(on: boolean): void;
}

export function createMixer(): Mixer {
  const context = new AudioContext({ latencyHint: "interactive" });
  const limiter = context.createDynamicsCompressor(), filter = context.createBiquadFilter(), world = context.createGain(), effects = context.createGain(), music = context.createGain(), inside = context.createGain();
  limiter.threshold.value = -14; limiter.knee.value = 6; limiter.ratio.value = 14; limiter.attack.value = 0.002; limiter.release.value = 0.16;
  filter.type = "lowpass"; filter.frequency.value = 18000; filter.Q.value = 0.4;
  effects.connect(filter); music.connect(filter); filter.connect(world); world.connect(limiter); inside.connect(limiter); limiter.connect(context.destination);
  const noise = context.createBuffer(1, context.sampleRate * 2, context.sampleRate), samples = noise.getChannelData(0);
  for (let index = 0; index < samples.length; index += 1) samples[index] = Math.random() * 2 - 1;
  return {
    context, effects, music, inside, noise,
    volumes(musicLevel, effectLevel) {
      music.gain.setTargetAtTime(musicLevel * 0.62, context.currentTime, 0.05);
      effects.gain.setTargetAtTime(effectLevel * 0.85, context.currentTime, 0.05);
      inside.gain.setTargetAtTime(effectLevel * 0.85, context.currentTime, 0.05);
    },
    muffle(share) { filter.frequency.setTargetAtTime(18000 * Math.pow(700 / 18000, Math.min(1, share)), context.currentTime, 0.12); },
    hush(on) { world.gain.cancelScheduledValues(context.currentTime); world.gain.setTargetAtTime(on ? 0.0001 : 1, context.currentTime, on ? 0.09 : 0.03); },
  };
}

export interface Tone { wave: OscillatorType; from: number; to?: number; seconds: number; loud: number; attack?: number; at?: number }

export function tone(mixer: Mixer, out: AudioNode, { wave, from, to = from, seconds, loud, attack = 0.004, at = 0 }: Tone): void {
  const { context } = mixer, start = Math.max(context.currentTime, at), source = context.createOscillator(), gain = context.createGain();
  source.type = wave;
  source.frequency.setValueAtTime(from, start);
  if (to !== from) source.frequency.exponentialRampToValueAtTime(Math.max(1, to), start + seconds);
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.linearRampToValueAtTime(loud, start + attack);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + seconds);
  source.connect(gain).connect(out);
  source.start(start);
  source.stop(start + seconds + 0.02);
}

export interface Burst { seconds: number; loud: number; type?: BiquadFilterType; from: number; to?: number; q?: number; at?: number; attack?: number }

/** A burst of filtered noise. */
export function burst(mixer: Mixer, out: AudioNode, { seconds, loud, type = "bandpass", from, to = from, q = 1, at = 0, attack = 0.002 }: Burst): void {
  const { context } = mixer, start = Math.max(context.currentTime, at), source = context.createBufferSource(), filter = context.createBiquadFilter(), gain = context.createGain();
  source.buffer = mixer.noise;
  source.loop = true;
  filter.type = type;
  filter.Q.value = q;
  filter.frequency.setValueAtTime(from, start);
  if (to !== from) filter.frequency.exponentialRampToValueAtTime(Math.max(20, to), start + seconds);
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.linearRampToValueAtTime(loud, start + attack);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + seconds);
  source.connect(filter).connect(gain).connect(out);
  source.start(start, Math.random());
  source.stop(start + seconds + 0.02);
}
