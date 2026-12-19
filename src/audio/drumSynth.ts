import { DrumVoiceId } from '../types/studio';
import { midiToHz } from '../utils/musicTheory';

let cachedNoiseBuffer: AudioBuffer | null = null;

function getNoiseBuffer(ctx: BaseAudioContext): AudioBuffer {
  if (cachedNoiseBuffer && cachedNoiseBuffer.sampleRate === ctx.sampleRate) {
    return cachedNoiseBuffer;
  }
  const length = ctx.sampleRate * 1.5;
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) {
    data[i] = Math.random() * 2 - 1;
  }
  if (ctx instanceof AudioContext) {
    cachedNoiseBuffer = buffer;
  }
  return buffer;
}

export function triggerDrumVoice(
  ctx: BaseAudioContext,
  dest: AudioNode,
  voice: DrumVoiceId,
  time: number,
  velocity = 0.85,
  bassMidiNote = 36
): void {
  const vel = Math.max(0.05, Math.min(1, velocity));

  switch (voice) {
    case 'kick': {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(155, time);
      osc.frequency.exponentialRampToValueAtTime(46, time + 0.065);
      osc.frequency.exponentialRampToValueAtTime(34, time + 0.28);

      gain.gain.setValueAtTime(vel * 1.15, time);
      gain.gain.exponentialRampToValueAtTime(0.001, time + 0.32);

      osc.connect(gain);
      gain.connect(dest);
      osc.start(time);
      osc.stop(time + 0.34);
      break;
    }

    case 'snare': {
      // Body
      const osc = ctx.createOscillator();
      const oscGain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(210, time);
      osc.frequency.exponentialRampToValueAtTime(110, time + 0.08);
      oscGain.gain.setValueAtTime(vel * 0.65, time);
      oscGain.gain.exponentialRampToValueAtTime(0.001, time + 0.14);
      osc.connect(oscGain);
      oscGain.connect(dest);
      osc.start(time);
      osc.stop(time + 0.16);

      // Noise snap
      const noise = ctx.createBufferSource();
      noise.buffer = getNoiseBuffer(ctx);
      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.value = 1400;
      const nGain = ctx.createGain();
      nGain.gain.setValueAtTime(vel * 0.75, time);
      nGain.gain.exponentialRampToValueAtTime(0.001, time + 0.19);
      noise.connect(hp);
      hp.connect(nGain);
      nGain.connect(dest);
      noise.start(time);
      noise.stop(time + 0.2);
      break;
    }

    case 'hihat': {
      const noise = ctx.createBufferSource();
      noise.buffer = getNoiseBuffer(ctx);
      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.value = 7200;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(vel * 0.42, time);
      gain.gain.exponentialRampToValueAtTime(0.001, time + 0.055);
      noise.connect(hp);
      hp.connect(gain);
      gain.connect(dest);
      noise.start(time);
      noise.stop(time + 0.065);
      break;
    }

    case 'openhat': {
      const noise = ctx.createBufferSource();
      noise.buffer = getNoiseBuffer(ctx);
      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.value = 6200;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(vel * 0.48, time);
      gain.gain.exponentialRampToValueAtTime(0.001, time + 0.34);
      noise.connect(hp);
      hp.connect(gain);
      gain.connect(dest);
      noise.start(time);
      noise.stop(time + 0.36);
      break;
    }

    case 'clap': {
      // Layered micro-bursts for crisp studio clap
      const offsets = [0, 0.011, 0.022, 0.032];
      offsets.forEach((off, idx) => {
        const noise = ctx.createBufferSource();
        noise.buffer = getNoiseBuffer(ctx);
        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.value = 1850;
        bp.Q.value = 1.2;
        const gain = ctx.createGain();
        const dur = idx === offsets.length - 1 ? 0.18 : 0.025;
        gain.gain.setValueAtTime(vel * 0.5, time + off);
        gain.gain.exponentialRampToValueAtTime(0.001, time + off + dur);
        noise.connect(bp);
        bp.connect(gain);
        gain.connect(dest);
        noise.start(time + off);
        noise.stop(time + off + dur + 0.02);
      });
      break;
    }

    case 'perc': {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(520, time);
      osc.frequency.exponentialRampToValueAtTime(240, time + 0.07);
      gain.gain.setValueAtTime(vel * 0.55, time);
      gain.gain.exponentialRampToValueAtTime(0.001, time + 0.09);
      osc.connect(gain);
      gain.connect(dest);
      osc.start(time);
      osc.stop(time + 0.11);
      break;
    }

    case 'bass808': {
      const freq = midiToHz(bassMidiNote);
      const osc = ctx.createOscillator();
      const sub = ctx.createOscillator();
      const lp = ctx.createBiquadFilter();
      const gain = ctx.createGain();

      osc.type = 'triangle';
      sub.type = 'sine';
      osc.frequency.setValueAtTime(freq * 1.5, time);
      osc.frequency.exponentialRampToValueAtTime(freq, time + 0.045);
      sub.frequency.setValueAtTime(freq, time);

      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(420, time);
      lp.frequency.exponentialRampToValueAtTime(140, time + 0.45);

      gain.gain.setValueAtTime(vel * 0.9, time);
      gain.gain.exponentialRampToValueAtTime(0.001, time + 0.65);

      osc.connect(lp);
      sub.connect(lp);
      lp.connect(gain);
      gain.connect(dest);

      osc.start(time);
      sub.start(time);
      osc.stop(time + 0.68);
      sub.stop(time + 0.68);
      break;
    }
  }
}

export function triggerMetronomeClick(
  ctx: BaseAudioContext,
  dest: AudioNode,
  time: number,
  isDownbeat: boolean
): void {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'sine';
  osc.frequency.value = isDownbeat ? 1320 : 880;
  gain.gain.setValueAtTime(isDownbeat ? 0.32 : 0.18, time);
  gain.gain.exponentialRampToValueAtTime(0.001, time + 0.035);
  osc.connect(gain);
  gain.connect(dest);
  osc.start(time);
  osc.stop(time + 0.04);
}
