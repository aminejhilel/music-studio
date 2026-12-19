import { SynthConfig, SynthPatch } from '../types/studio';
import { midiToHz } from '../utils/musicTheory';

export const SYNTH_PATCHES: Record<SynthPatch, Omit<SynthConfig, 'volume'>> = {
  lead: {
    patch: 'lead',
    oscType: 'sawtooth',
    cutoffHz: 4200,
    resonance: 4,
    attack: 0.012,
    decay: 0.2,
    sustain: 0.65,
    release: 0.25,
  },
  pad: {
    patch: 'pad',
    oscType: 'triangle',
    cutoffHz: 1800,
    resonance: 1.5,
    attack: 0.28,
    decay: 0.4,
    sustain: 0.8,
    release: 0.7,
  },
  bass808: {
    patch: 'bass808',
    oscType: 'sine',
    cutoffHz: 320,
    resonance: 2.5,
    attack: 0.006,
    decay: 0.35,
    sustain: 0.5,
    release: 0.3,
  },
  pluck: {
    patch: 'pluck',
    oscType: 'square',
    cutoffHz: 3200,
    resonance: 3.0,
    attack: 0.004,
    decay: 0.16,
    sustain: 0.12,
    release: 0.18,
  },
  keys: {
    patch: 'keys',
    oscType: 'triangle',
    cutoffHz: 2600,
    resonance: 1.2,
    attack: 0.008,
    decay: 0.3,
    sustain: 0.55,
    release: 0.35,
  },
};

export function triggerSynthNote(
  ctx: BaseAudioContext,
  dest: AudioNode,
  midiPitch: number,
  startTime: number,
  durationSec: number,
  velocity: number,
  config: SynthConfig
): () => void {
  const freq = midiToHz(midiPitch);
  const vel = Math.max(0.05, Math.min(1, velocity / 127)) * config.volume;

  const osc1 = ctx.createOscillator();
  const osc2 = ctx.createOscillator();
  osc1.type = config.oscType;
  osc2.type = config.patch === 'bass808' ? 'sine' : 'sawtooth';
  osc1.frequency.setValueAtTime(freq, startTime);
  osc2.frequency.setValueAtTime(freq * (config.patch === 'bass808' ? 0.5 : 1.004), startTime);

  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(config.cutoffHz, startTime);
  filter.Q.setValueAtTime(config.resonance, startTime);

  const amp = ctx.createGain();
  const atk = Math.max(0.003, config.attack);
  const dec = Math.max(0.02, config.decay);
  const sus = Math.max(0.001, config.sustain) * vel * 0.45;
  const rel = Math.max(0.03, config.release);

  amp.gain.setValueAtTime(0.0001, startTime);
  amp.gain.linearRampToValueAtTime(vel * 0.5, startTime + atk);
  amp.gain.exponentialRampToValueAtTime(Math.max(0.0001, sus), startTime + atk + dec);

  const stopTime = startTime + durationSec;
  amp.gain.setValueAtTime(Math.max(0.0001, sus), stopTime);
  amp.gain.exponentialRampToValueAtTime(0.0001, stopTime + rel);

  osc1.connect(filter);
  osc2.connect(filter);
  filter.connect(amp);
  amp.connect(dest);

  osc1.start(startTime);
  osc2.start(startTime);
  osc1.stop(stopTime + rel + 0.02);
  osc2.stop(stopTime + rel + 0.02);

  return () => {
    try {
      const now = ctx.currentTime;
      amp.gain.cancelScheduledValues(now);
      amp.gain.setValueAtTime(amp.gain.value, now);
      amp.gain.exponentialRampToValueAtTime(0.0001, now + 0.05);
      osc1.stop(now + 0.06);
      osc2.stop(now + 0.06);
    } catch {}
  };
}
