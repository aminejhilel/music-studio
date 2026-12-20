import {
  AutoTuneConfig,
  DrumVoiceId,
  MoroccanPercVoice,
  MoroccanStudioConfig,
  PitchTelemetry,
  StudioProject,
  Track,
} from '../types/studio';
import { buildEffectNode, BuiltEffectNode, createImpulseResponse } from './effectsFactory';
import { triggerDrumVoice, triggerMetronomeClick } from './drumSynth';
import { triggerSynthNote } from './polySynth';
import { triggerMoroccanMelodicInstrument, triggerMoroccanPercussion } from './moroccanInstruments';
import { hzToNoteInfo, NOTE_NAMES } from '../utils/musicTheory';
import { maqamDegreeToHz } from '../utils/moroccanMusic';

export interface MicSettings {
  deviceId: string;
  inputGain: number; // 0..2.5
  noiseSuppression: boolean;
  echoCancellation: boolean;
  autoGainControl: boolean;
  monitoring: boolean;
}

export interface TrackMeters {
  rms: number;
  peak: number;
  clipped: boolean;
}

export class StudioAudioEngine {
  public ctx: AudioContext | null = null;
  private workletsLoaded = false;

  // Master bus
  private masterSum: GainNode | null = null;
  private masterEqLow: BiquadFilterNode | null = null;
  private masterEqMid: BiquadFilterNode | null = null;
  private masterEqHigh: BiquadFilterNode | null = null;
  private masterComp: DynamicsCompressorNode | null = null;
  private masterLim: DynamicsCompressorNode | null = null;
  private masterGain: GainNode | null = null;
  public masterAnalyser: AnalyserNode | null = null;

  // Aux buses
  private auxReverbSend: GainNode | null = null;
  private auxDelaySend: GainNode | null = null;

  // Per-track live nodes
  private trackAnalysers = new Map<string, AnalyserNode>();
  private trackGains = new Map<string, GainNode>();
  private trackPanners = new Map<string, StereoPannerNode>();

  // Microphone & live Auto-Tune graph
  private micStream: MediaStream | null = null;
  private micSource: MediaStreamAudioSourceNode | null = null;
  private micGainNode: GainNode | null = null;
  private liveAutoTuneNode: AudioWorkletNode | null = null;
  private liveRecorderNode: AudioWorkletNode | null = null;
  private liveMonitorGain: GainNode | null = null;
  private liveFxNodes: BuiltEffectNode[] = [];
  private liveFxTail: AudioNode | null = null;

  // Recording buffers
  private isRecording = false;
  private isPaused = false;
  private recLeftChunks: Float32Array[] = [];
  private recRightChunks: Float32Array[] = [];
  private recStartTimeSec = 0;

  // Playback state
  private activeSources: AudioBufferSourceNode[] = [];
  private activeTrackCleanups: (() => void)[] = [];
  private schedulerTimer: number | null = null;
  private playStartCtxTime = 0;
  private playStartOffsetSec = 0;
  private lastScheduledStep = -1;
  private isPlaying = false;

  // Callbacks
  public onPitchTelemetry?: (t: PitchTelemetry) => void;
  public onInputMeter?: (rms: number, peak: number) => void;
  public onDevicesChanged?: (devices: MediaDeviceInfo[]) => void;
  public onError?: (msg: string) => void;

  private stabilityHistory: number[] = [];

  async init(): Promise<AudioContext> {
    if (!this.ctx) {
      this.ctx = new AudioContext({ latencyHint: 'interactive' });
      this.setupMasterBus(this.ctx);

      if (navigator.mediaDevices) {
        navigator.mediaDevices.addEventListener('devicechange', async () => {
          const list = await this.getAudioInputDevices();
          this.onDevicesChanged?.(list);
        });
      }
    }

    if (this.ctx.state === 'suspended') {
      await this.ctx.resume();
    }

    if (!this.workletsLoaded) {
      try {
        await Promise.all([
          this.ctx.audioWorklet.addModule('/worklets/autotune-processor.js'),
          this.ctx.audioWorklet.addModule('/worklets/recorder-processor.js'),
          this.ctx.audioWorklet.addModule('/worklets/noise-gate-processor.js'),
        ]);
        this.workletsLoaded = true;
      } catch (err) {
        console.error('Failed to load AudioWorklets:', err);
        this.onError?.('AudioWorklet loading failed. Ensure you are serving over localhost or HTTPS.');
      }
    }

    return this.ctx;
  }

  private setupMasterBus(ctx: AudioContext): void {
    this.masterSum = ctx.createGain();
    this.masterEqLow = ctx.createBiquadFilter();
    this.masterEqLow.type = 'lowshelf';
    this.masterEqLow.frequency.value = 120;

    this.masterEqMid = ctx.createBiquadFilter();
    this.masterEqMid.type = 'peaking';
    this.masterEqMid.frequency.value = 1400;

    this.masterEqHigh = ctx.createBiquadFilter();
    this.masterEqHigh.type = 'highshelf';
    this.masterEqHigh.frequency.value = 7500;

    this.masterComp = ctx.createDynamicsCompressor();
    this.masterComp.threshold.value = -14;
    this.masterComp.ratio.value = 2.5;
    this.masterComp.attack.value = 0.01;
    this.masterComp.release.value = 0.15;

    this.masterLim = ctx.createDynamicsCompressor();
    this.masterLim.threshold.value = -1.0;
    this.masterLim.ratio.value = 20;
    this.masterLim.attack.value = 0.001;
    this.masterLim.release.value = 0.05;

    this.masterGain = ctx.createGain();
    this.masterGain.gain.value = 0.92;

    this.masterAnalyser = ctx.createAnalyser();
    this.masterAnalyser.fftSize = 2048;
    this.masterAnalyser.smoothingTimeConstant = 0.78;

    this.masterSum.connect(this.masterEqLow);
    this.masterEqLow.connect(this.masterEqMid);
    this.masterEqMid.connect(this.masterEqHigh);
    this.masterEqHigh.connect(this.masterComp);
    this.masterComp.connect(this.masterLim);
    this.masterLim.connect(this.masterGain);
    this.masterGain.connect(this.masterAnalyser);
    this.masterAnalyser.connect(ctx.destination);

    // Aux Reverb
    this.auxReverbSend = ctx.createGain();
    const conv = ctx.createConvolver();
    conv.buffer = createImpulseResponse(ctx, 2.4, 2.4, 0.35);
    const revReturn = ctx.createGain();
    revReturn.gain.value = 0.7;
    this.auxReverbSend.connect(conv);
    conv.connect(revReturn);
    revReturn.connect(this.masterSum);

    // Aux Delay
    this.auxDelaySend = ctx.createGain();
    const delay = ctx.createDelay(2.0);
    delay.delayTime.value = 0.375;
    const fb = ctx.createGain();
    fb.gain.value = 0.35;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 3000;
    const delReturn = ctx.createGain();
    delReturn.gain.value = 0.65;
    this.auxDelaySend.connect(delay);
    delay.connect(lp);
    lp.connect(fb);
    fb.connect(delay);
    lp.connect(delReturn);
    delReturn.connect(this.masterSum);
  }

  async getAudioInputDevices(): Promise<MediaDeviceInfo[]> {
    if (!navigator.mediaDevices?.enumerateDevices) return [];
    const devices = await navigator.mediaDevices.enumerateDevices();
    return devices.filter((d) => d.kind === 'audioinput');
  }

  async startMicrophone(settings: MicSettings, autoTune: AutoTuneConfig, armedTrack?: Track): Promise<void> {
    const ctx = await this.init();
    this.stopMicrophone();

    try {
      const constraints: MediaStreamConstraints = {
        audio: {
          deviceId: settings.deviceId ? { exact: settings.deviceId } : undefined,
          echoCancellation: settings.echoCancellation,
          noiseSuppression: settings.noiseSuppression,
          autoGainControl: settings.autoGainControl,
          channelCount: 1,
        },
      };
      this.micStream = await navigator.mediaDevices.getUserMedia(constraints);
      this.micSource = ctx.createMediaStreamSource(this.micStream);
      this.micGainNode = ctx.createGain();
      this.micGainNode.gain.value = settings.inputGain;

      // AutoTune AudioWorklet
      this.liveAutoTuneNode = new AudioWorkletNode(ctx, 'autotune-processor');
      this.updateLiveAutoTune(autoTune);
      this.liveAutoTuneNode.port.onmessage = (e) => {
        if (e.data?.type === 'telemetry') {
          const d = e.data;
          const detInfo = hzToNoteInfo(d.detectedHz);
          const tgtInfo = hzToNoteInfo(d.targetHz);
          if (d.confidence > 0.55) {
            this.stabilityHistory.push(Math.abs(d.centsOff));
            if (this.stabilityHistory.length > 30) this.stabilityHistory.shift();
          }
          const avgErr =
            this.stabilityHistory.length > 0
              ? this.stabilityHistory.reduce((a, b) => a + b, 0) / this.stabilityHistory.length
              : 0;
          const stabilityScore = Math.max(0, Math.min(100, Math.round(100 - avgErr * 1.5)));

          this.onPitchTelemetry?.({
            detectedHz: d.detectedHz,
            detectedNote: detInfo.note,
            targetHz: d.targetHz,
            targetNote: tgtInfo.note,
            centsOff: Math.round(d.centsOff),
            confidence: d.confidence,
            rms: d.rms,
            peak: d.peak,
            stabilityScore,
          });
        }
      };

      // Recorder AudioWorklet
      this.liveRecorderNode = new AudioWorkletNode(ctx, 'recorder-processor');
      this.liveRecorderNode.port.onmessage = (e) => {
        if (e.data?.type === 'chunk' && this.isRecording && !this.isPaused) {
          this.recLeftChunks.push(new Float32Array(e.data.left));
          this.recRightChunks.push(new Float32Array(e.data.right));
        } else if (e.data?.type === 'meter') {
          this.onInputMeter?.(e.data.rms, e.data.peak);
        }
      };

      this.liveMonitorGain = ctx.createGain();
      this.liveMonitorGain.gain.value = settings.monitoring ? 0.9 : 0.0;

      // Connect Mic -> Gain -> AutoTune -> [Track FX] -> Recorder -> Monitor -> Master
      this.micSource.connect(this.micGainNode);
      this.micGainNode.connect(this.liveAutoTuneNode);
      this.rebuildLiveFxChain(armedTrack);
      this.liveRecorderNode.connect(this.liveMonitorGain);
      if (this.masterSum) {
        this.liveMonitorGain.connect(this.masterSum);
      }

      // Refresh devices list now that permission is granted
      const devices = await this.getAudioInputDevices();
      this.onDevicesChanged?.(devices);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Microphone access denied or unavailable.';
      this.onError?.(msg);
      throw err;
    }
  }

  rebuildLiveFxChain(track?: Track): void {
    if (!this.ctx || !this.liveAutoTuneNode || !this.liveRecorderNode) return;
    this.liveFxNodes.forEach((n) => n.cleanup?.());
    this.liveFxNodes = [];
    try {
      this.liveAutoTuneNode.disconnect();
      this.liveFxTail?.disconnect();
    } catch {}

    let tail: AudioNode = this.liveAutoTuneNode;
    if (track) {
      for (const fx of track.effects) {
        if (!fx.enabled) continue;
        const built = buildEffectNode(this.ctx, fx, true);
        this.liveFxNodes.push(built);
        tail.connect(built.input);
        tail = built.output;
      }
    }
    this.liveFxTail = tail;
    tail.connect(this.liveRecorderNode);
  }

  updateMicSettings(settings: Partial<MicSettings>): void {
    if (this.micGainNode && settings.inputGain !== undefined) {
      this.micGainNode.gain.setTargetAtTime(settings.inputGain, this.ctx?.currentTime || 0, 0.02);
    }
    if (this.liveMonitorGain && settings.monitoring !== undefined) {
      this.liveMonitorGain.gain.setTargetAtTime(settings.monitoring ? 0.9 : 0, this.ctx?.currentTime || 0, 0.02);
    }
  }

  updateLiveAutoTune(config: AutoTuneConfig): void {
    if (!this.liveAutoTuneNode || !this.ctx) return;
    const p = this.liveAutoTuneNode.parameters;
    const t = this.ctx.currentTime;
    p.get('enabled')?.setValueAtTime(config.enabled ? 1 : 0, t);
    p.get('retuneSpeedMs')?.setValueAtTime(config.retuneSpeedMs, t);
    p.get('correctionStrength')?.setValueAtTime(config.correctionStrength, t);
    p.get('humanize')?.setValueAtTime(config.humanize, t);
    p.get('formantShift')?.setValueAtTime(config.formantShift, t);
    p.get('rootKey')?.setValueAtTime(Math.max(0, NOTE_NAMES.indexOf(config.key)), t);
    this.liveAutoTuneNode.port.postMessage({ type: 'setScale', scale: config.scale });
  }

  stopMicrophone(): void {
    this.liveFxNodes.forEach((n) => n.cleanup?.());
    this.liveFxNodes = [];
    try {
      this.micSource?.disconnect();
      this.micGainNode?.disconnect();
      this.liveAutoTuneNode?.disconnect();
      this.liveRecorderNode?.disconnect();
      this.liveMonitorGain?.disconnect();
    } catch {}
    if (this.micStream) {
      this.micStream.getTracks().forEach((t) => t.stop());
    }
    this.micStream = null;
    this.micSource = null;
    this.liveAutoTuneNode = null;
    this.liveRecorderNode = null;
  }

  startRecording(timelineStartSec: number): void {
    if (!this.liveRecorderNode) return;
    this.recLeftChunks = [];
    this.recRightChunks = [];
    this.recStartTimeSec = timelineStartSec;
    this.isRecording = true;
    this.isPaused = false;
    this.liveRecorderNode.port.postMessage({ type: 'start' });
  }

  pauseRecording(): void {
    if (!this.liveRecorderNode || !this.isRecording) return;
    this.isPaused = true;
    this.liveRecorderNode.port.postMessage({ type: 'pause' });
  }

  resumeRecording(): void {
    if (!this.liveRecorderNode || !this.isRecording) return;
    this.isPaused = false;
    this.liveRecorderNode.port.postMessage({ type: 'resume' });
  }

  stopRecording(): { buffer: AudioBuffer | null; startTimeSec: number } {
    this.isRecording = false;
    this.isPaused = false;
    this.liveRecorderNode?.port.postMessage({ type: 'stop' });

    if (!this.ctx || this.recLeftChunks.length === 0) {
      return { buffer: null, startTimeSec: this.recStartTimeSec };
    }

    const totalLen = this.recLeftChunks.reduce((acc, c) => acc + c.length, 0);
    if (totalLen === 0) return { buffer: null, startTimeSec: this.recStartTimeSec };

    const buffer = this.ctx.createBuffer(2, totalLen, this.ctx.sampleRate);
    const ch0 = buffer.getChannelData(0);
    const ch1 = buffer.getChannelData(1);

    let offset = 0;
    for (let i = 0; i < this.recLeftChunks.length; i++) {
      ch0.set(this.recLeftChunks[i], offset);
      ch1.set(this.recRightChunks[i], offset);
      offset += this.recLeftChunks[i].length;
    }

    this.recLeftChunks = [];
    this.recRightChunks = [];
    return { buffer, startTimeSec: this.recStartTimeSec };
  }

  async decodeAudioFile(file: File): Promise<AudioBuffer> {
    const ctx = await this.init();
    const arrayBuf = await file.arrayBuffer();
    return await ctx.decodeAudioData(arrayBuf);
  }

  updateMastering(project: StudioProject): void {
    if (!this.ctx || !this.masterEqLow || !this.masterEqMid || !this.masterEqHigh || !this.masterComp || !this.masterLim) {
      return;
    }
    const m = project.mastering;
    const t = this.ctx.currentTime;
    if (m.enabled) {
      this.masterEqLow.gain.setTargetAtTime(m.eqLowDb, t, 0.02);
      this.masterEqMid.gain.setTargetAtTime(m.eqMidDb, t, 0.02);
      this.masterEqHigh.gain.setTargetAtTime(m.eqHighDb, t, 0.02);
      this.masterComp.threshold.setTargetAtTime(m.compThresholdDb, t, 0.02);
      this.masterComp.ratio.setTargetAtTime(m.compRatio, t, 0.02);
      this.masterLim.threshold.setTargetAtTime(m.limiterCeilingDb, t, 0.02);
    } else {
      this.masterEqLow.gain.setTargetAtTime(0, t, 0.02);
      this.masterEqMid.gain.setTargetAtTime(0, t, 0.02);
      this.masterEqHigh.gain.setTargetAtTime(0, t, 0.02);
      this.masterComp.ratio.setTargetAtTime(1, t, 0.02);
      this.masterLim.threshold.setTargetAtTime(0, t, 0.02);
    }
  }

  setMasterVolume(val: number): void {
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(val, this.ctx.currentTime, 0.02);
    }
  }

  async playProject(
    project: StudioProject,
    buffers: Map<string, AudioBuffer>,
    startOffsetSec: number,
    getLatestProject: () => StudioProject
  ): Promise<void> {
    const ctx = await this.init();
    this.stopPlayback();
    this.updateMastering(project);

    this.isPlaying = true;
    this.playStartCtxTime = ctx.currentTime + 0.03;
    this.playStartOffsetSec = startOffsetSec;

    const anySolo = project.tracks.some((t) => t.solo);

    // Schedule audio/vocal clips
    for (const track of project.tracks) {
      if (track.type === 'beat' || track.type === 'synth') continue;
      const audible = !track.muted && (!anySolo || track.solo);

      const trackIn = ctx.createGain();
      let tail: AudioNode = trackIn;

      for (const fx of track.effects) {
        if (!fx.enabled) continue;
        const built = buildEffectNode(ctx, fx, true);
        tail.connect(built.input);
        tail = built.output;
        if (built.cleanup) this.activeTrackCleanups.push(built.cleanup);
      }

      const eqL = ctx.createBiquadFilter();
      eqL.type = 'lowshelf';
      eqL.frequency.value = 180;
      eqL.gain.value = track.eqLow;

      const eqM = ctx.createBiquadFilter();
      eqM.type = 'peaking';
      eqM.frequency.value = 1200;
      eqM.gain.value = track.eqMid;

      const eqH = ctx.createBiquadFilter();
      eqH.type = 'highshelf';
      eqH.frequency.value = 6500;
      eqH.gain.value = track.eqHigh;

      const panner = ctx.createStereoPanner();
      panner.pan.value = track.pan;
      this.trackPanners.set(track.id, panner);

      const fader = ctx.createGain();
      fader.gain.value = audible ? track.volume : 0;
      this.trackGains.set(track.id, fader);

      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      this.trackAnalysers.set(track.id, analyser);

      tail.connect(eqL);
      eqL.connect(eqM);
      eqM.connect(eqH);
      eqH.connect(panner);
      panner.connect(fader);
      fader.connect(analyser);
      if (this.masterSum) analyser.connect(this.masterSum);

      if (this.auxReverbSend && track.auxReverbSend > 0) {
        const revS = ctx.createGain();
        revS.gain.value = track.auxReverbSend;
        fader.connect(revS);
        revS.connect(this.auxReverbSend);
      }
      if (this.auxDelaySend && track.auxDelaySend > 0) {
        const delS = ctx.createGain();
        delS.gain.value = track.auxDelaySend;
        fader.connect(delS);
        delS.connect(this.auxDelaySend);
      }

      for (const clip of track.clips) {
        const buf = buffers.get(clip.bufferId);
        if (!buf) continue;
        const clipEnd = clip.startTime + clip.duration;
        if (clipEnd <= startOffsetSec) continue;

        const src = ctx.createBufferSource();
        src.buffer = buf;
        const clipGain = ctx.createGain();
        clipGain.gain.value = clip.gain;
        src.connect(clipGain);
        clipGain.connect(trackIn);

        if (clip.startTime >= startOffsetSec) {
          src.start(
            this.playStartCtxTime + (clip.startTime - startOffsetSec),
            clip.offset,
            clip.duration
          );
        } else {
          const skip = startOffsetSec - clip.startTime;
          src.start(this.playStartCtxTime, clip.offset + skip, clip.duration - skip);
        }
        this.activeSources.push(src);
      }
    }

    // Lookahead scheduler for Beat Maker, Metronome, and MIDI Synth
    const stepDur = 60 / project.bpm / 4;
    this.lastScheduledStep = Math.floor(startOffsetSec / stepDur) - 1;

    this.schedulerTimer = window.setInterval(() => {
      if (!this.isPlaying || !this.ctx || !this.masterSum) return;
      const latest = getLatestProject();
      const sDur = 60 / latest.bpm / 4;
      const elapsed = this.ctx.currentTime - this.playStartCtxTime;
      const currentPos = this.playStartOffsetSec + Math.max(0, elapsed);
      const lookaheadPos = currentPos + 0.12;
      const targetStep = Math.floor(lookaheadPos / sDur);

      const beatTrack = latest.tracks.find((t) => t.type === 'beat');
      const synthTrack = latest.tracks.find((t) => t.type === 'synth');
      const anySoloNow = latest.tracks.some((t) => t.solo);

      while (this.lastScheduledStep < targetStep) {
        this.lastScheduledStep++;
        const stepIdx = this.lastScheduledStep;
        if (stepIdx < 0) continue;

        const patIdx = stepIdx % latest.beatPattern.stepsCount;
        const swingOffset = patIdx % 2 === 1 ? latest.beatPattern.swing * sDur : 0;
        const eventTime =
          this.playStartCtxTime + (stepIdx * sDur - this.playStartOffsetSec) + swingOffset;

        if (eventTime < this.ctx.currentTime - 0.02) continue;

        // Metronome on quarter notes
        if (latest.metronomeEnabled && patIdx % 4 === 0) {
          triggerMetronomeClick(this.ctx, this.masterSum, eventTime, patIdx % 16 === 0);
        }

        // Beat Maker
        if (beatTrack && !beatTrack.muted && (!anySoloNow || beatTrack.solo)) {
          const beatDest = this.getOrCreateBusGain(beatTrack);
          const voices = Object.keys(latest.beatPattern.steps) as DrumVoiceId[];
          for (const v of voices) {
            if (latest.beatPattern.steps[v][patIdx]) {
              triggerDrumVoice(
                this.ctx,
                beatDest,
                v,
                eventTime,
                latest.beatPattern.velocities[v][patIdx] ?? 0.85,
                latest.beatPattern.bass808Notes[patIdx] ?? 36
              );
            }
          }
        }

        // MIDI Synth notes starting on this step (looping 32 steps / 2 bars)
        if (synthTrack && !synthTrack.muted && (!anySoloNow || synthTrack.solo)) {
          const synthDest = this.getOrCreateBusGain(synthTrack);
          const loopStep = stepIdx % 32;
          for (const note of latest.midiNotes) {
            if (note.startStep === loopStep) {
              triggerSynthNote(
                this.ctx,
                synthDest,
                note.pitch,
                eventTime,
                note.durationSteps * sDur,
                note.velocity,
                latest.synthConfig
              );
            }
          }
        }

        // Moroccan Studio Percussion & Melodic Maqam Arrangement
        if (latest.moroccan?.enabled) {
          const m = latest.moroccan;
          const mStep = stepIdx % 16;
          const percVoices = Object.keys(m.percSteps) as MoroccanPercVoice[];
          for (const pv of percVoices) {
            if (m.percSteps[pv][mStep]) {
              triggerMoroccanPercussion(
                this.ctx,
                this.masterSum,
                pv,
                eventTime,
                0.85 * m.rhythmIntensity
              );
            }
          }
          for (const mn of m.melodyPattern) {
            if (mn.step === mStep) {
              const hz = maqamDegreeToHz(
                mn.scaleDegree,
                latest.key,
                m.maqam,
                m.microtonalEnabled,
                3
              );
              triggerMoroccanMelodicInstrument(
                this.ctx,
                this.masterSum,
                m.melodicInstrument,
                hz,
                eventTime,
                mn.duration * sDur,
                0.8
              );
            }
          }
        }
      }
    }, 25);
  }

  private getOrCreateBusGain(track: Track): AudioNode {
    if (!this.ctx || !this.masterSum) throw new Error('AudioContext not ready');
    let g = this.trackGains.get(track.id);
    if (!g) {
      g = this.ctx.createGain();
      g.gain.value = track.volume;
      const analyser = this.ctx.createAnalyser();
      analyser.fftSize = 256;
      g.connect(analyser);
      analyser.connect(this.masterSum);
      this.trackGains.set(track.id, g);
      this.trackAnalysers.set(track.id, analyser);
    }
    return g;
  }

  updateTrackMixLive(tracks: Track[]): void {
    if (!this.ctx) return;
    const anySolo = tracks.some((t) => t.solo);
    const now = this.ctx.currentTime;
    for (const t of tracks) {
      const g = this.trackGains.get(t.id);
      const p = this.trackPanners.get(t.id);
      const audible = !t.muted && (!anySolo || t.solo);
      if (g) g.gain.setTargetAtTime(audible ? t.volume : 0, now, 0.015);
      if (p) p.pan.setTargetAtTime(t.pan, now, 0.015);
    }
  }

  stopPlayback(): void {
    this.isPlaying = false;
    if (this.schedulerTimer !== null) {
      clearInterval(this.schedulerTimer);
      this.schedulerTimer = null;
    }
    for (const src of this.activeSources) {
      try {
        src.stop();
        src.disconnect();
      } catch {}
    }
    this.activeSources = [];
    for (const fn of this.activeTrackCleanups) {
      fn();
    }
    this.activeTrackCleanups = [];
  }

  getPlaybackPositionSec(): number {
    if (!this.isPlaying || !this.ctx) return this.playStartOffsetSec;
    return this.playStartOffsetSec + Math.max(0, this.ctx.currentTime - this.playStartCtxTime);
  }

  getMasterMeter(): TrackMeters {
    if (!this.masterAnalyser) return { rms: 0, peak: 0, clipped: false };
    const data = new Float32Array(this.masterAnalyser.fftSize);
    this.masterAnalyser.getFloatTimeDomainData(data);
    let sumSq = 0;
    let peak = 0;
    for (let i = 0; i < data.length; i++) {
      const v = Math.abs(data[i]);
      if (v > peak) peak = v;
      sumSq += data[i] * data[i];
    }
    return {
      rms: Math.sqrt(sumSq / data.length),
      peak,
      clipped: peak >= 0.99,
    };
  }

  getTrackMeter(trackId: string): TrackMeters {
    const an = this.trackAnalysers.get(trackId);
    if (!an) return { rms: 0, peak: 0, clipped: false };
    const data = new Float32Array(an.fftSize);
    an.getFloatTimeDomainData(data);
    let sumSq = 0;
    let peak = 0;
    for (let i = 0; i < data.length; i++) {
      const v = Math.abs(data[i]);
      if (v > peak) peak = v;
      sumSq += data[i] * data[i];
    }
    return {
      rms: Math.sqrt(sumSq / data.length),
      peak,
      clipped: peak >= 0.99,
    };
  }

  async previewDrum(voice: DrumVoiceId, midiNote = 36): Promise<void> {
    const ctx = await this.init();
    if (!this.masterSum) return;
    triggerDrumVoice(ctx, this.masterSum, voice, ctx.currentTime, 0.9, midiNote);
  }

  async previewSynthNote(midiPitch: number, durationSec = 0.35, config?: StudioProject['synthConfig']): Promise<void> {
    const ctx = await this.init();
    if (!this.masterSum || !config) return;
    triggerSynthNote(ctx, this.masterSum, midiPitch, ctx.currentTime, durationSec, 105, config);
  }

  async previewMoroccanNote(
    instrument: MoroccanStudioConfig['melodicInstrument'],
    freqHz: number,
    durationSec = 0.45
  ): Promise<void> {
    const ctx = await this.init();
    if (!this.masterSum) return;
    triggerMoroccanMelodicInstrument(ctx, this.masterSum, instrument, freqHz, ctx.currentTime, durationSec, 0.88);
  }

  async previewMoroccanPerc(voice: MoroccanPercVoice): Promise<void> {
    const ctx = await this.init();
    if (!this.masterSum) return;
    triggerMoroccanPercussion(ctx, this.masterSum, voice, ctx.currentTime, 0.9);
  }

  async previewBuffer(buffer: AudioBuffer): Promise<AudioBufferSourceNode> {
    const ctx = await this.init();
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    if (this.masterSum) src.connect(this.masterSum);
    src.start();
    return src;
  }
}

export const studioEngine = new StudioAudioEngine();
