import {
  AutoTuneConfig,
  AutoTuneStyle,
  BeatPattern,
  DrumVoiceId,
  NoteName,
  ScaleType,
  VocalPreset,
} from '../types/studio';

export const NOTE_NAMES: NoteName[] = [
  'C',
  'C#',
  'D',
  'D#',
  'E',
  'F',
  'F#',
  'G',
  'G#',
  'A',
  'A#',
  'B',
];

export const SCALE_INTERVALS: Record<ScaleType, number[]> = {
  chromatic: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11],
  major: [0, 2, 4, 5, 7, 9, 11],
  minor: [0, 2, 3, 5, 7, 8, 10],
  harmonicMinor: [0, 2, 3, 5, 7, 8, 11],
  dorian: [0, 2, 3, 5, 7, 9, 10],
  phrygian: [0, 1, 3, 5, 7, 8, 10],
  pentatonicMajor: [0, 2, 4, 7, 9],
  pentatonicMinor: [0, 3, 5, 7, 10],
  blues: [0, 3, 5, 6, 7, 10],
};

export const SCALE_LABELS: Record<ScaleType, string> = {
  chromatic: 'Chromatic (All Notes)',
  major: 'Major (Ionian)',
  minor: 'Natural Minor (Aeolian)',
  harmonicMinor: 'Harmonic Minor',
  dorian: 'Dorian',
  phrygian: 'Phrygian',
  pentatonicMajor: 'Major Pentatonic',
  pentatonicMinor: 'Minor Pentatonic',
  blues: 'Blues Scale',
};

export function hzToNoteInfo(hz: number): { note: string; midi: number; cents: number } {
  if (!hz || hz <= 0 || !Number.isFinite(hz)) {
    return { note: '--', midi: 0, cents: 0 };
  }
  const midiFloat = 69 + 12 * Math.log2(hz / 440);
  const midi = Math.round(midiFloat);
  const cents = Math.round((midiFloat - midi) * 100);
  const name = NOTE_NAMES[((midi % 12) + 12) % 12];
  const octave = Math.floor(midi / 12) - 1;
  return { note: `${name}${octave}`, midi, cents };
}

export function midiToHz(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

export function midiToNoteName(midi: number): string {
  const name = NOTE_NAMES[((midi % 12) + 12) % 12];
  const octave = Math.floor(midi / 12) - 1;
  return `${name}${octave}`;
}

export function isNoteInScale(midi: number, rootKey: NoteName, scale: ScaleType): boolean {
  const rootIdx = NOTE_NAMES.indexOf(rootKey);
  const interval = (((midi - rootIdx) % 12) + 12) % 12;
  return SCALE_INTERVALS[scale].includes(interval);
}

export const AUTOTUNE_STYLES: Record<
  AutoTuneStyle,
  {
    label: string;
    description: string;
    retuneSpeedMs: number;
    correctionStrength: number;
    humanize: number;
    formantShift: number;
  }
> = {
  natural: {
    label: 'Natural Vocal Correction',
    description: 'Transparent pitch smoothing preserving natural vibrato',
    retuneSpeedMs: 85,
    correctionStrength: 0.72,
    humanize: 0.65,
    formantShift: 0,
  },
  modernRap: {
    label: 'Modern Rap Auto-Tune',
    description: 'Tight, punchy pitch lock with crisp transient clarity',
    retuneSpeedMs: 12,
    correctionStrength: 0.92,
    humanize: 0.18,
    formantShift: 0,
  },
  melodicTrap: {
    label: 'Melodic Trap Auto-Tune',
    description: 'Signature fast-retune melodic glide for trap hooks',
    retuneSpeedMs: 5,
    correctionStrength: 0.97,
    humanize: 0.1,
    formantShift: 0.5,
  },
  robotic: {
    label: 'Robotic Auto-Tune',
    description: 'Zero-ms hard-quantized classic vocoder/T-Pain snap',
    retuneSpeedMs: 0,
    correctionStrength: 1.0,
    humanize: 0,
    formantShift: 0,
  },
  rnb: {
    label: 'R&B Vocal Correction',
    description: 'Silky pitch glide with expressive run & vibrato retention',
    retuneSpeedMs: 38,
    correctionStrength: 0.82,
    humanize: 0.45,
    formantShift: 0,
  },
  aggressive: {
    label: 'Aggressive Vocal Effect',
    description: 'Instant hard lock with slight formant edge',
    retuneSpeedMs: 2,
    correctionStrength: 1.0,
    humanize: 0.05,
    formantShift: -1.5,
  },
};

export const DEFAULT_AUTOTUNE: AutoTuneConfig = {
  enabled: true,
  key: 'C',
  scale: 'minor',
  retuneSpeedMs: 15,
  correctionStrength: 0.9,
  humanize: 0.18,
  formantShift: 0,
  formantPreserve: true,
  style: 'melodicTrap',
};

export const VOCAL_PRESETS: VocalPreset[] = [
  {
    id: 'travis-inspired',
    name: 'Travis Scott Inspired Vocal',
    category: 'Melodic Trap',
    description: 'Original dark melodic trap chain: fast Auto-Tune, warm saturation, cavernous reverb & stereo delay.',
    autoTune: {
      enabled: true,
      style: 'melodicTrap',
      retuneSpeedMs: 4,
      correctionStrength: 0.98,
      humanize: 0.08,
    },
    effects: [
      { type: 'highPass', name: 'High-Pass Filter', enabled: true, params: { frequency: 95, q: 0.7 } },
      { type: 'compressor', name: 'Compressor', enabled: true, params: { threshold: -22, ratio: 6, attack: 0.004, release: 0.15 } },
      { type: 'saturation', name: 'Warm Saturation', enabled: true, params: { drive: 0.28, mix: 0.4 } },
      { type: 'eq', name: '3-Band EQ', enabled: true, params: { low: -2, mid: 3, high: 4 } },
      { type: 'delay', name: 'Stereo Delay', enabled: true, params: { time: 0.375, feedback: 0.38, mix: 0.26, tone: 2800 } },
      { type: 'reverb', name: 'Dark Hall Reverb', enabled: true, params: { decay: 2.8, mix: 0.34, damping: 0.45 } },
    ],
  },
  {
    id: 'melodic-trap',
    name: 'Melodic Trap Vocal',
    category: 'Trap / Hip-Hop',
    description: 'Bright, radio-ready melodic trap vocal with crisp top-end and tight pitch snap.',
    autoTune: { enabled: true, style: 'melodicTrap', retuneSpeedMs: 6, correctionStrength: 0.95, humanize: 0.12 },
    effects: [
      { type: 'highPass', name: 'High-Pass Filter', enabled: true, params: { frequency: 100, q: 0.7 } },
      { type: 'deEsser', name: 'De-Esser', enabled: true, params: { frequency: 6500, reduction: -6 } },
      { type: 'compressor', name: 'Compressor', enabled: true, params: { threshold: -20, ratio: 5, attack: 0.005, release: 0.12 } },
      { type: 'eq', name: 'Air EQ', enabled: true, params: { low: -1.5, mid: 2, high: 5 } },
      { type: 'reverb', name: 'Plate Reverb', enabled: true, params: { decay: 1.8, mix: 0.24, damping: 0.3 } },
    ],
  },
  {
    id: 'modern-rap',
    name: 'Modern Rap Vocal',
    category: 'Rap',
    description: 'In-your-face, dry and punchy rap lead with controlled dynamics and subtle room.',
    autoTune: { enabled: true, style: 'modernRap', retuneSpeedMs: 14, correctionStrength: 0.88, humanize: 0.22 },
    effects: [
      { type: 'highPass', name: 'High-Pass Filter', enabled: true, params: { frequency: 85, q: 0.7 } },
      { type: 'compressor', name: 'Punch Compressor', enabled: true, params: { threshold: -18, ratio: 6, attack: 0.003, release: 0.1 } },
      { type: 'eq', name: 'Presence EQ', enabled: true, params: { low: 1, mid: 3.5, high: 3 } },
      { type: 'limiter', name: 'Peak Limiter', enabled: true, params: { threshold: -3, ratio: 16 } },
      { type: 'reverb', name: 'Tight Room', enabled: true, params: { decay: 0.7, mix: 0.12, damping: 0.5 } },
    ],
  },
  {
    id: 'studio-clean',
    name: 'Studio Clean Vocal',
    category: 'Pop / Studio',
    description: 'Balanced, transparent studio vocal chain suitable for pop, acoustic, and lead vocals.',
    autoTune: { enabled: true, style: 'natural', retuneSpeedMs: 65, correctionStrength: 0.75, humanize: 0.55 },
    effects: [
      { type: 'noiseGate', name: 'Noise Gate', enabled: true, params: { thresholdDb: -52, attackMs: 5, releaseMs: 90 } },
      { type: 'highPass', name: 'High-Pass Filter', enabled: true, params: { frequency: 80, q: 0.7 } },
      { type: 'compressor', name: 'Smooth Compressor', enabled: true, params: { threshold: -18, ratio: 3.5, attack: 0.012, release: 0.18 } },
      { type: 'eq', name: 'Studio EQ', enabled: true, params: { low: 0, mid: 1.5, high: 2.5 } },
      { type: 'reverb', name: 'Studio Plate', enabled: true, params: { decay: 1.4, mix: 0.18, damping: 0.35 } },
    ],
  },
  {
    id: 'deep-vocal',
    name: 'Deep Vocal',
    category: 'Creative',
    description: 'Sub-bass warmth with subtle downward formant character and rich stereo width.',
    autoTune: { enabled: true, style: 'modernRap', retuneSpeedMs: 18, correctionStrength: 0.9, humanize: 0.2, formantShift: -2 },
    effects: [
      { type: 'eq', name: 'Sub Warmth EQ', enabled: true, params: { low: 5, mid: -1, high: 1.5 } },
      { type: 'saturation', name: 'Tube Drive', enabled: true, params: { drive: 0.22, mix: 0.35 } },
      { type: 'compressor', name: 'Compressor', enabled: true, params: { threshold: -20, ratio: 4.5, attack: 0.008, release: 0.16 } },
      { type: 'stereoWidth', name: 'Stereo Width', enabled: true, params: { width: 1.3 } },
    ],
  },
  {
    id: 'atmospheric-vocal',
    name: 'Atmospheric Vocal',
    category: 'Ambient / R&B',
    description: 'Lush, dreamy vocal with chorus doubling, ping-pong echo, and long ambient wash.',
    autoTune: { enabled: true, style: 'rnb', retuneSpeedMs: 32, correctionStrength: 0.85, humanize: 0.4 },
    effects: [
      { type: 'chorus', name: 'Lush Chorus', enabled: true, params: { rate: 1.2, depth: 0.004, mix: 0.35 } },
      { type: 'delay', name: 'Echo Wash', enabled: true, params: { time: 0.45, feedback: 0.48, mix: 0.32, tone: 2200 } },
      { type: 'reverb', name: 'Cathedral Reverb', enabled: true, params: { decay: 4.0, mix: 0.45, damping: 0.4 } },
    ],
  },
  {
    id: 'rnb-vocal',
    name: 'R&B Vocal',
    category: 'R&B',
    description: 'Silky smooth pitch glide, vocal doubler, and warm plate sheen.',
    autoTune: { enabled: true, style: 'rnb', retuneSpeedMs: 36, correctionStrength: 0.84, humanize: 0.45 },
    effects: [
      { type: 'highPass', name: 'High-Pass Filter', enabled: true, params: { frequency: 85, q: 0.7 } },
      { type: 'compressor', name: 'Optical Comp', enabled: true, params: { threshold: -19, ratio: 4, attack: 0.01, release: 0.2 } },
      { type: 'vocalDoubler', name: 'Vocal Doubler', enabled: true, params: { spreadMs: 18, mix: 0.25 } },
      { type: 'eq', name: 'Silky EQ', enabled: true, params: { low: 1, mid: 1, high: 3.5 } },
      { type: 'reverb', name: 'Silky Plate', enabled: true, params: { decay: 2.0, mix: 0.26, damping: 0.25 } },
    ],
  },
  {
    id: 'radio-voice',
    name: 'Radio Voice',
    category: 'Broadcast',
    description: 'Broadcast-ready proximity warmth, heavy leveling, and crisp diction.',
    autoTune: { enabled: false },
    effects: [
      { type: 'noiseGate', name: 'Noise Gate', enabled: true, params: { thresholdDb: -48, attackMs: 3, releaseMs: 100 } },
      { type: 'highPass', name: 'High-Pass Filter', enabled: true, params: { frequency: 75, q: 0.7 } },
      { type: 'eq', name: 'Broadcast EQ', enabled: true, params: { low: 4, mid: 2, high: 3 } },
      { type: 'compressor', name: 'Broadcast Comp', enabled: true, params: { threshold: -24, ratio: 8, attack: 0.002, release: 0.08 } },
      { type: 'limiter', name: 'Brickwall Limiter', enabled: true, params: { threshold: -2, ratio: 20 } },
    ],
  },
  {
    id: 'podcast-voice',
    name: 'Podcast Voice',
    category: 'Broadcast',
    description: 'Clean, noise-gated spoken word clarity with de-essing and gentle leveling.',
    autoTune: { enabled: false },
    effects: [
      { type: 'noiseGate', name: 'Noise Gate', enabled: true, params: { thresholdDb: -50, attackMs: 4, releaseMs: 120 } },
      { type: 'highPass', name: 'Rumble Cut', enabled: true, params: { frequency: 90, q: 0.7 } },
      { type: 'deEsser', name: 'De-Esser', enabled: true, params: { frequency: 6200, reduction: -5 } },
      { type: 'compressor', name: 'Voice Leveler', enabled: true, params: { threshold: -18, ratio: 4, attack: 0.008, release: 0.14 } },
    ],
  },
  {
    id: 'natural-vocal',
    name: 'Natural Vocal',
    category: 'Acoustic',
    description: 'Minimalist chain preserving pure microphone character.',
    autoTune: { enabled: true, style: 'natural', retuneSpeedMs: 110, correctionStrength: 0.5, humanize: 0.8 },
    effects: [
      { type: 'highPass', name: 'High-Pass Filter', enabled: true, params: { frequency: 75, q: 0.7 } },
      { type: 'compressor', name: 'Gentle Comp', enabled: true, params: { threshold: -16, ratio: 2.5, attack: 0.015, release: 0.2 } },
    ],
  },
];

const emptySteps = (n: number) => Array(n).fill(false);
const defaultVel = (n: number) => Array(n).fill(0.85);
const default808Notes = (n: number) => Array(n).fill(36); // C2

function makePatternFromStrings(
  id: string,
  name: string,
  genre: string,
  swing: number,
  map: Partial<Record<DrumVoiceId, string>>,
  bassNotes?: number[]
): BeatPattern {
  const voices: DrumVoiceId[] = ['kick', 'snare', 'hihat', 'openhat', 'clap', 'perc', 'bass808'];
  const steps = {} as Record<DrumVoiceId, boolean[]>;
  const velocities = {} as Record<DrumVoiceId, number[]>;
  for (const v of voices) {
    const str = map[v] || '................';
    steps[v] = str.split('').map((c) => c === 'x' || c === 'X');
    velocities[v] = str.split('').map((c) => (c === 'X' ? 1.0 : c === 'x' ? 0.78 : 0.8));
  }
  return {
    id,
    name,
    genre,
    stepsCount: 16,
    swing,
    steps,
    velocities,
    bass808Notes: bassNotes || default808Notes(16),
  };
}

export const BEAT_PRESETS: Record<string, BeatPattern> = {
  Trap: makePatternFromStrings(
    'trap',
    'Metro Trap Bounce',
    'Trap',
    0.05,
    {
      kick: 'X.....x...X.....',
      snare: '....X.......X...',
      hihat: 'x.x.x.xxx.x.x.xx',
      openhat: '..x.......x.....',
      clap: '....X.......X...',
      perc: '.......x......x.',
      bass808: 'X.....x...X..x..',
    },
    [36, 36, 36, 36, 36, 36, 39, 36, 36, 36, 41, 36, 36, 34, 36, 36]
  ),
  Drill: makePatternFromStrings(
    'drill',
    'UK/NY Drill',
    'Drill',
    0.08,
    {
      kick: 'X.......x..x....',
      snare: '....X........X..',
      hihat: 'x..x..x.x..x..x.',
      openhat: '......x.......x.',
      clap: '....X........X..',
      perc: '..x.......x.....',
      bass808: 'X.......x..x..x.',
    },
    [36, 36, 36, 36, 36, 36, 36, 36, 43, 36, 36, 39, 36, 36, 48, 36]
  ),
  'Hip-Hop': makePatternFromStrings(
    'hiphop',
    'Boom Bap Classic',
    'Hip-Hop',
    0.22,
    {
      kick: 'X..x...x..X.....',
      snare: '....X.......X...',
      hihat: 'x.x.x.x.x.x.x.x.',
      openhat: '..............x.',
      clap: '................',
      perc: '..x......x......',
      bass808: 'X.........X.....',
    }
  ),
  Rap: makePatternFromStrings(
    'rap',
    'Modern Rap 808',
    'Rap',
    0.04,
    {
      kick: 'X..x....X..x....',
      snare: '....X.......X...',
      hihat: 'xxxxxxxxxxxxxxxx',
      openhat: '....x.......x...',
      clap: '....X.......X...',
      perc: '.......x........',
      bass808: 'X..x....X..x....',
    }
  ),
  'R&B': makePatternFromStrings(
    'rnb',
    'Late Night R&B',
    'R&B',
    0.16,
    {
      kick: 'X.....x...x.....',
      snare: '....X.......X...',
      hihat: 'x.x.x.x.x.x.x.x.',
      openhat: '..x.............',
      clap: '....x.......x...',
      perc: '.........x....x.',
      bass808: 'X.....x...x.....',
    }
  ),
  Afrobeat: makePatternFromStrings(
    'afrobeat',
    'Afrobeats Groove',
    'Afrobeat',
    0.14,
    {
      kick: 'X..x..x...x..x..',
      snare: '....x..x....x...',
      hihat: 'x.xxx.xxx.xxx.xx',
      openhat: '......x.......x.',
      clap: '....X.......X...',
      perc: 'x..x..x..x..x..x',
      bass808: 'X.....x...x.....',
    }
  ),
  Pop: makePatternFromStrings(
    'pop',
    'Modern Pop Drive',
    'Pop',
    0.0,
    {
      kick: 'X...X...X...X...',
      snare: '....X.......X...',
      hihat: 'x.x.x.x.x.x.x.x.',
      openhat: '..x...x...x...x.',
      clap: '....X.......X...',
      perc: '................',
      bass808: 'X...x...X...x...',
    }
  ),
  Electronic: makePatternFromStrings(
    'electronic',
    'Four-on-the-Floor Club',
    'Electronic',
    0.0,
    {
      kick: 'X...X...X...X...',
      snare: '....X.......X...',
      hihat: '..x...x...x...x.',
      openhat: '..X...X...X...X.',
      clap: '....X.......X...',
      perc: '.x.x.x.x.x.x.x.x',
      bass808: 'X.x.X.x.X.x.X.x.',
    }
  ),
};

export function createEmptyBeatPattern(): BeatPattern {
  return {
    id: 'custom',
    name: 'Custom Pattern',
    genre: 'Trap',
    stepsCount: 16,
    swing: 0.05,
    steps: {
      kick: emptySteps(16),
      snare: emptySteps(16),
      hihat: emptySteps(16),
      openhat: emptySteps(16),
      clap: emptySteps(16),
      perc: emptySteps(16),
      bass808: emptySteps(16),
    },
    velocities: {
      kick: defaultVel(16),
      snare: defaultVel(16),
      hihat: defaultVel(16),
      openhat: defaultVel(16),
      clap: defaultVel(16),
      perc: defaultVel(16),
      bass808: defaultVel(16),
    },
    bass808Notes: default808Notes(16),
  };
}
