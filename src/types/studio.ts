export type NoteName = 'C' | 'C#' | 'D' | 'D#' | 'E' | 'F' | 'F#' | 'G' | 'G#' | 'A' | 'A#' | 'B';

export type ScaleType =
  | 'chromatic'
  | 'major'
  | 'minor'
  | 'harmonicMinor'
  | 'dorian'
  | 'phrygian'
  | 'pentatonicMajor'
  | 'pentatonicMinor'
  | 'blues';

export type AutoTuneStyle =
  | 'natural'
  | 'modernRap'
  | 'melodicTrap'
  | 'robotic'
  | 'rnb'
  | 'aggressive';

export interface AutoTuneConfig {
  enabled: boolean;
  key: NoteName;
  scale: ScaleType;
  retuneSpeedMs: number; // 0 (instant/hard) to 200 (natural)
  correctionStrength: number; // 0 to 1
  humanize: number; // 0 to 1
  formantShift: number; // -12 to +12 semitones
  formantPreserve: boolean;
  style: AutoTuneStyle;
}

export interface PitchTelemetry {
  detectedHz: number;
  detectedNote: string;
  targetHz: number;
  targetNote: string;
  centsOff: number;
  confidence: number;
  rms: number;
  peak: number;
  stabilityScore: number;
}

export type EffectType =
  | 'autotune'
  | 'pitchShifter'
  | 'formantShifter'
  | 'eq'
  | 'parametricEq'
  | 'compressor'
  | 'limiter'
  | 'noiseGate'
  | 'deEsser'
  | 'highPass'
  | 'lowPass'
  | 'reverb'
  | 'delay'
  | 'echo'
  | 'chorus'
  | 'flanger'
  | 'phaser'
  | 'distortion'
  | 'saturation'
  | 'vocalDoubler'
  | 'stereoWidth';

export interface EffectInstance {
  id: string;
  type: EffectType;
  name: string;
  enabled: boolean;
  params: Record<string, number | boolean | string>;
}

export interface AudioClip {
  id: string;
  trackId: string;
  name: string;
  startTime: number; // timeline seconds
  offset: number; // offset inside source buffer (seconds)
  duration: number; // playable clip duration (seconds)
  sourceDuration: number; // full buffer duration
  bufferId: string;
  gain: number;
  color: string;
  peaks: number[]; // downsampled waveform peaks (-1..1 or 0..1)
}

export interface Track {
  id: string;
  name: string;
  type: 'audio' | 'vocal' | 'beat' | 'synth';
  color: string;
  volume: number; // 0..1.5 (1 = 0dB)
  pan: number; // -1..1
  muted: boolean;
  solo: boolean;
  armed: boolean;
  monitorInput: boolean;
  auxReverbSend: number; // 0..1
  auxDelaySend: number; // 0..1
  eqLow: number; // -12..12 dB
  eqMid: number; // -12..12 dB
  eqHigh: number; // -12..12 dB
  autoTune: AutoTuneConfig;
  effects: EffectInstance[];
  clips: AudioClip[];
}

export type DrumVoiceId = 'kick' | 'snare' | 'hihat' | 'openhat' | 'clap' | 'perc' | 'bass808';

export interface BeatPattern {
  id: string;
  name: string;
  genre: string;
  stepsCount: 16 | 32;
  swing: number; // 0..0.75
  steps: Record<DrumVoiceId, boolean[]>;
  velocities: Record<DrumVoiceId, number[]>;
  bass808Notes: number[]; // MIDI note numbers per step
}

export interface MidiNote {
  id: string;
  pitch: number; // MIDI 24..96
  startStep: number; // in 16th notes
  durationSteps: number;
  velocity: number; // 0..127
}

export type SynthPatch = 'lead' | 'pad' | 'bass808' | 'pluck' | 'keys';

export interface SynthConfig {
  patch: SynthPatch;
  oscType: OscillatorType;
  cutoffHz: number;
  resonance: number;
  attack: number;
  decay: number;
  sustain: number;
  release: number;
  volume: number;
}

export interface MasteringConfig {
  enabled: boolean;
  eqLowDb: number;
  eqMidDb: number;
  eqHighDb: number;
  compThresholdDb: number;
  compRatio: number;
  stereoWidth: number; // 0..2 (1 = normal)
  limiterCeilingDb: number; // -6..0 dB
  normalizeOnExport: boolean;
}

export interface VocalPreset {
  id: string;
  name: string;
  category: string;
  description: string;
  isCustom?: boolean;
  autoTune: Partial<AutoTuneConfig>;
  effects: Omit<EffectInstance, 'id'>[];
}

export interface LibrarySample {
  id: string;
  name: string;
  category: 'beat' | 'instrumental' | 'vocal' | 'oneshot';
  duration: number;
  sampleRate: number;
  favorite: boolean;
  playlist: string;
  bufferId: string;
  peaks: number[];
}

export interface StudioProject {
  id: string;
  name: string;
  bpm: number;
  key: NoteName;
  scale: ScaleType;
  metronomeEnabled: boolean;
  loopEnabled: boolean;
  loopStart: number;
  loopEnd: number;
  tracks: Track[];
  beatPattern: BeatPattern;
  midiNotes: MidiNote[];
  synthConfig: SynthConfig;
  mastering: MasteringConfig;
  moroccan?: MoroccanStudioConfig;
  updatedAt: number;
}

export type StudioView =
  | 'timeline'
  | 'recitation'
  | 'moroccan'
  | 'autotune'
  | 'beatmaker'
  | 'instruments'
  | 'mixer'
  | 'effects'
  | 'library'
  | 'mastering';

export type MaqamId =
  | 'rast'
  | 'bayati'
  | 'hijaz'
  | 'sika'
  | 'nahawand'
  | 'ajam'
  | 'kurd';

export type MoroccanInstrumentId =
  | 'oud'
  | 'guembri'
  | 'loutar'
  | 'ney'
  | 'violin'
  | 'flute'
  | 'trumpet'
  | 'bendir'
  | 'darbuka'
  | 'taarija'
  | 'qraqeb'
  | 'percussion';

export type MoroccanPercVoice =
  | 'bendir'
  | 'darbukaLow'
  | 'darbukaHigh'
  | 'taarija'
  | 'qraqeb'
  | 'handclap'
  | 'batterieKick'
  | 'batterieSnare'
  | 'batterieHihat'
  | 'batterieOpenHat'
  | 'batterieTom'
  | 'batterieCrash';

export interface MoroccanStudioConfig {
  enabled: boolean;
  genre: string;
  maqam: MaqamId;
  microtonalEnabled: boolean;
  melodicInstrument: 'oud' | 'guembri' | 'loutar' | 'ney' | 'violin' | 'flute' | 'trumpet';
  rhythmId: string;
  rhythmIntensity: number; // 0..1
  percSteps: Record<MoroccanPercVoice, boolean[]>;
  melodyPattern: { step: number; scaleDegree: number; duration: number }[];
}
