import { MoroccanPercVoice, MoroccanStudioConfig } from '../types/studio';

let moroccanNoiseBuf: AudioBuffer | null = null;

function getNoise(ctx: BaseAudioContext): AudioBuffer {
  if (moroccanNoiseBuf && moroccanNoiseBuf.sampleRate === ctx.sampleRate) {
    return moroccanNoiseBuf;
  }
  const len = Math.floor(ctx.sampleRate * 0.8);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  if (ctx instanceof AudioContext) moroccanNoiseBuf = buf;
  return buf;
}

/**
 * Synthesizes authentic-character Moroccan melodic instruments at an exact Hz
 * (supports microtonal quarter-tone Maqam frequencies).
 */
export function triggerMoroccanMelodicInstrument(
  ctx: BaseAudioContext,
  dest: AudioNode,
  instrument: MoroccanStudioConfig['melodicInstrument'],
  freqHz: number,
  startTime: number,
  durationSec = 0.45,
  velocity = 0.85
): void {
  const vel = Math.max(0.05, Math.min(1, velocity));

  switch (instrument) {
    case 'oud': {
      // Double-course plucked lute: warm fundamental + octave/detuned course + woody resonance
      const osc1 = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      osc1.type = 'triangle';
      osc2.type = 'sawtooth';
      osc1.frequency.setValueAtTime(freqHz, startTime);
      osc2.frequency.setValueAtTime(freqHz * 1.0025, startTime);

      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(3200, startTime);
      filter.frequency.exponentialRampToValueAtTime(750, startTime + durationSec);
      filter.Q.value = 1.8;

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.001, startTime);
      gain.gain.linearRampToValueAtTime(vel * 0.45, startTime + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.001, startTime + Math.max(0.25, durationSec * 1.4));

      osc1.connect(filter);
      osc2.connect(filter);
      filter.connect(gain);
      gain.connect(dest);

      osc1.start(startTime);
      osc2.start(startTime);
      osc1.stop(startTime + durationSec * 1.5 + 0.05);
      osc2.stop(startTime + durationSec * 1.5 + 0.05);
      break;
    }

    case 'guembri': {
      // Deep Gnawa Sintir: sub-bass pluck + percussive skin thump
      const subFreq = freqHz > 160 ? freqHz * 0.5 : freqHz;
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(subFreq * 1.08, startTime);
      osc.frequency.exponentialRampToValueAtTime(subFreq, startTime + 0.035);

      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(620, startTime);
      lp.frequency.exponentialRampToValueAtTime(220, startTime + 0.35);

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(vel * 0.72, startTime);
      gain.gain.exponentialRampToValueAtTime(0.001, startTime + Math.max(0.32, durationSec * 1.3));

      osc.connect(lp);
      lp.connect(gain);
      gain.connect(dest);
      osc.start(startTime);
      osc.stop(startTime + durationSec * 1.4 + 0.05);

      // Skin slap transient
      const noise = ctx.createBufferSource();
      noise.buffer = getNoise(ctx);
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 950;
      const nGain = ctx.createGain();
      nGain.gain.setValueAtTime(vel * 0.25, startTime);
      nGain.gain.exponentialRampToValueAtTime(0.001, startTime + 0.025);
      noise.connect(bp);
      bp.connect(nGain);
      nGain.connect(dest);
      noise.start(startTime);
      noise.stop(startTime + 0.035);
      break;
    }

    case 'loutar': {
      // Moroccan Loutar: bright, percussive Amazigh/Chaabi plucked string
      const osc1 = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      osc1.type = 'sawtooth';
      osc2.type = 'triangle';
      osc1.frequency.setValueAtTime(freqHz, startTime);
      osc2.frequency.setValueAtTime(freqHz * 2, startTime);

      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(1650, startTime);
      bp.Q.value = 1.1;

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.001, startTime);
      gain.gain.linearRampToValueAtTime(vel * 0.42, startTime + 0.004);
      gain.gain.exponentialRampToValueAtTime(0.001, startTime + Math.max(0.22, durationSec));

      osc1.connect(bp);
      osc2.connect(bp);
      bp.connect(gain);
      gain.connect(dest);
      osc1.start(startTime);
      osc2.start(startTime);
      osc1.stop(startTime + durationSec + 0.05);
      osc2.stop(startTime + durationSec + 0.05);
      break;
    }

    case 'ney':
    case 'flute': {
      // Breathy Ney / Gasba flute: sine + filtered air breath + gentle vibrato
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freqHz, startTime);

      const lfo = ctx.createOscillator();
      lfo.frequency.value = instrument === 'ney' ? 5.2 : 6.0;
      const lfoG = ctx.createGain();
      lfoG.gain.value = freqHz * 0.012;
      lfo.connect(lfoG);
      lfoG.connect(osc.frequency);

      const breath = ctx.createBufferSource();
      breath.buffer = getNoise(ctx);
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = freqHz * 1.5;
      bp.Q.value = 3.0;
      const bGain = ctx.createGain();
      bGain.gain.setValueAtTime(vel * 0.14, startTime);
      bGain.gain.exponentialRampToValueAtTime(0.001, startTime + durationSec);

      const amp = ctx.createGain();
      amp.gain.setValueAtTime(0.001, startTime);
      amp.gain.linearRampToValueAtTime(vel * 0.38, startTime + 0.07);
      amp.gain.setValueAtTime(vel * 0.34, startTime + Math.max(0.08, durationSec - 0.08));
      amp.gain.exponentialRampToValueAtTime(0.001, startTime + durationSec + 0.08);

      osc.connect(amp);
      breath.connect(bp);
      bp.connect(bGain);
      bGain.connect(dest);
      amp.connect(dest);

      osc.start(startTime);
      lfo.start(startTime);
      breath.start(startTime);
      osc.stop(startTime + durationSec + 0.1);
      lfo.stop(startTime + durationSec + 0.1);
      breath.stop(startTime + durationSec + 0.1);
      break;
    }

    case 'violin': {
      // Bowed Moroccan Violin: rich sawtooth + expressive vibrato + body formant
      const osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freqHz, startTime);

      const lfo = ctx.createOscillator();
      lfo.frequency.value = 5.6;
      const lfoG = ctx.createGain();
      lfoG.gain.value = freqHz * 0.014;
      lfo.connect(lfoG);
      lfoG.connect(osc.frequency);

      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 1900;
      filter.Q.value = 0.85;

      const amp = ctx.createGain();
      amp.gain.setValueAtTime(0.001, startTime);
      amp.gain.linearRampToValueAtTime(vel * 0.36, startTime + 0.08);
      amp.gain.exponentialRampToValueAtTime(0.001, startTime + durationSec + 0.12);

      osc.connect(filter);
      filter.connect(amp);
      amp.connect(dest);

      osc.start(startTime);
      lfo.start(startTime);
      osc.stop(startTime + durationSec + 0.15);
      lfo.stop(startTime + durationSec + 0.15);
      break;
    }

    case 'trumpet': {
      // Brass Trompette: bright sawtooth + slight lip-buzz pitch scoop + dynamic brass filter
      const osc1 = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      osc1.type = 'sawtooth';
      osc2.type = 'sawtooth';

      osc1.frequency.setValueAtTime(freqHz * 0.96, startTime);
      osc1.frequency.exponentialRampToValueAtTime(freqHz, startTime + 0.035);
      osc2.frequency.setValueAtTime(freqHz * 1.003, startTime);

      const lfo = ctx.createOscillator();
      lfo.frequency.value = 5.4;
      const lfoG = ctx.createGain();
      lfoG.gain.value = freqHz * 0.008;
      lfo.connect(lfoG);
      lfoG.connect(osc1.frequency);

      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(900, startTime);
      filter.frequency.exponentialRampToValueAtTime(4200, startTime + 0.06);
      filter.frequency.exponentialRampToValueAtTime(2100, startTime + Math.max(0.15, durationSec));
      filter.Q.value = 2.4;

      const amp = ctx.createGain();
      amp.gain.setValueAtTime(0.001, startTime);
      amp.gain.linearRampToValueAtTime(vel * 0.44, startTime + 0.035);
      amp.gain.setValueAtTime(vel * 0.38, startTime + Math.max(0.05, durationSec - 0.06));
      amp.gain.exponentialRampToValueAtTime(0.001, startTime + durationSec + 0.08);

      osc1.connect(filter);
      osc2.connect(filter);
      filter.connect(amp);
      amp.connect(dest);

      osc1.start(startTime);
      osc2.start(startTime);
      lfo.start(startTime);
      osc1.stop(startTime + durationSec + 0.12);
      osc2.stop(startTime + durationSec + 0.12);
      lfo.stop(startTime + durationSec + 0.12);
      break;
    }
  }
}

/**
 * Synthesizes traditional Moroccan percussion voices.
 */
export function triggerMoroccanPercussion(
  ctx: BaseAudioContext,
  dest: AudioNode,
  voice: MoroccanPercVoice,
  time: number,
  velocity = 0.85
): void {
  const vel = Math.max(0.05, Math.min(1, velocity));

  switch (voice) {
    case 'bendir': {
      // Warm frame drum thump + characteristic buzzing snare string
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(145, time);
      osc.frequency.exponentialRampToValueAtTime(68, time + 0.12);

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(vel * 0.8, time);
      gain.gain.exponentialRampToValueAtTime(0.001, time + 0.24);
      osc.connect(gain);
      gain.connect(dest);
      osc.start(time);
      osc.stop(time + 0.26);

      // Bendir gut-snare buzz
      const buzz = ctx.createBufferSource();
      buzz.buffer = getNoise(ctx);
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 650;
      bp.Q.value = 2.0;
      const bGain = ctx.createGain();
      bGain.gain.setValueAtTime(vel * 0.28, time);
      bGain.gain.exponentialRampToValueAtTime(0.001, time + 0.14);
      buzz.connect(bp);
      bp.connect(bGain);
      bGain.connect(dest);
      buzz.start(time);
      buzz.stop(time + 0.16);
      break;
    }

    case 'darbukaLow': {
      // Deep Darbuka "Doum"
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(185, time);
      osc.frequency.exponentialRampToValueAtTime(82, time + 0.08);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(vel * 0.85, time);
      gain.gain.exponentialRampToValueAtTime(0.001, time + 0.2);
      osc.connect(gain);
      gain.connect(dest);
      osc.start(time);
      osc.stop(time + 0.22);
      break;
    }

    case 'darbukaHigh': {
      // Crisp Darbuka "Tek / Ka"
      const noise = ctx.createBufferSource();
      noise.buffer = getNoise(ctx);
      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.value = 2800;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(vel * 0.52, time);
      gain.gain.exponentialRampToValueAtTime(0.001, time + 0.055);
      noise.connect(hp);
      hp.connect(gain);
      gain.connect(dest);
      noise.start(time);
      noise.stop(time + 0.065);
      break;
    }

    case 'taarija': {
      // High clay goblet accent
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(480, time);
      osc.frequency.exponentialRampToValueAtTime(260, time + 0.045);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(vel * 0.5, time);
      gain.gain.exponentialRampToValueAtTime(0.001, time + 0.075);
      osc.connect(gain);
      gain.connect(dest);
      osc.start(time);
      osc.stop(time + 0.085);
      break;
    }

    case 'qraqeb': {
      // Metallic Gnawa iron castanet clack (inharmonic dual-sine + metallic burst)
      const f1 = ctx.createOscillator();
      const f2 = ctx.createOscillator();
      f1.type = 'square';
      f2.type = 'square';
      f1.frequency.value = 2450;
      f2.frequency.value = 3780;

      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.value = 2000;

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(vel * 0.3, time);
      gain.gain.exponentialRampToValueAtTime(0.001, time + 0.045);

      f1.connect(hp);
      f2.connect(hp);
      hp.connect(gain);
      gain.connect(dest);
      f1.start(time);
      f2.start(time);
      f1.stop(time + 0.055);
      f2.stop(time + 0.055);
      break;
    }

    case 'handclap': {
      const noise = ctx.createBufferSource();
      noise.buffer = getNoise(ctx);
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 1600;
      bp.Q.value = 1.1;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(vel * 0.45, time);
      gain.gain.exponentialRampToValueAtTime(0.001, time + 0.09);
      noise.connect(bp);
      bp.connect(gain);
      gain.connect(dest);
      noise.start(time);
      noise.stop(time + 0.1);
      break;
    }

    case 'batterieKick': {
      // Punchy Studio Batterie Kick: sub-sine drop + transient beater click
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(165, time);
      osc.frequency.exponentialRampToValueAtTime(52, time + 0.055);
      osc.frequency.exponentialRampToValueAtTime(36, time + 0.28);

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(vel * 1.15, time);
      gain.gain.exponentialRampToValueAtTime(0.001, time + 0.32);
      osc.connect(gain);
      gain.connect(dest);
      osc.start(time);
      osc.stop(time + 0.34);

      const click = ctx.createBufferSource();
      click.buffer = getNoise(ctx);
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 3200;
      const cGain = ctx.createGain();
      cGain.gain.setValueAtTime(vel * 0.32, time);
      cGain.gain.exponentialRampToValueAtTime(0.001, time + 0.015);
      click.connect(bp);
      bp.connect(cGain);
      cGain.connect(dest);
      click.start(time);
      click.stop(time + 0.02);
      break;
    }

    case 'batterieSnare': {
      // Acoustic/Studio Batterie Snare: resonant shell + crisp snare wires
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(220, time);
      osc.frequency.exponentialRampToValueAtTime(125, time + 0.075);
      const oGain = ctx.createGain();
      oGain.gain.setValueAtTime(vel * 0.68, time);
      oGain.gain.exponentialRampToValueAtTime(0.001, time + 0.14);
      osc.connect(oGain);
      oGain.connect(dest);
      osc.start(time);
      osc.stop(time + 0.16);

      const wires = ctx.createBufferSource();
      wires.buffer = getNoise(ctx);
      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.value = 1800;
      const wGain = ctx.createGain();
      wGain.gain.setValueAtTime(vel * 0.78, time);
      wGain.gain.exponentialRampToValueAtTime(0.001, time + 0.21);
      wires.connect(hp);
      hp.connect(wGain);
      wGain.connect(dest);
      wires.start(time);
      wires.stop(time + 0.22);
      break;
    }

    case 'batterieHihat': {
      const noise = ctx.createBufferSource();
      noise.buffer = getNoise(ctx);
      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.value = 7800;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(vel * 0.42, time);
      gain.gain.exponentialRampToValueAtTime(0.001, time + 0.05);
      noise.connect(hp);
      hp.connect(gain);
      gain.connect(dest);
      noise.start(time);
      noise.stop(time + 0.06);
      break;
    }

    case 'batterieOpenHat': {
      const noise = ctx.createBufferSource();
      noise.buffer = getNoise(ctx);
      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.value = 6400;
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

    case 'batterieTom': {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(195, time);
      osc.frequency.exponentialRampToValueAtTime(92, time + 0.16);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(vel * 0.78, time);
      gain.gain.exponentialRampToValueAtTime(0.001, time + 0.26);
      osc.connect(gain);
      gain.connect(dest);
      osc.start(time);
      osc.stop(time + 0.28);
      break;
    }

    case 'batterieCrash': {
      const noise = ctx.createBufferSource();
      noise.buffer = getNoise(ctx);
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 5400;
      bp.Q.value = 0.6;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(vel * 0.52, time);
      gain.gain.exponentialRampToValueAtTime(0.001, time + 0.75);
      noise.connect(bp);
      bp.connect(gain);
      gain.connect(dest);
      noise.start(time);
      noise.stop(time + 0.78);
      break;
    }
  }
}
