import {
  MaqamId,
  MoroccanPercVoice,
  MoroccanStudioConfig,
  NoteName,
  ScaleType,
} from '../types/studio';
import { NOTE_NAMES } from './musicTheory';

export const MOROCCAN_GENRES = [
  'Chaabi Marocain',
  'Rai Marocain',
  'Aita (العيطة)',
  'Gnawa (كناوة)',
  'Andalusian Moroccan Music (الطرب الأندلسي)',
  'Malhoun (الملحون)',
  'Amazigh Music',
  'Rif Music',
  'Ahidous',
  'Ahwach',
  'Moroccan Rap',
  'Moroccan Drill',
  'Moroccan Trap',
  'Moroccan Afrobeat',
  'Modern Moroccan Pop',
  'Fusion Moroccan Music',
] as const;

export interface MaqamDefinition {
  id: MaqamId;
  name: string;
  arabicName: string;
  /** Cents from root note (includes authentic quarter-tones like 150, 350, 850, 1050) */
  cents: number[];
  /** Closest 12-TET ScaleType for DAW Piano Roll & Auto-Tune fallback */
  closestScale: ScaleType;
  character: string;
  hasQuarterTones: boolean;
}

export const MAQAMAT: Record<MaqamId, MaqamDefinition> = {
  rast: {
    id: 'rast',
    name: 'Maqam Rast',
    arabicName: 'مقام الراست',
    cents: [0, 200, 350, 500, 700, 900, 1050],
    closestScale: 'major',
    character: 'Noble, bright, foundational Andalusian & Chaabi mode (quarter-flat 3rd & 7th)',
    hasQuarterTones: true,
  },
  bayati: {
    id: 'bayati',
    name: 'Maqam Bayati',
    arabicName: 'مقام البياتي',
    cents: [0, 150, 300, 500, 700, 800, 1000],
    closestScale: 'dorian',
    character: 'Warm, soulful, deeply Moroccan Aita, Malhoun & folk mode (quarter-flat 2nd)',
    hasQuarterTones: true,
  },
  hijaz: {
    id: 'hijaz',
    name: 'Maqam Hijaz',
    arabicName: 'مقام الحجاز',
    cents: [0, 100, 400, 500, 700, 800, 1000],
    closestScale: 'phrygian',
    character: 'Dramatic, spiritual, Andalusian & modern Moroccan Trap/Drill favorite',
    hasQuarterTones: false,
  },
  sika: {
    id: 'sika',
    name: 'Maqam Sika',
    arabicName: 'مقام السيكاه',
    cents: [0, 150, 350, 500, 700, 850, 1050],
    closestScale: 'phrygian',
    character: 'Intimate, emotional quarter-tone mode used in Malhoun & Andalusian',
    hasQuarterTones: true,
  },
  nahawand: {
    id: 'nahawand',
    name: 'Maqam Nahawand',
    arabicName: 'مقام النهاوند',
    cents: [0, 200, 300, 500, 700, 800, 1100],
    closestScale: 'harmonicMinor',
    character: 'Melancholic, romantic minor mode ideal for Rai, Pop & emotional piano',
    hasQuarterTones: false,
  },
  ajam: {
    id: 'ajam',
    name: 'Maqam Ajam',
    arabicName: 'مقام العجم',
    cents: [0, 200, 400, 500, 700, 900, 1100],
    closestScale: 'major',
    character: 'Festive, uplifting major mode used in Chaabi celebrations',
    hasQuarterTones: false,
  },
  kurd: {
    id: 'kurd',
    name: 'Maqam Kurd',
    arabicName: 'مقام الكرد',
    cents: [0, 100, 300, 500, 700, 800, 1000],
    closestScale: 'phrygian',
    character: 'Modern emotional minor mode popular in Moroccan Rap, Trap & Rai',
    hasQuarterTones: false,
  },
};

/**
 * Converts a scale degree (0..14) in a Maqam to frequency in Hz.
 * Distinguishes between authentic microtonal quarter-tone Maqam tuning
 * and 12-TET equal-tempered MIDI rounding.
 */
export function maqamDegreeToHz(
  degree: number,
  rootKey: NoteName,
  maqamId: MaqamId,
  microtonalEnabled: boolean,
  baseOctave = 3
): number {
  const maqam = MAQAMAT[maqamId];
  const rootIdx = NOTE_NAMES.indexOf(rootKey);
  const rootMidi = (baseOctave + 1) * 12 + rootIdx;

  const len = maqam.cents.length;
  const octaveOffset = Math.floor(degree / len);
  const idx = ((degree % len) + len) % len;
  const rawCents = maqam.cents[idx] + octaveOffset * 1200;

  // If microtonal is disabled, quantize to nearest 100 cents (12-TET equal temperament)
  const finalCents = microtonalEnabled ? rawCents : Math.round(rawCents / 100) * 100;
  const rootHz = 440 * Math.pow(2, (rootMidi - 69) / 12);
  return rootHz * Math.pow(2, finalCents / 1200);
}

export const MOROCCAN_INSTRUMENTS_INFO = [
  { id: 'oud', name: 'Oud', arabic: 'العود', role: 'Melodic plucked lute' },
  { id: 'guembri', name: 'Guembri / Sintir', arabic: 'الكمبري', role: 'Gnawa bass lute' },
  { id: 'loutar', name: 'Moroccan Loutar', arabic: 'اللوطار', role: 'Amazigh & Chaabi plucked string' },
  { id: 'ney', name: 'Ney', arabic: 'الناي', role: 'Breathy reed flute' },
  { id: 'violin', name: 'Moroccan Violin', arabic: 'الكمان', role: 'Andalusian & Chaabi bowed string' },
  { id: 'flute', name: 'Gasba / Moroccan Flute', arabic: 'القصبة', role: 'Rai & Atlas wind melody' },
  { id: 'trumpet', name: 'Trumpet (Trompette)', arabic: 'البوق / الطرمبيط', role: 'Chaabi & Brass fanfare' },
  { id: 'bendir', name: 'Bendir', arabic: 'البندير', role: 'Frame drum with snare buzz' },
  { id: 'darbuka', name: 'Darbuka', arabic: 'الدربوكة', role: 'Goblet drum (Doum / Tek)' },
  { id: 'taarija', name: "Ta'arija", arabic: 'التعريجة', role: 'Clay percussion accent' },
  { id: 'qraqeb', name: 'Qraqeb', arabic: 'القراقب', role: 'Gnawa iron castanets' },
  { id: 'percussion', name: 'Traditional Handclap / Tbal', arabic: 'إيقاع تقليدي', role: 'Group rhythmic pulse' },
] as const;

export interface MoroccanRhythmPreset {
  id: string;
  name: string;
  region: string;
  bpm: number;
  swing: number;
  steps: Record<MoroccanPercVoice, boolean[]>;
}

function makePercRow(str: string): boolean[] {
  return str.split('').map((c) => c === 'x' || c === 'X');
}

const EMPTY_16 = makePercRow('................');

export const MOROCCAN_BATTERIE_GROOVES: Record<
  string,
  Partial<Record<MoroccanPercVoice, boolean[]>>
> = {
  chaabiModern: {
    batterieKick: makePercRow('X.....x...X.....'),
    batterieSnare: makePercRow('....X.......X...'),
    batterieHihat: makePercRow('x.x.x.x.x.x.x.x.'),
    batterieOpenHat: makePercRow('..............x.'),
    batterieTom: makePercRow('.......x......x.'),
    batterieCrash: makePercRow('X...............'),
  },
  trapFusion: {
    batterieKick: makePercRow('X..x....X..x....'),
    batterieSnare: makePercRow('....X.......X...'),
    batterieHihat: makePercRow('xxxxxxxxxxxxxxxx'),
    batterieOpenHat: makePercRow('..x.......x.....'),
    batterieTom: makePercRow('................'),
    batterieCrash: makePercRow('X...............'),
  },
  raiClub: {
    batterieKick: makePercRow('X...X...X...X...'),
    batterieSnare: makePercRow('....X.......X...'),
    batterieHihat: makePercRow('..x...x...x...x.'),
    batterieOpenHat: makePercRow('..X...X...X...X.'),
    batterieTom: makePercRow('.............x.x'),
    batterieCrash: makePercRow('X...............'),
  },
};

export const MOROCCAN_RHYTHMS: Record<string, MoroccanRhythmPreset> = {
  chaabi: {
    id: 'chaabi',
    name: 'Chaabi 6/8 & 2/4 Drive',
    region: 'Casablanca / Marrakech / Rabat',
    bpm: 124,
    swing: 0.14,
    steps: {
      bendir: makePercRow('X..x..X...x.X...'),
      darbukaLow: makePercRow('X.....x.X.......'),
      darbukaHigh: makePercRow('..x.x...x.x.x.x.'),
      taarija: makePercRow('....x..x....x..x'),
      qraqeb: EMPTY_16,
      handclap: makePercRow('....X.......X...'),
      batterieKick: makePercRow('X.....x...X.....'),
      batterieSnare: makePercRow('....X.......X...'),
      batterieHihat: makePercRow('x.x.x.x.x.x.x.x.'),
      batterieOpenHat: EMPTY_16,
      batterieTom: EMPTY_16,
      batterieCrash: EMPTY_16,
    },
  },
  gnawa: {
    id: 'gnawa',
    name: 'Gnawa Lila (Qraqeb & Bendir)',
    region: 'Essaouira / Marrakech',
    bpm: 108,
    swing: 0.22,
    steps: {
      bendir: makePercRow('X.....X...x.....'),
      darbukaLow: makePercRow('X.........X.....'),
      darbukaHigh: EMPTY_16,
      taarija: EMPTY_16,
      qraqeb: makePercRow('x.xx.xx.xx.xx.xx'),
      handclap: makePercRow('....x.......x...'),
      batterieKick: EMPTY_16,
      batterieSnare: EMPTY_16,
      batterieHihat: EMPTY_16,
      batterieOpenHat: EMPTY_16,
      batterieTom: EMPTY_16,
      batterieCrash: EMPTY_16,
    },
  },
  aita: {
    id: 'aita',
    name: 'Aita Marsawiya / Haouzia',
    region: 'Abda / Doukkala / Chaouia',
    bpm: 118,
    swing: 0.18,
    steps: {
      bendir: makePercRow('X..x.xX...x.x...'),
      darbukaLow: makePercRow('X...x...X...x...'),
      darbukaHigh: makePercRow('..x...x...x...x.'),
      taarija: makePercRow('x.x.x.x.x.x.x.x.'),
      qraqeb: EMPTY_16,
      handclap: makePercRow('....X.......X...'),
      batterieKick: EMPTY_16,
      batterieSnare: EMPTY_16,
      batterieHihat: EMPTY_16,
      batterieOpenHat: EMPTY_16,
      batterieTom: EMPTY_16,
      batterieCrash: EMPTY_16,
    },
  },
  rai: {
    id: 'rai',
    name: 'Rai Groove (Gasba & Darbuka)',
    region: 'Oujda / Oriental',
    bpm: 102,
    swing: 0.1,
    steps: {
      bendir: makePercRow('X.....x...X.....'),
      darbukaLow: makePercRow('X..x....X..x....'),
      darbukaHigh: makePercRow('..x..x.x..x..x.x'),
      taarija: EMPTY_16,
      qraqeb: EMPTY_16,
      handclap: makePercRow('....X.......X...'),
      batterieKick: makePercRow('X...X...X...X...'),
      batterieSnare: makePercRow('....X.......X...'),
      batterieHihat: makePercRow('..x...x...x...x.'),
      batterieOpenHat: EMPTY_16,
      batterieTom: EMPTY_16,
      batterieCrash: EMPTY_16,
    },
  },
  andalusian: {
    id: 'andalusian',
    name: 'Andalusian Mizan (Darbuka & Tar)',
    region: 'Fes / Tetouan / Tangier',
    bpm: 92,
    swing: 0.04,
    steps: {
      bendir: makePercRow('X.......x...x...'),
      darbukaLow: makePercRow('X.....x...X.....'),
      darbukaHigh: makePercRow('..x.x...x...x.x.'),
      taarija: makePercRow('....x.......x...'),
      qraqeb: EMPTY_16,
      handclap: EMPTY_16,
      batterieKick: EMPTY_16,
      batterieSnare: EMPTY_16,
      batterieHihat: EMPTY_16,
      batterieOpenHat: EMPTY_16,
      batterieTom: EMPTY_16,
      batterieCrash: EMPTY_16,
    },
  },
  amazigh: {
    id: 'amazigh',
    name: 'Amazigh Ahidous / Ahwach',
    region: 'Middle & High Atlas / Souss',
    bpm: 116,
    swing: 0.16,
    steps: {
      bendir: makePercRow('X.x.X.x.X.x.X...'),
      darbukaLow: makePercRow('X.......X.......'),
      darbukaHigh: makePercRow('..x...x...x...x.'),
      taarija: EMPTY_16,
      qraqeb: EMPTY_16,
      handclap: makePercRow('X..x..X..x..X..x'),
      batterieKick: EMPTY_16,
      batterieSnare: EMPTY_16,
      batterieHihat: EMPTY_16,
      batterieOpenHat: EMPTY_16,
      batterieTom: EMPTY_16,
      batterieCrash: EMPTY_16,
    },
  },
};

export interface MoroccanPresetDefinition {
  id: string;
  name: string;
  genre: string;
  description: string;
  bpm: number;
  key: NoteName;
  maqam: MaqamId;
  microtonal: boolean;
  instrument: MoroccanStudioConfig['melodicInstrument'];
  rhythmId: string;
  beatGenre?: string; // Optional modern beat layer for fusion presets
  melodyPattern: { step: number; scaleDegree: number; duration: number }[];
}

export const MOROCCAN_PRESETS: MoroccanPresetDefinition[] = [
  {
    id: 'chaabi-wedding',
    name: 'Moroccan Chaabi Wedding',
    genre: 'Chaabi Marocain',
    description: 'High-energy 6/8 Chaabi Bendir, Taarija, Loutar & festive Maqam Rast.',
    bpm: 128,
    key: 'D',
    maqam: 'rast',
    microtonal: true,
    instrument: 'loutar',
    rhythmId: 'chaabi',
    melodyPattern: [
      { step: 0, scaleDegree: 0, duration: 2 },
      { step: 2, scaleDegree: 2, duration: 2 },
      { step: 4, scaleDegree: 4, duration: 2 },
      { step: 6, scaleDegree: 3, duration: 2 },
      { step: 8, scaleDegree: 2, duration: 2 },
      { step: 10, scaleDegree: 1, duration: 2 },
      { step: 12, scaleDegree: 0, duration: 4 },
    ],
  },
  {
    id: 'traditional-gnawa',
    name: 'Traditional Gnawa',
    genre: 'Gnawa (كناوة)',
    description: 'Deep Guembri bassline, Qraqeb metallic triplet groove & spiritual pentatonic feel.',
    bpm: 106,
    key: 'G',
    maqam: 'bayati',
    microtonal: false,
    instrument: 'guembri',
    rhythmId: 'gnawa',
    melodyPattern: [
      { step: 0, scaleDegree: 0, duration: 3 },
      { step: 3, scaleDegree: 2, duration: 2 },
      { step: 6, scaleDegree: 3, duration: 3 },
      { step: 10, scaleDegree: 4, duration: 2 },
      { step: 12, scaleDegree: 2, duration: 2 },
      { step: 14, scaleDegree: 0, duration: 2 },
    ],
  },
  {
    id: 'modern-gnawa-fusion',
    name: 'Modern Gnawa Fusion',
    genre: 'Fusion Moroccan Music',
    description: 'Gnawa Guembri & Qraqeb fused with punchy 808 Trap drums.',
    bpm: 122,
    key: 'C',
    maqam: 'kurd',
    microtonal: false,
    instrument: 'guembri',
    rhythmId: 'gnawa',
    beatGenre: 'Trap',
    melodyPattern: [
      { step: 0, scaleDegree: 0, duration: 3 },
      { step: 4, scaleDegree: 2, duration: 2 },
      { step: 8, scaleDegree: 4, duration: 2 },
      { step: 11, scaleDegree: 3, duration: 2 },
      { step: 14, scaleDegree: 1, duration: 2 },
    ],
  },
  {
    id: 'rai-romantic',
    name: 'Moroccan Rai Romantic',
    genre: 'Rai Marocain',
    description: 'Oujda-inspired Rai groove with Gasba/Flute melody in emotional Maqam Nahawand.',
    bpm: 98,
    key: 'A',
    maqam: 'nahawand',
    microtonal: false,
    instrument: 'flute',
    rhythmId: 'rai',
    beatGenre: 'R&B',
    melodyPattern: [
      { step: 0, scaleDegree: 4, duration: 3 },
      { step: 4, scaleDegree: 3, duration: 2 },
      { step: 6, scaleDegree: 2, duration: 2 },
      { step: 8, scaleDegree: 1, duration: 3 },
      { step: 12, scaleDegree: 0, duration: 4 },
    ],
  },
  {
    id: 'moroccan-drill-dark',
    name: 'Moroccan Drill Dark',
    genre: 'Moroccan Drill',
    description: 'Dark Maqam Hijaz Oud plucks layered over sliding UK/NY Drill 808s.',
    bpm: 142,
    key: 'C',
    maqam: 'hijaz',
    microtonal: false,
    instrument: 'oud',
    rhythmId: 'chaabi',
    beatGenre: 'Drill',
    melodyPattern: [
      { step: 0, scaleDegree: 0, duration: 2 },
      { step: 3, scaleDegree: 1, duration: 2 },
      { step: 6, scaleDegree: 2, duration: 2 },
      { step: 8, scaleDegree: 4, duration: 2 },
      { step: 11, scaleDegree: 2, duration: 2 },
      { step: 14, scaleDegree: 1, duration: 2 },
    ],
  },
  {
    id: 'moroccan-melodic-trap',
    name: 'Moroccan Melodic Trap',
    genre: 'Moroccan Trap',
    description: 'Atmospheric Maqam Kurd Ney & Trap 808s tailored for melodic Darija hooks.',
    bpm: 134,
    key: 'D',
    maqam: 'kurd',
    microtonal: false,
    instrument: 'ney',
    rhythmId: 'rai',
    beatGenre: 'Trap',
    melodyPattern: [
      { step: 0, scaleDegree: 4, duration: 4 },
      { step: 4, scaleDegree: 2, duration: 3 },
      { step: 8, scaleDegree: 1, duration: 3 },
      { step: 12, scaleDegree: 0, duration: 4 },
    ],
  },
  {
    id: 'moroccan-rap-street',
    name: 'Moroccan Rap Street',
    genre: 'Moroccan Rap',
    description: 'Hard-hitting Rap drums with subtle Loutar & Darbuka street accents.',
    bpm: 126,
    key: 'E',
    maqam: 'hijaz',
    microtonal: false,
    instrument: 'loutar',
    rhythmId: 'aita',
    beatGenre: 'Rap',
    melodyPattern: [
      { step: 0, scaleDegree: 0, duration: 2 },
      { step: 4, scaleDegree: 2, duration: 2 },
      { step: 8, scaleDegree: 1, duration: 2 },
      { step: 12, scaleDegree: 0, duration: 4 },
    ],
  },
  {
    id: 'andalusian-classical',
    name: 'Andalusian Classical',
    genre: 'Andalusian Moroccan Music (الطرب الأندلسي)',
    description: 'Authentic Fes/Tetouan Oud & Violin in quarter-tone Maqam Rast.',
    bpm: 88,
    key: 'C',
    maqam: 'rast',
    microtonal: true,
    instrument: 'oud',
    rhythmId: 'andalusian',
    melodyPattern: [
      { step: 0, scaleDegree: 0, duration: 2 },
      { step: 2, scaleDegree: 1, duration: 2 },
      { step: 4, scaleDegree: 2, duration: 2 },
      { step: 6, scaleDegree: 3, duration: 2 },
      { step: 8, scaleDegree: 4, duration: 3 },
      { step: 12, scaleDegree: 2, duration: 4 },
    ],
  },
  {
    id: 'amazigh-traditional',
    name: 'Amazigh Traditional',
    genre: 'Amazigh Music',
    description: 'Atlas Bendir & handclaps with Loutar pentatonic-bayati phrasing.',
    bpm: 116,
    key: 'D',
    maqam: 'bayati',
    microtonal: true,
    instrument: 'loutar',
    rhythmId: 'amazigh',
    melodyPattern: [
      { step: 0, scaleDegree: 0, duration: 2 },
      { step: 2, scaleDegree: 2, duration: 2 },
      { step: 4, scaleDegree: 3, duration: 2 },
      { step: 6, scaleDegree: 2, duration: 2 },
      { step: 8, scaleDegree: 4, duration: 2 },
      { step: 10, scaleDegree: 3, duration: 2 },
      { step: 12, scaleDegree: 0, duration: 4 },
    ],
  },
  {
    id: 'moroccan-emotional-piano',
    name: 'Moroccan Emotional Piano',
    genre: 'Modern Moroccan Pop',
    description: 'Expressive Maqam Nahawand & Violin/Ney ballad arrangement.',
    bpm: 84,
    key: 'A',
    maqam: 'nahawand',
    microtonal: false,
    instrument: 'violin',
    rhythmId: 'andalusian',
    beatGenre: 'R&B',
    melodyPattern: [
      { step: 0, scaleDegree: 0, duration: 4 },
      { step: 4, scaleDegree: 2, duration: 4 },
      { step: 8, scaleDegree: 4, duration: 4 },
      { step: 12, scaleDegree: 3, duration: 4 },
    ],
  },
  {
    id: 'moroccan-cinematic',
    name: 'Moroccan Cinematic Music',
    genre: 'Fusion Moroccan Music',
    description: 'Epic Ney & Oud in Maqam Hijaz with deep Bendir & atmospheric depth.',
    bpm: 94,
    key: 'D',
    maqam: 'hijaz',
    microtonal: false,
    instrument: 'ney',
    rhythmId: 'andalusian',
    melodyPattern: [
      { step: 0, scaleDegree: 0, duration: 4 },
      { step: 4, scaleDegree: 1, duration: 2 },
      { step: 6, scaleDegree: 2, duration: 2 },
      { step: 8, scaleDegree: 4, duration: 4 },
      { step: 12, scaleDegree: 3, duration: 4 },
    ],
  },
];

export const MOROCCAN_FUSION_RECIPES: {
  id: string;
  title: string;
  subtitle: string;
  presetId: string;
  beatGenre: string;
}[] = [
  { id: 'gnawa-trap', title: 'Moroccan Gnawa + Trap', subtitle: 'Guembri & Qraqeb + 808 Trap bounce', presetId: 'modern-gnawa-fusion', beatGenre: 'Trap' },
  { id: 'chaabi-rap', title: 'Chaabi + Modern Rap', subtitle: 'Loutar & Bendir + Rap drums', presetId: 'moroccan-rap-street', beatGenre: 'Rap' },
  { id: 'rai-afro', title: 'Moroccan Rai + Afrobeat', subtitle: 'Gasba Flute + Afrobeat groove', presetId: 'rai-romantic', beatGenre: 'Afrobeat' },
  { id: 'andalus-edm', title: 'Andalusian + Electronic', subtitle: 'Oud Maqam Rast + Four-on-the-floor', presetId: 'andalusian-classical', beatGenre: 'Electronic' },
  { id: 'amazigh-drill', title: 'Amazigh + Drill', subtitle: 'Atlas Loutar + Sliding Drill 808s', presetId: 'amazigh-traditional', beatGenre: 'Drill' },
  { id: 'oud-rnb', title: 'Moroccan Oud + R&B', subtitle: 'Soulful Oud Maqam Nahawand + R&B', presetId: 'moroccan-emotional-piano', beatGenre: 'R&B' },
  { id: 'guembri-house', title: 'Guembri + Deep House', subtitle: 'Hypnotic Guembri + Club 120 BPM', presetId: 'traditional-gnawa', beatGenre: 'Electronic' },
  { id: 'aita-pop', title: 'Aita + Modern Pop', subtitle: 'Taarija & Darbuka + Pop Kick', presetId: 'chaabi-wedding', beatGenre: 'Pop' },
];

export function createDefaultMoroccanConfig(): MoroccanStudioConfig {
  return {
    enabled: false,
    genre: 'Chaabi Marocain',
    maqam: 'rast',
    microtonalEnabled: true,
    melodicInstrument: 'oud',
    rhythmId: 'chaabi',
    rhythmIntensity: 0.85,
    percSteps: structuredClone(MOROCCAN_RHYTHMS.chaabi.steps),
    melodyPattern: structuredClone(MOROCCAN_PRESETS[0].melodyPattern),
  };
}

export type DarijaScript = 'arabic' | 'latin';
export type DarijaStyle =
  | 'rap'
  | 'chaabi'
  | 'rai'
  | 'romantic'
  | 'sad'
  | 'social'
  | 'traditional';

export function generateDarijaLyrics(
  style: DarijaStyle,
  script: DarijaScript,
  topic: string
): string {
  const theme = topic.trim() || 'الحياة و الحلم';

  const banks: Record<DarijaStyle, { arabic: string; latin: string }> = {
    rap: {
      arabic: `[Intro - طابع راب مغربي]\nكازا، الرباط، مراكش... الصوت طالع من القلب\n\n[Verse 1]\nبدينا من والو و الحلم فـ العين كبير (كبير)\nكنكتبو السطور و الطريق باقي طويل\nما كاين لا خوف لا تراجع، الرؤية صافية\nفـ الليل كنخدمو و القلوب ديالنا دافية\nعلى ${theme} كنهضرو بالصدق و الميزان\nكل كلمة طالعة من الواقع و الزمان\n\n[Chorus - اللازمة]\nديما الفوق، ما كاينش الاستسلام\nصوتنا مسموع فـ كل زنقة و كل حومام\nمغربي أصيل و الفلو كيجري فـ الدم\nغادي نوصلو بعيد و نحيّدو الهم`,
      latin: `[Intro - Moroccan Rap Flow]\nCasa, Rabat, Marrakech... sout tale3 men l-qalb\n\n[Verse 1]\nBdeena men walou w l-helm f l-3in kbir (kbir)\nKanktebou stour w triq baqi twil\nMa kayn la khouf la tarajo3, ro2ya safya\nF lil kankhedmou w l-qloub dyalna dafya\n3la ${theme} kanhedrou b sedq w l-mizan\nKol kelma tal3a men l-waqi3 w zman\n\n[Chorus]\nDima l-fouq, ma kaynch l-istislam\nSoutna mesmou3 f kol zenqa w kol houmam\nMaghribi asil w l-flow kayjri f dem\nGhadi nwesslou b3id w nhaydou l-hemm`,
    },
    chaabi: {
      arabic: `[موال شعبي]\nأيا ليالي الفرح دوري علينا بالخير\nو يا طير الحمام سلم على كل غالي\n\n[اللازمة]\nالليلة ليلة زاهية و القلوب فرحانة\nصوت البندير و العود يجمعنا معانا\nعلى ${theme} نغنيو و نزيدو النشاط\nمرحبا بالاحباب فـ هاد البساط\n\n[كوبلي]\nدارت الأيام و بقات المحبة ديما حية\nالضحكة فـ الوجوه و النية صافية نقية`,
      latin: `[Mawwal Chaabi]\nAya lyali l-ferh douri 3lina b l-khir\nW ya tir l-hmam sellem 3la kol ghali\n\n[Refrain]\nLila lila zahya w l-qloub ferhana\nSout l-bendir w l-3oud yjma3na m3ana\n3la ${theme} nghaniw w nzidou n-nachat\nMarhba b l-ahbab f had l-bisat\n\n[Couplet]\nDart l-iyam w bqat l-mahabba dima hayya\nDahka f l-wjouh w n-niya safya nqiyya`,
    },
    rai: {
      arabic: `[Intro - راي مغربي]\nآه يا ليلي... واه يا ليلي\n\n[Verse 1]\nسهران بوحدي و النجوم شاهدين عليا\nصورتك فـ بالي ما غابتش على عينيا\nعلى ${theme} قلبي كيتكلم بالسكات\nو الذكريات كترجع من داك الشي اللي فات\n\n[Chorus]\nيا عمري لا تغيبي عليا، راني نسيت النوم\nبغيتك حدايا تداوي جراح اليوم`,
      latin: `[Intro - Rai Marocain]\nAh ya lili... wah ya lili\n\n[Verse 1]\nSehran bouhdi w njoum chahdin 3liya\nSourtek f bali ma ghabtch 3la 3iniya\n3la ${theme} qalbi kaytkellem b s-skat\nW dikrayat katrja3 men dakchi li fat\n\n[Chorus]\nYa 3omri la tghibi 3liya, rani nsit n-noum\nBghitek hdaya tdawi jrah l-youm`,
    },
    romantic: {
      arabic: `[Verse 1]\nنظرة من عينيك كتنسيني هموم الدنيا\nضحكتك نوارة ضوات عليا الثنية\nمعاك كل لحظة كتولي أغنية\nو ${theme} بيناتنا قصة أبدية\n\n[Chorus]\nنتيا قمري فـ الليل الطويل\nحبك فـ قلبي صافي و أصيل`,
      latin: `[Verse 1]\nNadra men 3inik katnassini hmoum d-denya\nDahektak nwara dawat 3liya t-tanya\nM3ak kol lahda katweli oghniya\nW ${theme} binatna qissa abadiya\n\n[Chorus]\nNtiya qamri f l-lil t-twil\nHobbek f qalbi safi w asil`,
    },
    sad: {
      arabic: `[Verse 1]\nالشتا كطيح و الشوارع خاوية\nكنمشي بوحدي و الذكريات باقية\nحكاية ${theme} خلات غصة فـ الكلام\nو الوقت كيجري و ما كينساش الألم\n\n[Chorus]\nيا قلبي صبر، لابد يطلع النهار\nو بعد الليل الطويل تجي الأنوار`,
      latin: `[Verse 1]\nChta kattih w chwari3 khawya\nKanmchi bouhdi w dikrayat baqya\nHkayat ${theme} khellat ghossa f l-klam\nW l-waqt kayjri w ma kaynsach l-alam\n\n[Chorus]\nYa qalbi sber, labodda ytla3 n-nhar\nW ba3d l-lil t-twil tji l-anwar`,
    },
    social: {
      arabic: `[Verse 1]\nالشباب فـ الحومة كيقلب على طريقو\nكل واحد حامل همو و باغي يحقق حلمو\nكنهضرو على ${theme} بعين الصواب\nالصبر و الخدمة هما مفتاح كل باب\n\n[Chorus]\nيد فـ يد نبنيو غدا زوين\nبلادنا زينة و الخير جاي مع السنين`,
      latin: `[Verse 1]\nChabab f l-houma kayqelleb 3la triqou\nKol wahed hamel hemmou w baghi yhqaq helmou\nKanhedrou 3la ${theme} b 3in s-swab\nSber w l-khedma houma meftah kol bab\n\n[Chorus]\nYed f yed nebniw ghedda zwin\nBladna zina w l-khir jay m3a s-snin`,
    },
    traditional: {
      arabic: `[زجل و ملحون تقليدي]\nيا ساكني القلوب بذكركم طاب المقام\nو زان النغم بالعود و الناي و السلام\nفـ ${theme} عبرة لأهل المعاني و الكرام\nتبقى الأصالة تاج على طول الأيام`,
      latin: `[Zajal & Malhoun Traditionnel]\nYa sakini l-qloub b dikrkoum tab l-maqam\nW zan n-nagham b l-3oud w n-nay w s-salam\nF ${theme} 3ibra l ahl l-ma3ani w l-kiram\nTebqa l-asala taj 3la toul l-iyam`,
    },
  };

  return banks[style][script];
}
