import {
  LibrarySample,
  StudioProject,
  Track,
  VocalPreset,
} from '../types/studio';
import { BEAT_PRESETS, DEFAULT_AUTOTUNE } from '../utils/musicTheory';
import { SYNTH_PATCHES } from '../audio/polySynth';

const DB_NAME = 'aether_studio_pro_db';
const DB_VERSION = 1;

interface StoredBuffer {
  id: string;
  sampleRate: number;
  numberOfChannels: number;
  channels: ArrayBuffer[];
}

function openDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains('projects')) {
        db.createObjectStore('projects', { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains('buffers')) {
        db.createObjectStore('buffers', { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains('presets')) {
        db.createObjectStore('presets', { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains('samples')) {
        db.createObjectStore('samples', { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function saveAudioBufferToDB(id: string, buffer: AudioBuffer): Promise<void> {
  const db = await openDB();
  const channels: ArrayBuffer[] = [];
  for (let c = 0; c < buffer.numberOfChannels; c++) {
    const copy = new Float32Array(buffer.getChannelData(c));
    channels.push(copy.buffer);
  }
  const record: StoredBuffer = {
    id,
    sampleRate: buffer.sampleRate,
    numberOfChannels: buffer.numberOfChannels,
    channels,
  };
  return new Promise((resolve, reject) => {
    const tx = db.transaction('buffers', 'readwrite');
    tx.objectStore('buffers').put(record);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function loadAudioBufferFromDB(
  id: string,
  ctx: BaseAudioContext
): Promise<AudioBuffer | null> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction('buffers', 'readonly');
    const req = tx.objectStore('buffers').get(id);
    req.onsuccess = () => {
      const rec = req.result as StoredBuffer | undefined;
      if (!rec || !rec.channels.length) {
        resolve(null);
        return;
      }
      const first = new Float32Array(rec.channels[0]);
      const buf = ctx.createBuffer(rec.numberOfChannels, first.length, rec.sampleRate);
      for (let c = 0; c < rec.numberOfChannels; c++) {
        buf.getChannelData(c).set(new Float32Array(rec.channels[c]));
      }
      resolve(buf);
    };
    req.onerror = () => reject(req.error);
  });
}

export async function saveProjectToDB(project: StudioProject): Promise<void> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction('projects', 'readwrite');
    tx.objectStore('projects').put({ ...project, updatedAt: Date.now() });
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function loadAllProjectsFromDB(): Promise<StudioProject[]> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction('projects', 'readonly');
    const req = tx.objectStore('projects').getAll();
    req.onsuccess = () => {
      const list = (req.result as StudioProject[]) || [];
      list.sort((a, b) => b.updatedAt - a.updatedAt);
      resolve(list);
    };
    req.onerror = () => reject(req.error);
  });
}

export async function deleteProjectFromDB(id: string): Promise<void> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction('projects', 'readwrite');
    tx.objectStore('projects').delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function saveCustomPresetToDB(preset: VocalPreset): Promise<void> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction('presets', 'readwrite');
    tx.objectStore('presets').put(preset);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function loadCustomPresetsFromDB(): Promise<VocalPreset[]> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction('presets', 'readonly');
    const req = tx.objectStore('presets').getAll();
    req.onsuccess = () => resolve((req.result as VocalPreset[]) || []);
    req.onerror = () => reject(req.error);
  });
}

export async function saveLibrarySampleToDB(sample: LibrarySample): Promise<void> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction('samples', 'readwrite');
    tx.objectStore('samples').put(sample);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function loadLibrarySamplesFromDB(): Promise<LibrarySample[]> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction('samples', 'readonly');
    const req = tx.objectStore('samples').getAll();
    req.onsuccess = () => resolve((req.result as LibrarySample[]) || []);
    req.onerror = () => reject(req.error);
  });
}

export function createDefaultTracks(): Track[] {
  return [
    {
      id: 'track-vocal-1',
      name: 'Lead Vocal',
      type: 'vocal',
      color: '#06b6d4',
      volume: 1.0,
      pan: 0,
      muted: false,
      solo: false,
      armed: true,
      monitorInput: false,
      auxReverbSend: 0.18,
      auxDelaySend: 0.1,
      eqLow: 0,
      eqMid: 1.5,
      eqHigh: 2.0,
      autoTune: { ...DEFAULT_AUTOTUNE },
      effects: [
        {
          id: 'fx-hp-1',
          type: 'highPass',
          name: 'High-Pass Filter',
          enabled: true,
          params: { frequency: 85, q: 0.7 },
        },
        {
          id: 'fx-comp-1',
          type: 'compressor',
          name: 'Vocal Compressor',
          enabled: true,
          params: { threshold: -20, ratio: 4.5, attack: 0.005, release: 0.14 },
        },
        {
          id: 'fx-rev-1',
          type: 'reverb',
          name: 'Studio Reverb',
          enabled: true,
          params: { decay: 1.8, mix: 0.22, damping: 0.35 },
        },
      ],
      clips: [],
    },
    {
      id: 'track-beat-1',
      name: 'Beat Machine',
      type: 'beat',
      color: '#f59e0b',
      volume: 0.85,
      pan: 0,
      muted: false,
      solo: false,
      armed: false,
      monitorInput: false,
      auxReverbSend: 0.05,
      auxDelaySend: 0,
      eqLow: 1.5,
      eqMid: 0,
      eqHigh: 1,
      autoTune: { ...DEFAULT_AUTOTUNE, enabled: false },
      effects: [],
      clips: [],
    },
    {
      id: 'track-synth-1',
      name: 'MIDI Synth',
      type: 'synth',
      color: '#8b5cf6',
      volume: 0.75,
      pan: 0,
      muted: false,
      solo: false,
      armed: false,
      monitorInput: false,
      auxReverbSend: 0.22,
      auxDelaySend: 0.15,
      eqLow: 0,
      eqMid: 0,
      eqHigh: 1,
      autoTune: { ...DEFAULT_AUTOTUNE, enabled: false },
      effects: [],
      clips: [],
    },
    {
      id: 'track-inst-1',
      name: 'Instrumental / Audio',
      type: 'audio',
      color: '#10b981',
      volume: 0.88,
      pan: 0,
      muted: false,
      solo: false,
      armed: false,
      monitorInput: false,
      auxReverbSend: 0,
      auxDelaySend: 0,
      eqLow: 0,
      eqMid: 0,
      eqHigh: 0,
      autoTune: { ...DEFAULT_AUTOTUNE, enabled: false },
      effects: [],
      clips: [],
    },
  ];
}

export function createNewProject(name = 'Untitled Studio Session'): StudioProject {
  return {
    id: `proj-${Date.now()}`,
    name,
    bpm: 132,
    key: 'C',
    scale: 'minor',
    metronomeEnabled: false,
    loopEnabled: false,
    loopStart: 0,
    loopEnd: 8,
    tracks: createDefaultTracks(),
    beatPattern: structuredClone(BEAT_PRESETS.Trap),
    midiNotes: [
      { id: 'm1', pitch: 60, startStep: 0, durationSteps: 4, velocity: 95 },
      { id: 'm2', pitch: 63, startStep: 4, durationSteps: 4, velocity: 90 },
      { id: 'm3', pitch: 67, startStep: 8, durationSteps: 4, velocity: 100 },
      { id: 'm4', pitch: 65, startStep: 12, durationSteps: 4, velocity: 88 },
    ],
    synthConfig: { ...SYNTH_PATCHES.lead, volume: 0.7 },
    mastering: {
      enabled: true,
      eqLowDb: 1.0,
      eqMidDb: 0.0,
      eqHighDb: 1.5,
      compThresholdDb: -14,
      compRatio: 2.5,
      stereoWidth: 1.15,
      limiterCeilingDb: -1.0,
      normalizeOnExport: true,
    },
    updatedAt: Date.now(),
  };
}
