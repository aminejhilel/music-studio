import { Mp3Encoder } from 'lamejs';
import { MidiNote, MoroccanPercVoice, StudioProject } from '../types/studio';
import { buildEffectNode } from './effectsFactory';
import { triggerDrumVoice } from './drumSynth';
import { triggerSynthNote } from './polySynth';
import { triggerMoroccanMelodicInstrument, triggerMoroccanPercussion } from './moroccanInstruments';
import { maqamDegreeToHz } from '../utils/moroccanMusic';

export interface ExportOptions {
  format: 'wav' | 'mp3' | 'ogg';
  sampleRate: 44100 | 48000;
  bitDepth: 16 | 24;
  mp3Bitrate: 128 | 192 | 320;
  channels: 1 | 2;
  selectedTrackIds?: string[];
}

export function computeWaveformPeaks(buffer: AudioBuffer, bars = 180): number[] {
  const ch0 = buffer.getChannelData(0);
  const step = Math.max(1, Math.floor(ch0.length / bars));
  const peaks: number[] = [];
  for (let i = 0; i < bars; i++) {
    const start = i * step;
    let max = 0;
    for (let j = start; j < start + step && j < ch0.length; j++) {
      const v = Math.abs(ch0[j]);
      if (v > max) max = v;
    }
    peaks.push(max);
  }
  return peaks;
}

export function normalizeAudioBuffer(buffer: AudioBuffer, targetPeak = 0.96): AudioBuffer {
  let maxPeak = 0;
  for (let c = 0; c < buffer.numberOfChannels; c++) {
    const data = buffer.getChannelData(c);
    for (let i = 0; i < data.length; i++) {
      const v = Math.abs(data[i]);
      if (v > maxPeak) maxPeak = v;
    }
  }
  if (maxPeak > 0.0001 && maxPeak !== targetPeak) {
    const gain = targetPeak / maxPeak;
    for (let c = 0; c < buffer.numberOfChannels; c++) {
      const data = buffer.getChannelData(c);
      for (let i = 0; i < data.length; i++) {
        data[i] = Math.max(-1, Math.min(1, data[i] * gain));
      }
    }
  }
  return buffer;
}

export async function renderProjectOffline(
  project: StudioProject,
  buffers: Map<string, AudioBuffer>,
  options: ExportOptions
): Promise<AudioBuffer> {
  const stepDur = 60 / project.bpm / 4;
  let maxDuration = 8; // minimum 8s

  for (const track of project.tracks) {
    if (options.selectedTrackIds && !options.selectedTrackIds.includes(track.id)) continue;
    for (const clip of track.clips) {
      maxDuration = Math.max(maxDuration, clip.startTime + clip.duration + 1.5);
    }
  }
  if (project.midiNotes.length > 0) {
    for (const n of project.midiNotes) {
      maxDuration = Math.max(maxDuration, (n.startStep + n.durationSteps) * stepDur + 1.0);
    }
  }

  const totalSamples = Math.ceil(maxDuration * options.sampleRate);
  const offline = new OfflineAudioContext(options.channels, totalSamples, options.sampleRate);

  // Master chain
  const masterSum = offline.createGain();
  masterSum.gain.value = 1.0;

  let masterTail: AudioNode = masterSum;

  if (project.mastering.enabled) {
    const lowEq = offline.createBiquadFilter();
    lowEq.type = 'lowshelf';
    lowEq.frequency.value = 120;
    lowEq.gain.value = project.mastering.eqLowDb;

    const midEq = offline.createBiquadFilter();
    midEq.type = 'peaking';
    midEq.frequency.value = 1400;
    midEq.gain.value = project.mastering.eqMidDb;

    const highEq = offline.createBiquadFilter();
    highEq.type = 'highshelf';
    highEq.frequency.value = 7500;
    highEq.gain.value = project.mastering.eqHighDb;

    const comp = offline.createDynamicsCompressor();
    comp.threshold.value = project.mastering.compThresholdDb;
    comp.ratio.value = project.mastering.compRatio;
    comp.attack.value = 0.01;
    comp.release.value = 0.15;

    const lim = offline.createDynamicsCompressor();
    lim.threshold.value = project.mastering.limiterCeilingDb;
    lim.ratio.value = 20;
    lim.attack.value = 0.001;
    lim.release.value = 0.05;

    masterTail.connect(lowEq);
    lowEq.connect(midEq);
    midEq.connect(highEq);
    highEq.connect(comp);
    comp.connect(lim);
    masterTail = lim;
  }

  masterTail.connect(offline.destination);

  const anySolo = project.tracks.some((t) => t.solo);

  // Render audio/vocal tracks
  for (const track of project.tracks) {
    if (options.selectedTrackIds && !options.selectedTrackIds.includes(track.id)) continue;
    if (track.muted || (anySolo && !track.solo)) continue;

    if (track.type === 'beat') {
      const beatGain = offline.createGain();
      beatGain.gain.value = track.volume;
      beatGain.connect(masterSum);

      const pat = project.beatPattern;
      const totalSteps = Math.floor(maxDuration / stepDur);
      for (let s = 0; s < totalSteps; s++) {
        const patIdx = s % pat.stepsCount;
        const swingOffset = patIdx % 2 === 1 ? pat.swing * stepDur : 0;
        const t = s * stepDur + swingOffset;
        const voices = Object.keys(pat.steps) as (keyof typeof pat.steps)[];
        for (const v of voices) {
          if (pat.steps[v][patIdx]) {
            triggerDrumVoice(
              offline,
              beatGain,
              v,
              t,
              pat.velocities[v][patIdx] ?? 0.85,
              pat.bass808Notes[patIdx] ?? 36
            );
          }
        }
      }
      continue;
    }

    if (track.type === 'synth') {
      const synthGain = offline.createGain();
      synthGain.gain.value = track.volume;
      synthGain.connect(masterSum);
      for (const note of project.midiNotes) {
        triggerSynthNote(
          offline,
          synthGain,
          note.pitch,
          note.startStep * stepDur,
          note.durationSteps * stepDur,
          note.velocity,
          project.synthConfig
        );
      }
      continue;
    }

    // Standard audio/vocal track
    const trackIn = offline.createGain();
    let chainNode: AudioNode = trackIn;

    for (const fx of track.effects) {
      if (!fx.enabled) continue;
      const built = buildEffectNode(offline, fx, false);
      chainNode.connect(built.input);
      chainNode = built.output;
    }

    const eqL = offline.createBiquadFilter();
    eqL.type = 'lowshelf';
    eqL.frequency.value = 180;
    eqL.gain.value = track.eqLow;

    const eqM = offline.createBiquadFilter();
    eqM.type = 'peaking';
    eqM.frequency.value = 1200;
    eqM.gain.value = track.eqMid;

    const eqH = offline.createBiquadFilter();
    eqH.type = 'highshelf';
    eqH.frequency.value = 6500;
    eqH.gain.value = track.eqHigh;

    const panner = offline.createStereoPanner();
    panner.pan.value = track.pan;

    const fader = offline.createGain();
    fader.gain.value = track.volume;

    chainNode.connect(eqL);
    eqL.connect(eqM);
    eqM.connect(eqH);
    eqH.connect(panner);
    panner.connect(fader);
    fader.connect(masterSum);

    for (const clip of track.clips) {
      const buf = buffers.get(clip.bufferId);
      if (!buf) continue;
      const src = offline.createBufferSource();
      src.buffer = buf;
      const clipGain = offline.createGain();
      clipGain.gain.value = clip.gain;
      src.connect(clipGain);
      clipGain.connect(trackIn);
      src.start(clip.startTime, clip.offset, clip.duration);
    }
  }

  // Render Moroccan Studio percussion & melodic Maqam arrangement if enabled
  if (project.moroccan?.enabled) {
    const m = project.moroccan;
    const moroccanGain = offline.createGain();
    moroccanGain.gain.value = 0.85;
    moroccanGain.connect(masterSum);
    const totalSteps = Math.floor(maxDuration / stepDur);
    const percVoices = Object.keys(m.percSteps) as MoroccanPercVoice[];

    for (let s = 0; s < totalSteps; s++) {
      const mStep = s % 16;
      const t = s * stepDur;
      for (const pv of percVoices) {
        if (m.percSteps[pv][mStep]) {
          triggerMoroccanPercussion(offline, moroccanGain, pv, t, 0.85 * m.rhythmIntensity);
        }
      }
      for (const mn of m.melodyPattern) {
        if (mn.step === mStep) {
          const hz = maqamDegreeToHz(mn.scaleDegree, project.key, m.maqam, m.microtonalEnabled, 3);
          triggerMoroccanMelodicInstrument(
            offline,
            moroccanGain,
            m.melodicInstrument,
            hz,
            t,
            mn.duration * stepDur,
            0.8
          );
        }
      }
    }
  }

  let rendered = await offline.startRendering();
  if (project.mastering.normalizeOnExport) {
    rendered = normalizeAudioBuffer(rendered, 0.95);
  }
  return rendered;
}

export function encodeWavBlob(buffer: AudioBuffer, bitDepth: 16 | 24 = 16): Blob {
  const numCh = buffer.numberOfChannels;
  const sampleRate = buffer.sampleRate;
  const bytesPerSample = bitDepth / 8;
  const blockAlign = numCh * bytesPerSample;
  const dataSize = buffer.length * blockAlign;
  const arrayBuffer = new ArrayBuffer(44 + dataSize);
  const view = new DataView(arrayBuffer);

  const writeStr = (off: number, str: string) => {
    for (let i = 0; i < str.length; i++) view.setUint8(off + i, str.charCodeAt(i));
  };

  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + dataSize, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, numCh, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * blockAlign, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, bitDepth, true);
  writeStr(36, 'data');
  view.setUint32(40, dataSize, true);

  const channels: Float32Array[] = [];
  for (let c = 0; c < numCh; c++) channels.push(buffer.getChannelData(c));

  let offset = 44;
  for (let i = 0; i < buffer.length; i++) {
    for (let c = 0; c < numCh; c++) {
      const s = Math.max(-1, Math.min(1, channels[c][i]));
      if (bitDepth === 16) {
        view.setInt16(offset, s < 0 ? s * 0x8000 : s * 0x7fff, true);
        offset += 2;
      } else {
        const val = Math.floor(s < 0 ? s * 0x800000 : s * 0x7fffff);
        view.setUint8(offset, val & 0xff);
        view.setUint8(offset + 1, (val >> 8) & 0xff);
        view.setUint8(offset + 2, (val >> 16) & 0xff);
        offset += 3;
      }
    }
  }

  return new Blob([arrayBuffer], { type: 'audio/wav' });
}

export function encodeMp3Blob(buffer: AudioBuffer, kbps: 128 | 192 | 320 = 320): Blob {
  const numCh = Math.min(2, buffer.numberOfChannels);
  const encoder = new Mp3Encoder(numCh, buffer.sampleRate, kbps);
  const leftF = buffer.getChannelData(0);
  const rightF = numCh > 1 ? buffer.getChannelData(1) : leftF;

  const toInt16 = (f: Float32Array) => {
    const out = new Int16Array(f.length);
    for (let i = 0; i < f.length; i++) {
      const s = Math.max(-1, Math.min(1, f[i]));
      out[i] = s < 0 ? s * 0x8000 : s * 0x7fff;
    }
    return out;
  };

  const left16 = toInt16(leftF);
  const right16 = toInt16(rightF);
  const mp3Data: BlobPart[] = [];
  const blockSize = 1152;

  for (let i = 0; i < left16.length; i += blockSize) {
    const lChunk = left16.subarray(i, i + blockSize);
    const rChunk = right16.subarray(i, i + blockSize);
    const buf = numCh === 2 ? encoder.encodeBuffer(lChunk, rChunk) : encoder.encodeBuffer(lChunk);
    if (buf.length > 0) mp3Data.push(new Uint8Array(buf.buffer, buf.byteOffset, buf.byteLength));
  }
  const end = encoder.flush();
  if (end.length > 0) mp3Data.push(new Uint8Array(end.buffer, end.byteOffset, end.byteLength));

  return new Blob(mp3Data, { type: 'audio/mp3' });
}

export function encodeMidiBlob(notes: MidiNote[], bpm: number): Blob {
  const tpq = 480; // ticks per quarter note
  const stepTicks = tpq / 4; // 16th note

  type MidiEvt = { tick: number; status: number; d1: number; d2: number };
  const events: MidiEvt[] = [];
  for (const n of notes) {
    const start = Math.max(0, Math.round(n.startStep * stepTicks));
    const end = Math.max(start + 10, Math.round((n.startStep + n.durationSteps) * stepTicks));
    events.push({ tick: start, status: 0x90, d1: n.pitch & 0x7f, d2: n.velocity & 0x7f });
    events.push({ tick: end, status: 0x80, d1: n.pitch & 0x7f, d2: 0 });
  }
  events.sort((a, b) => a.tick - b.tick);

  const writeVarLen = (val: number): number[] => {
    const bytes = [val & 0x7f];
    let v = val >> 7;
    while (v > 0) {
      bytes.unshift((v & 0x7f) | 0x80);
      v >>= 7;
    }
    return bytes;
  };

  const trackBytes: number[] = [];
  // Tempo meta event
  const usPerBeat = Math.round(60000000 / bpm);
  trackBytes.push(0x00, 0xff, 0x51, 0x03, (usPerBeat >> 16) & 0xff, (usPerBeat >> 8) & 0xff, usPerBeat & 0xff);

  let lastTick = 0;
  for (const ev of events) {
    const delta = ev.tick - lastTick;
    lastTick = ev.tick;
    trackBytes.push(...writeVarLen(delta), ev.status, ev.d1, ev.d2);
  }
  // End of track
  trackBytes.push(0x00, 0xff, 0x2f, 0x00);

  const header = [
    0x4d, 0x54, 0x68, 0x64, // MThd
    0x00, 0x00, 0x00, 0x06, // length
    0x00, 0x00, // format 0
    0x00, 0x01, // 1 track
    (tpq >> 8) & 0xff, tpq & 0xff,
  ];
  const len = trackBytes.length;
  const trackHeader = [
    0x4d, 0x54, 0x72, 0x6b, // MTrk
    (len >> 24) & 0xff, (len >> 16) & 0xff, (len >> 8) & 0xff, len & 0xff,
  ];

  return new Blob([new Uint8Array([...header, ...trackHeader, ...trackBytes])], {
    type: 'audio/midi',
  });
}
