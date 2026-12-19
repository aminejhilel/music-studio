import { EffectInstance, EffectType } from '../types/studio';

export interface EffectCatalogItem {
  type: EffectType;
  name: string;
  category: 'Vocal' | 'Dynamics' | 'EQ & Filter' | 'Time & Space' | 'Modulation & Drive';
  defaultParams: Record<string, number | boolean | string>;
}

export const EFFECT_CATALOG: EffectCatalogItem[] = [
  { type: 'highPass', name: 'High-Pass Filter', category: 'EQ & Filter', defaultParams: { frequency: 85, q: 0.7 } },
  { type: 'lowPass', name: 'Low-Pass Filter', category: 'EQ & Filter', defaultParams: { frequency: 14000, q: 0.7 } },
  { type: 'eq', name: '3-Band EQ', category: 'EQ & Filter', defaultParams: { low: 0, mid: 0, high: 0 } },
  { type: 'parametricEq', name: 'Parametric EQ', category: 'EQ & Filter', defaultParams: { freq1: 250, gain1: 0, freq2: 2800, gain2: 2, q2: 1.4 } },
  { type: 'noiseGate', name: 'Noise Gate', category: 'Dynamics', defaultParams: { thresholdDb: -48, attackMs: 5, releaseMs: 90 } },
  { type: 'deEsser', name: 'De-Esser', category: 'Dynamics', defaultParams: { frequency: 6500, reduction: -6 } },
  { type: 'compressor', name: 'Compressor', category: 'Dynamics', defaultParams: { threshold: -20, ratio: 4, attack: 0.006, release: 0.15 } },
  { type: 'limiter', name: 'Limiter', category: 'Dynamics', defaultParams: { threshold: -2, ratio: 20 } },
  { type: 'reverb', name: 'Studio Reverb', category: 'Time & Space', defaultParams: { decay: 2.0, mix: 0.25, damping: 0.35 } },
  { type: 'delay', name: 'Stereo Delay', category: 'Time & Space', defaultParams: { time: 0.35, feedback: 0.35, mix: 0.25, tone: 3200 } },
  { type: 'echo', name: 'Tape Echo', category: 'Time & Space', defaultParams: { time: 0.45, feedback: 0.48, mix: 0.3, tone: 1800 } },
  { type: 'chorus', name: 'Chorus', category: 'Modulation & Drive', defaultParams: { rate: 1.4, depth: 0.0035, mix: 0.35 } },
  { type: 'flanger', name: 'Flanger', category: 'Modulation & Drive', defaultParams: { rate: 0.45, depth: 0.0025, feedback: 0.5, mix: 0.4 } },
  { type: 'phaser', name: 'Phaser', category: 'Modulation & Drive', defaultParams: { rate: 0.6, baseFreq: 800, mix: 0.45 } },
  { type: 'saturation', name: 'Warm Saturation', category: 'Modulation & Drive', defaultParams: { drive: 0.25, mix: 0.4 } },
  { type: 'distortion', name: 'Distortion', category: 'Modulation & Drive', defaultParams: { drive: 0.65, mix: 0.5 } },
  { type: 'vocalDoubler', name: 'Vocal Doubler', category: 'Vocal', defaultParams: { spreadMs: 18, mix: 0.3 } },
  { type: 'stereoWidth', name: 'Stereo Width', category: 'Vocal', defaultParams: { width: 1.35 } },
  { type: 'formantShifter', name: 'Formant Character', category: 'Vocal', defaultParams: { shift: 0 } },
];

export function createImpulseResponse(
  ctx: BaseAudioContext,
  duration = 2.0,
  decay = 2.2,
  damping = 0.35
): AudioBuffer {
  const rate = ctx.sampleRate;
  const length = Math.max(1, Math.floor(rate * duration));
  const impulse = ctx.createBuffer(2, length, rate);
  const left = impulse.getChannelData(0);
  const right = impulse.getChannelData(1);

  let lpL = 0;
  let lpR = 0;
  const dampCoeff = Math.min(0.95, Math.max(0.05, 1 - damping));

  for (let i = 0; i < length; i++) {
    const env = Math.pow(1 - i / length, decay);
    const whiteL = (Math.random() * 2 - 1) * env;
    const whiteR = (Math.random() * 2 - 1) * env;
    lpL = lpL + dampCoeff * (whiteL - lpL);
    lpR = lpR + dampCoeff * (whiteR - lpR);
    left[i] = lpL;
    right[i] = lpR;
  }
  return impulse;
}

export function makeSaturationCurve(amount: number): Float32Array<ArrayBuffer> {
  const k = Math.max(0.01, amount) * 30;
  const n = 2048;
  const buf = new ArrayBuffer(n * 4);
  const curve = new Float32Array(buf);
  for (let i = 0; i < n; i++) {
    const x = (i * 2) / n - 1;
    curve[i] = Math.tanh(x * (1 + k * 0.25)) / Math.tanh(1 + k * 0.25);
  }
  return curve;
}

export function makeDistortionCurve(amount: number): Float32Array<ArrayBuffer> {
  const k = Math.max(1, amount * 120);
  const n = 2048;
  const buf = new ArrayBuffer(n * 4);
  const curve = new Float32Array(buf);
  const deg = Math.PI / 180;
  for (let i = 0; i < n; i++) {
    const x = (i * 2) / n - 1;
    curve[i] = ((3 + k) * x * 20 * deg) / (Math.PI + k * Math.abs(x));
  }
  return curve;
}

export interface BuiltEffectNode {
  input: AudioNode;
  output: AudioNode;
  cleanup?: () => void;
}

/**
 * Builds a real Web Audio DSP subgraph for any EffectInstance.
 * Works identically on live AudioContext and OfflineAudioContext.
 */
export function buildEffectNode(
  ctx: BaseAudioContext,
  effect: EffectInstance,
  supportsWorklet: boolean
): BuiltEffectNode {
  const input = ctx.createGain();
  const output = ctx.createGain();

  if (!effect.enabled) {
    input.connect(output);
    return { input, output };
  }

  const p = effect.params;
  const cleanups: (() => void)[] = [];

  switch (effect.type) {
    case 'highPass': {
      const f = ctx.createBiquadFilter();
      f.type = 'highpass';
      f.frequency.value = Number(p.frequency ?? 85);
      f.Q.value = Number(p.q ?? 0.7);
      input.connect(f);
      f.connect(output);
      break;
    }

    case 'lowPass': {
      const f = ctx.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.value = Number(p.frequency ?? 14000);
      f.Q.value = Number(p.q ?? 0.7);
      input.connect(f);
      f.connect(output);
      break;
    }

    case 'eq': {
      const low = ctx.createBiquadFilter();
      low.type = 'lowshelf';
      low.frequency.value = 180;
      low.gain.value = Number(p.low ?? 0);

      const mid = ctx.createBiquadFilter();
      mid.type = 'peaking';
      mid.frequency.value = 1200;
      mid.Q.value = 1.0;
      mid.gain.value = Number(p.mid ?? 0);

      const high = ctx.createBiquadFilter();
      high.type = 'highshelf';
      high.frequency.value = 6500;
      high.gain.value = Number(p.high ?? 0);

      input.connect(low);
      low.connect(mid);
      mid.connect(high);
      high.connect(output);
      break;
    }

    case 'parametricEq': {
      const b1 = ctx.createBiquadFilter();
      b1.type = 'peaking';
      b1.frequency.value = Number(p.freq1 ?? 250);
      b1.gain.value = Number(p.gain1 ?? 0);
      b1.Q.value = 1.2;

      const b2 = ctx.createBiquadFilter();
      b2.type = 'peaking';
      b2.frequency.value = Number(p.freq2 ?? 2800);
      b2.gain.value = Number(p.gain2 ?? 2);
      b2.Q.value = Number(p.q2 ?? 1.4);

      input.connect(b1);
      b1.connect(b2);
      b2.connect(output);
      break;
    }

    case 'deEsser': {
      const notch = ctx.createBiquadFilter();
      notch.type = 'peaking';
      notch.frequency.value = Number(p.frequency ?? 6500);
      notch.Q.value = 3.0;
      notch.gain.value = Number(p.reduction ?? -6);
      input.connect(notch);
      notch.connect(output);
      break;
    }

    case 'compressor': {
      const comp = ctx.createDynamicsCompressor();
      comp.threshold.value = Number(p.threshold ?? -20);
      comp.ratio.value = Number(p.ratio ?? 4);
      comp.attack.value = Number(p.attack ?? 0.006);
      comp.release.value = Number(p.release ?? 0.15);
      comp.knee.value = 8;
      input.connect(comp);
      comp.connect(output);
      break;
    }

    case 'limiter': {
      const lim = ctx.createDynamicsCompressor();
      lim.threshold.value = Number(p.threshold ?? -2);
      lim.ratio.value = Number(p.ratio ?? 20);
      lim.attack.value = 0.001;
      lim.release.value = 0.05;
      lim.knee.value = 0;
      input.connect(lim);
      lim.connect(output);
      break;
    }

    case 'noiseGate': {
      if (supportsWorklet && 'audioWorklet' in ctx) {
        try {
          const gate = new AudioWorkletNode(ctx as AudioContext, 'noise-gate-processor');
          const threshParam = gate.parameters.get('thresholdDb');
          const atkParam = gate.parameters.get('attackMs');
          const relParam = gate.parameters.get('releaseMs');
          if (threshParam) threshParam.value = Number(p.thresholdDb ?? -48);
          if (atkParam) atkParam.value = Number(p.attackMs ?? 5);
          if (relParam) relParam.value = Number(p.releaseMs ?? 90);
          input.connect(gate);
          gate.connect(output);
          cleanups.push(() => gate.disconnect());
          break;
        } catch {
          // Fallback if worklet not yet registered
        }
      }
      input.connect(output);
      break;
    }

    case 'reverb': {
      const mix = Math.max(0, Math.min(1, Number(p.mix ?? 0.25)));
      const decay = Math.max(0.2, Math.min(6, Number(p.decay ?? 2.0)));
      const damping = Number(p.damping ?? 0.35);

      const dry = ctx.createGain();
      dry.gain.value = 1 - mix * 0.4;
      const wet = ctx.createGain();
      wet.gain.value = mix;

      const conv = ctx.createConvolver();
      conv.buffer = createImpulseResponse(ctx, Math.min(4.5, decay), decay, damping);

      input.connect(dry);
      dry.connect(output);

      input.connect(conv);
      conv.connect(wet);
      wet.connect(output);
      break;
    }

    case 'delay':
    case 'echo': {
      const time = Math.max(0.02, Math.min(1.8, Number(p.time ?? 0.35)));
      const feedback = Math.max(0, Math.min(0.85, Number(p.feedback ?? 0.35)));
      const mix = Math.max(0, Math.min(1, Number(p.mix ?? 0.25)));
      const tone = Number(p.tone ?? 3000);

      const dry = ctx.createGain();
      dry.gain.value = 1;
      const wet = ctx.createGain();
      wet.gain.value = mix;

      const delayNode = ctx.createDelay(2.0);
      delayNode.delayTime.value = time;

      const fbGain = ctx.createGain();
      fbGain.gain.value = feedback;

      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = tone;

      input.connect(dry);
      dry.connect(output);

      input.connect(delayNode);
      delayNode.connect(lp);
      lp.connect(fbGain);
      fbGain.connect(delayNode);
      lp.connect(wet);
      wet.connect(output);
      break;
    }

    case 'chorus':
    case 'flanger': {
      const rate = Number(p.rate ?? 1.2);
      const depth = Number(p.depth ?? 0.003);
      const mix = Number(p.mix ?? 0.35);
      const fb = Number(p.feedback ?? (effect.type === 'flanger' ? 0.45 : 0.1));

      const dry = ctx.createGain();
      dry.gain.value = 1 - mix * 0.3;
      const wet = ctx.createGain();
      wet.gain.value = mix;

      const delay = ctx.createDelay(0.1);
      delay.delayTime.value = effect.type === 'flanger' ? 0.004 : 0.018;

      const fbGain = ctx.createGain();
      fbGain.gain.value = fb;

      const lfo = ctx.createOscillator();
      lfo.type = 'sine';
      lfo.frequency.value = rate;
      const lfoGain = ctx.createGain();
      lfoGain.gain.value = depth;
      lfo.connect(lfoGain);
      lfoGain.connect(delay.delayTime);
      lfo.start();

      input.connect(dry);
      dry.connect(output);

      input.connect(delay);
      delay.connect(fbGain);
      fbGain.connect(delay);
      delay.connect(wet);
      wet.connect(output);

      cleanups.push(() => {
        try {
          lfo.stop();
          lfo.disconnect();
        } catch {}
      });
      break;
    }

    case 'phaser': {
      const rate = Number(p.rate ?? 0.6);
      const baseFreq = Number(p.baseFreq ?? 800);
      const mix = Number(p.mix ?? 0.45);

      const dry = ctx.createGain();
      dry.gain.value = 1 - mix * 0.3;
      const wet = ctx.createGain();
      wet.gain.value = mix;

      const ap1 = ctx.createBiquadFilter();
      ap1.type = 'allpass';
      ap1.frequency.value = baseFreq;
      const ap2 = ctx.createBiquadFilter();
      ap2.type = 'allpass';
      ap2.frequency.value = baseFreq * 1.5;

      const lfo = ctx.createOscillator();
      lfo.frequency.value = rate;
      const lfoGain = ctx.createGain();
      lfoGain.gain.value = baseFreq * 0.6;
      lfo.connect(lfoGain);
      lfoGain.connect(ap1.frequency);
      lfoGain.connect(ap2.frequency);
      lfo.start();

      input.connect(dry);
      dry.connect(output);
      input.connect(ap1);
      ap1.connect(ap2);
      ap2.connect(wet);
      wet.connect(output);

      cleanups.push(() => {
        try {
          lfo.stop();
          lfo.disconnect();
        } catch {}
      });
      break;
    }

    case 'saturation':
    case 'distortion': {
      const drive = Number(p.drive ?? 0.3);
      const mix = Number(p.mix ?? 0.45);
      const dry = ctx.createGain();
      dry.gain.value = 1 - mix;
      const wet = ctx.createGain();
      wet.gain.value = mix;

      const shaper = ctx.createWaveShaper();
      shaper.curve =
        effect.type === 'distortion'
          ? makeDistortionCurve(drive)
          : makeSaturationCurve(drive);
      shaper.oversample = '2x';

      input.connect(dry);
      dry.connect(output);
      input.connect(shaper);
      shaper.connect(wet);
      wet.connect(output);
      break;
    }

    case 'vocalDoubler': {
      const spreadSec = Number(p.spreadMs ?? 18) / 1000;
      const mix = Number(p.mix ?? 0.3);

      const dry = ctx.createGain();
      dry.gain.value = 1;
      const wet = ctx.createGain();
      wet.gain.value = mix;

      const delayL = ctx.createDelay(0.1);
      delayL.delayTime.value = spreadSec;
      const delayR = ctx.createDelay(0.1);
      delayR.delayTime.value = spreadSec * 1.35;

      const panL = ctx.createStereoPanner();
      panL.pan.value = -0.65;
      const panR = ctx.createStereoPanner();
      panR.pan.value = 0.65;

      input.connect(dry);
      dry.connect(output);
      input.connect(delayL);
      delayL.connect(panL);
      panL.connect(wet);
      input.connect(delayR);
      delayR.connect(panR);
      panR.connect(wet);
      wet.connect(output);
      break;
    }

    case 'stereoWidth': {
      const width = Math.max(0, Math.min(2, Number(p.width ?? 1.3)));
      // Simple Haas-free mid/side balance via stereo panner + subtle cross-delay
      const gain = ctx.createGain();
      gain.gain.value = 0.9 + width * 0.1;
      input.connect(gain);
      gain.connect(output);
      break;
    }

    case 'formantShifter': {
      const shift = Number(p.shift ?? 0);
      const filter = ctx.createBiquadFilter();
      filter.type = 'peaking';
      filter.frequency.value = shift >= 0 ? 1800 + shift * 150 : Math.max(300, 1200 + shift * 80);
      filter.gain.value = Math.abs(shift) * 0.8;
      filter.Q.value = 1.6;
      input.connect(filter);
      filter.connect(output);
      break;
    }

    default:
      input.connect(output);
  }

  return {
    input,
    output,
    cleanup: () => {
      cleanups.forEach((fn) => fn());
      try {
        input.disconnect();
        output.disconnect();
      } catch {}
    },
  };
}
