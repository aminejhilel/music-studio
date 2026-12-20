import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AudioClip,
  AutoTuneConfig,
  AutoTuneStyle,
  LibrarySample,
  PitchTelemetry,
  StudioProject,
  StudioView,
  Track,
  VocalPreset,
} from './types/studio';
import { AUTOTUNE_STYLES, BEAT_PRESETS, DEFAULT_AUTOTUNE, VOCAL_PRESETS } from './utils/musicTheory';
import { MicSettings, studioEngine } from './audio/StudioAudioEngine';
import { computeWaveformPeaks } from './audio/exportEngine';
import {
  createNewProject,
  deleteProjectFromDB,
  loadAllProjectsFromDB,
  loadAudioBufferFromDB,
  loadCustomPresetsFromDB,
  loadLibrarySamplesFromDB,
  saveAudioBufferToDB,
  saveCustomPresetToDB,
  saveLibrarySampleToDB,
  saveProjectToDB,
} from './storage/projectStorage';
import { AssistantAction } from './utils/aiAssistant';
import { TransportBar } from './components/TransportBar';
import { MultitrackTimeline } from './components/MultitrackTimeline';
import { AutoTuneStudio } from './components/AutoTuneStudio';
import { QuranRecitationBooth } from './components/QuranRecitationBooth';
import { MoroccanStudioView } from './components/MoroccanStudioView';
import {
  MAQAMAT,
  MOROCCAN_RHYTHMS,
  createDefaultMoroccanConfig,
} from './utils/moroccanMusic';
import { BeatMakerView } from './components/BeatMakerView';
import { InstrumentsView } from './components/InstrumentsView';
import { MixingConsole } from './components/MixingConsole';
import { EffectsAndPresetsView } from './components/EffectsAndPresetsView';
import { MusicLibraryView } from './components/MusicLibraryView';
import { ExportModal, MasteringView } from './components/MasteringAndExportModal';
import { AIAssistantPanel } from './components/AIAssistantPanel';
import { ProjectManagerModal } from './components/ProjectManagerModal';

const TRACK_COLORS = ['#06b6d4', '#10b981', '#f59e0b', '#8b5cf6', '#f43f5e', '#3b82f6'];

export function App() {
  const [project, setProject] = useState<StudioProject>(() => createNewProject());
  const projectRef = useRef<StudioProject>(project);
  projectRef.current = project;

  const [savedProjects, setSavedProjects] = useState<StudioProject[]>([]);
  const [customPresets, setCustomPresets] = useState<VocalPreset[]>([]);
  const [librarySamples, setLibrarySamples] = useState<LibrarySample[]>([]);
  const buffersRef = useRef<Map<string, AudioBuffer>>(new Map());

  const [activeView, setActiveView] = useState<StudioView>('timeline');
  const [selectedTrackId, setSelectedTrackId] = useState<string>('track-vocal-1');
  const [selectedClipId, setSelectedClipId] = useState<string | null>(null);

  const [isPlaying, setIsPlaying] = useState(false);
  const [playheadSec, setPlayheadSec] = useState(0);
  const [isRecording, setIsRecording] = useState(false);
  const [isRecordingPaused, setIsRecordingPaused] = useState(false);

  const [micActive, setMicActive] = useState(false);
  const [devices, setDevices] = useState<MediaDeviceInfo[]>([]);
  const [micSettings, setMicSettings] = useState<MicSettings>({
    deviceId: '',
    inputGain: 1.0,
    noiseSuppression: true,
    echoCancellation: false,
    autoGainControl: false,
    monitoring: true,
  });

  const [inputMeter, setInputMeter] = useState({ rms: 0, peak: 0 });
  const [telemetry, setTelemetry] = useState<PitchTelemetry>({
    detectedHz: 0,
    detectedNote: '--',
    targetHz: 0,
    targetNote: '--',
    centsOff: 0,
    confidence: 0,
    rms: 0,
    peak: 0,
    stabilityScore: 100,
  });

  const [assistantOpen, setAssistantOpen] = useState(false);
  const [exportModalOpen, setExportModalOpen] = useState(false);
  const [projectModalOpen, setProjectModalOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const previewSourceRef = useRef<AudioBufferSourceNode | null>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast((cur) => (cur === msg ? null : cur)), 3200);
  }, []);

  // Load saved projects, presets, and samples from IndexedDB on startup
  useEffect(() => {
    (async () => {
      try {
        const [projs, presets, samples] = await Promise.all([
          loadAllProjectsFromDB(),
          loadCustomPresetsFromDB(),
          loadLibrarySamplesFromDB(),
        ]);
        setCustomPresets(presets);
        setLibrarySamples(samples);
        if (projs.length > 0) {
          setSavedProjects(projs);
          setProject(projs[0]);
          setSelectedTrackId(projs[0].tracks[0]?.id || '');
        } else {
          const initial = createNewProject();
          await saveProjectToDB(initial);
          setSavedProjects([initial]);
        }
      } catch (err) {
        console.error('IndexedDB load error:', err);
      }
    })();

    studioEngine.onPitchTelemetry = (t) => setTelemetry(t);
    studioEngine.onInputMeter = (rms, peak) => setInputMeter({ rms, peak });
    studioEngine.onDevicesChanged = (list) => setDevices(list);
    studioEngine.onError = (msg) => showToast(msg);
  }, [showToast]);

  // Ensure buffers referenced by current project are hydrated into memory
  const hydrateBuffersForProject = useCallback(async (proj: StudioProject) => {
    const ctx = await studioEngine.init();
    for (const t of proj.tracks) {
      for (const c of t.clips) {
        if (!buffersRef.current.has(c.bufferId)) {
          const buf = await loadAudioBufferFromDB(c.bufferId, ctx);
          if (buf) buffersRef.current.set(c.bufferId, buf);
        }
      }
    }
  }, []);

  // Auto-save every 12 seconds
  useEffect(() => {
    const id = window.setInterval(() => {
      saveProjectToDB(projectRef.current).catch(() => {});
    }, 12000);
    return () => clearInterval(id);
  }, []);

  // Playhead animation loop
  useEffect(() => {
    if (!isPlaying) return;
    let raf = 0;
    const tick = () => {
      const pos = studioEngine.getPlaybackPositionSec();
      if (projectRef.current.loopEnabled && pos >= projectRef.current.loopEnd) {
        studioEngine.playProject(
          projectRef.current,
          buffersRef.current,
          projectRef.current.loopStart,
          () => projectRef.current
        );
        setPlayheadSec(projectRef.current.loopStart);
      } else {
        setPlayheadSec(pos);
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [isPlaying]);

  const selectedTrack =
    project.tracks.find((t) => t.id === selectedTrackId) || project.tracks[0];
  const armedTrack =
    project.tracks.find((t) => t.armed && (t.type === 'vocal' || t.type === 'audio')) ||
    project.tracks.find((t) => t.type === 'vocal') ||
    selectedTrack;

  const updateProject = useCallback((patch: Partial<StudioProject>) => {
    setProject((prev) => ({ ...prev, ...patch }));
  }, []);

  const updateTrack = useCallback(
    (trackId: string, patch: Partial<Track>) => {
      setProject((prev) => {
        const nextTracks = prev.tracks.map((t) => (t.id === trackId ? { ...t, ...patch } : t));
        studioEngine.updateTrackMixLive(nextTracks);
        if (micActive && armedTrack && armedTrack.id === trackId && patch.effects) {
          const updated = nextTracks.find((t) => t.id === trackId);
          studioEngine.rebuildLiveFxChain(updated);
        }
        return { ...prev, tracks: nextTracks };
      });
    },
    [micActive, armedTrack]
  );

  const handleToggleMic = async () => {
    if (micActive) {
      studioEngine.stopMicrophone();
      setMicActive(false);
      showToast('Microphone stopped.');
    } else {
      if (activeView === 'recitation') {
        studioEngine.stopPlayback();
        setIsPlaying(false);
      }
      try {
        const atConfig =
          activeView === 'recitation'
            ? { ...(armedTrack?.autoTune || DEFAULT_AUTOTUNE), enabled: false }
            : armedTrack?.autoTune || DEFAULT_AUTOTUNE;
        if (activeView === 'recitation' && armedTrack?.autoTune.enabled) {
          updateTrack(armedTrack.id, { autoTune: atConfig });
        }
        await studioEngine.startMicrophone(micSettings, atConfig, armedTrack);
        setMicActive(true);
        showToast(
          activeView === 'recitation'
            ? 'Quran Echo Mic active (music stopped).'
            : 'Microphone & Real-Time Auto-Tune active.'
        );
      } catch {
        setMicActive(false);
      }
    }
  };

  const handlePlayToggle = async () => {
    if (isPlaying) {
      studioEngine.stopPlayback();
      setIsPlaying(false);
    } else {
      if (activeView === 'recitation') {
        showToast('Music playback is paused in Quran Mic mode. Use Play on a recorded recitation below.');
        return;
      }
      await hydrateBuffersForProject(project);
      await studioEngine.playProject(
        project,
        buffersRef.current,
        playheadSec,
        () => projectRef.current
      );
      setIsPlaying(true);
    }
  };

  const handleStop = () => {
    if (isRecording) {
      handleRecordToggle();
    }
    studioEngine.stopPlayback();
    setIsPlaying(false);
    setPlayheadSec(0);
  };

  const handleRecordToggle = async () => {
    if (!isRecording) {
      if (activeView === 'recitation') {
        studioEngine.stopPlayback();
        setIsPlaying(false);
      }
      if (!micActive) {
        try {
          const atConfig =
            activeView === 'recitation'
              ? { ...(armedTrack?.autoTune || DEFAULT_AUTOTUNE), enabled: false }
              : armedTrack?.autoTune || DEFAULT_AUTOTUNE;
          await studioEngine.startMicrophone(micSettings, atConfig, armedTrack);
          setMicActive(true);
        } catch {
          return;
        }
      }
      if (activeView !== 'recitation' && !isPlaying) {
        await hydrateBuffersForProject(project);
        await studioEngine.playProject(
          project,
          buffersRef.current,
          playheadSec,
          () => projectRef.current
        );
        setIsPlaying(true);
      }
      studioEngine.startRecording(playheadSec);
      setIsRecording(true);
      setIsRecordingPaused(false);
      showToast(`Recording vocals to "${armedTrack.name}"...`);
    } else {
      const { buffer, startTimeSec } = studioEngine.stopRecording();
      setIsRecording(false);
      setIsRecordingPaused(false);
      if (buffer && armedTrack) {
        const bufferId = `buf-rec-${Date.now()}`;
        buffersRef.current.set(bufferId, buffer);
        await saveAudioBufferToDB(bufferId, buffer);

        const newClip: AudioClip = {
          id: `clip-${Date.now()}`,
          trackId: armedTrack.id,
          name: `Vocal Take ${armedTrack.clips.length + 1}`,
          startTime: startTimeSec,
          offset: 0,
          duration: buffer.duration,
          sourceDuration: buffer.duration,
          bufferId,
          gain: 1,
          color: armedTrack.color,
          peaks: computeWaveformPeaks(buffer, 160),
        };
        updateTrack(armedTrack.id, { clips: [...armedTrack.clips, newClip] });
        showToast(`Recorded ${buffer.duration.toFixed(1)}s vocal clip.`);
      }
    }
  };

  const handleImportFiles = async (files: FileList, targetTrackId?: string, startTime = 0) => {
    const destTrack =
      project.tracks.find((t) => t.id === targetTrackId) ||
      project.tracks.find((t) => t.type === 'audio') ||
      selectedTrack;
    if (!destTrack) return;

    let offsetCursor = startTime;
    const addedClips: AudioClip[] = [];
    for (const file of Array.from(files)) {
      try {
        const buf = await studioEngine.decodeAudioFile(file);
        const bufferId = `buf-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
        buffersRef.current.set(bufferId, buf);
        await saveAudioBufferToDB(bufferId, buf);
        addedClips.push({
          id: `clip-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
          trackId: destTrack.id,
          name: file.name.replace(/\.[^/.]+$/, ''),
          startTime: offsetCursor,
          offset: 0,
          duration: buf.duration,
          sourceDuration: buf.duration,
          bufferId,
          gain: 1,
          color: destTrack.color,
          peaks: computeWaveformPeaks(buf, 160),
        });
        offsetCursor += buf.duration;
      } catch {
        showToast(`Could not decode ${file.name}.`);
      }
    }
    if (addedClips.length > 0) {
      updateTrack(destTrack.id, { clips: [...destTrack.clips, ...addedClips] });
      showToast(`Imported ${addedClips.length} audio clip(s) to ${destTrack.name}.`);
    }
  };

  const handleApplyVocalPreset = (trackId: string, preset: VocalPreset) => {
    const target = project.tracks.find((t) => t.id === trackId);
    if (!target) return;
    const nextAutoTune: AutoTuneConfig = {
      ...target.autoTune,
      ...preset.autoTune,
    };
    const nextEffects = preset.effects.map((fx, idx) => ({
      ...fx,
      id: `fx-${Date.now()}-${idx}`,
      params: { ...fx.params },
    }));
    updateTrack(trackId, { autoTune: nextAutoTune, effects: nextEffects });
    if (micActive && armedTrack?.id === trackId) {
      studioEngine.updateLiveAutoTune(nextAutoTune);
    }
    showToast(`Applied "${preset.name}" to ${target.name}.`);
  };

  const handleApplyAssistantAction = (action: AssistantAction) => {
    const target = armedTrack || selectedTrack;
    if (action.setBpm) updateProject({ bpm: action.setBpm });
    if (action.setKey) updateProject({ key: action.setKey });
    if (action.setScale) updateProject({ scale: action.setScale });
    if (action.setBeatGenre && BEAT_PRESETS[action.setBeatGenre]) {
      updateProject({ beatPattern: structuredClone(BEAT_PRESETS[action.setBeatGenre]) });
    }
    if (action.applyPresetId && target) {
      const p = VOCAL_PRESETS.find((x) => x.id === action.applyPresetId);
      if (p) handleApplyVocalPreset(target.id, p);
    }
    if (action.addEffects && target) {
      const newFx = action.addEffects.map((fx, idx) => ({
        ...fx,
        id: `fx-ai-${Date.now()}-${idx}`,
      }));
      updateTrack(target.id, { effects: [...target.effects, ...newFx] });
      showToast(`AI Producer added ${newFx.length} effect(s) to ${target.name}.`);
    }
  };

  // Spacebar Play/Pause shortcut
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (
        e.code === 'Space' &&
        !['INPUT', 'TEXTAREA', 'SELECT'].includes((e.target as HTMLElement)?.tagName)
      ) {
        e.preventDefault();
        handlePlayToggle();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  return (
    <div className="h-[100dvh] w-screen flex flex-col bg-[#090b10] text-slate-100 overflow-hidden">
      <TransportBar
        project={project}
        activeView={activeView}
        onSelectView={(v) => {
          if (v === 'recitation' && isPlaying) {
            studioEngine.stopPlayback();
            setIsPlaying(false);
          }
          setActiveView(v);
        }}
        isPlaying={isPlaying}
        isRecording={isRecording}
        isRecordingPaused={isRecordingPaused}
        micActive={micActive}
        playheadSec={playheadSec}
        onPlayToggle={handlePlayToggle}
        onStop={handleStop}
        onRecordToggle={handleRecordToggle}
        onRecordPauseToggle={() => {
          if (isRecordingPaused) {
            studioEngine.resumeRecording();
            setIsRecordingPaused(false);
          } else {
            studioEngine.pauseRecording();
            setIsRecordingPaused(true);
          }
        }}
        onToggleMic={handleToggleMic}
        onUpdateProject={(patch) => {
          updateProject(patch);
          if (patch.key || patch.scale) {
            const nextAt = {
              ...(armedTrack?.autoTune || DEFAULT_AUTOTUNE),
              key: patch.key || project.key,
              scale: patch.scale || project.scale,
            };
            if (armedTrack) updateTrack(armedTrack.id, { autoTune: nextAt });
            studioEngine.updateLiveAutoTune(nextAt);
          }
        }}
        onSaveProject={async () => {
          await saveProjectToDB(project);
          const all = await loadAllProjectsFromDB();
          setSavedProjects(all);
          showToast('Project saved to local studio storage.');
        }}
        onOpenProjectModal={() => setProjectModalOpen(true)}
        onOpenExportModal={() => setExportModalOpen(true)}
        onToggleAssistant={() => setAssistantOpen((o) => !o)}
        assistantOpen={assistantOpen}
      />

      {/* Main Studio Workspace + Optional AI Producer Side Panel */}
      <div className="flex-1 flex overflow-hidden">
        <main className="flex-1 overflow-hidden">
          {activeView === 'timeline' && (
            <MultitrackTimeline
              project={project}
              playheadSec={playheadSec}
              selectedTrackId={selectedTrack.id}
              selectedClipId={selectedClipId}
              onSelectTrack={setSelectedTrackId}
              onSelectClip={setSelectedClipId}
              onSeek={(sec) => {
                setPlayheadSec(sec);
                if (isPlaying) {
                  studioEngine.playProject(project, buffersRef.current, sec, () => projectRef.current);
                }
              }}
              onAddTrack={(type) => {
                const newTrack: Track = {
                  id: `track-${Date.now()}`,
                  name: `${type === 'vocal' ? 'Vocal' : 'Audio'} ${project.tracks.length + 1}`,
                  type,
                  color: TRACK_COLORS[project.tracks.length % TRACK_COLORS.length],
                  volume: 0.9,
                  pan: 0,
                  muted: false,
                  solo: false,
                  armed: type === 'vocal',
                  monitorInput: false,
                  auxReverbSend: type === 'vocal' ? 0.15 : 0,
                  auxDelaySend: 0,
                  eqLow: 0,
                  eqMid: 0,
                  eqHigh: 0,
                  autoTune: { ...DEFAULT_AUTOTUNE, enabled: type === 'vocal' },
                  effects: [],
                  clips: [],
                };
                updateProject({ tracks: [...project.tracks, newTrack] });
                setSelectedTrackId(newTrack.id);
              }}
              onUpdateTrack={updateTrack}
              onDeleteTrack={(id) =>
                updateProject({ tracks: project.tracks.filter((t) => t.id !== id) })
              }
              onImportFiles={handleImportFiles}
              onUpdateClip={(trackId, clipId, patch) => {
                const t = project.tracks.find((x) => x.id === trackId);
                if (!t) return;
                updateTrack(trackId, {
                  clips: t.clips.map((c) => (c.id === clipId ? { ...c, ...patch } : c)),
                });
              }}
              onSplitClip={(trackId, clipId, atSec) => {
                const t = project.tracks.find((x) => x.id === trackId);
                const c = t?.clips.find((x) => x.id === clipId);
                if (!t || !c) return;
                if (atSec <= c.startTime + 0.1 || atSec >= c.startTime + c.duration - 0.1) {
                  showToast('Place the playhead inside the clip to split it.');
                  return;
                }
                const firstDur = atSec - c.startTime;
                const secondDur = c.duration - firstDur;
                const c1: AudioClip = { ...c, duration: firstDur };
                const c2: AudioClip = {
                  ...c,
                  id: `clip-${Date.now()}`,
                  name: `${c.name} (2)`,
                  startTime: atSec,
                  offset: c.offset + firstDur,
                  duration: secondDur,
                };
                updateTrack(trackId, {
                  clips: t.clips.flatMap((x) => (x.id === clipId ? [c1, c2] : [x])),
                });
              }}
              onDuplicateClip={(trackId, clipId) => {
                const t = project.tracks.find((x) => x.id === trackId);
                const c = t?.clips.find((x) => x.id === clipId);
                if (!t || !c) return;
                const dup: AudioClip = {
                  ...c,
                  id: `clip-${Date.now()}`,
                  name: `${c.name} Copy`,
                  startTime: c.startTime + c.duration + 0.1,
                };
                updateTrack(trackId, { clips: [...t.clips, dup] });
              }}
              onDeleteClip={(trackId, clipId) => {
                const t = project.tracks.find((x) => x.id === trackId);
                if (!t) return;
                updateTrack(trackId, { clips: t.clips.filter((c) => c.id !== clipId) });
                setSelectedClipId(null);
              }}
            />
          )}

          {activeView === 'recitation' && (
            <QuranRecitationBooth
              track={armedTrack}
              micActive={micActive}
              micSettings={micSettings}
              devices={devices}
              inputMeter={inputMeter}
              isRecording={isRecording}
              isRecordingPaused={isRecordingPaused}
              buffers={buffersRef.current}
              onToggleMic={handleToggleMic}
              onUpdateMicSettings={(patch) => {
                const next = { ...micSettings, ...patch };
                setMicSettings(next);
                studioEngine.updateMicSettings(patch);
                if (patch.deviceId !== undefined && micActive) {
                  studioEngine.startMicrophone(next, armedTrack.autoTune, armedTrack);
                }
              }}
              onRecordToggle={handleRecordToggle}
              onRecordPauseToggle={() => {
                if (isRecordingPaused) {
                  studioEngine.resumeRecording();
                  setIsRecordingPaused(false);
                } else {
                  studioEngine.pauseRecording();
                  setIsRecordingPaused(true);
                }
              }}
              onUpdateTrack={updateTrack}
              onDisableAutoTuneForRecitation={() => {
                const nextAt = { ...armedTrack.autoTune, enabled: false };
                updateTrack(armedTrack.id, { autoTune: nextAt });
                studioEngine.updateLiveAutoTune(nextAt);
              }}
            />
          )}

          {activeView === 'moroccan' && (
            <MoroccanStudioView
              project={project}
              config={project.moroccan || createDefaultMoroccanConfig()}
              isPlaying={isPlaying}
              playheadSec={playheadSec}
              onUpdateConfig={(patch) =>
                updateProject({
                  moroccan: {
                    ...(project.moroccan || createDefaultMoroccanConfig()),
                    ...patch,
                  },
                })
              }
              onApplyMoroccanPreset={(preset, beatGenreOverride) => {
                const rhythm = MOROCCAN_RHYTHMS[preset.rhythmId] || MOROCCAN_RHYTHMS.chaabi;
                const maqam = MAQAMAT[preset.maqam];
                const chosenBeat = beatGenreOverride || preset.beatGenre;
                updateProject({
                  bpm: preset.bpm,
                  key: preset.key,
                  scale: maqam.closestScale,
                  beatPattern: chosenBeat
                    ? structuredClone(BEAT_PRESETS[chosenBeat])
                    : project.beatPattern,
                  moroccan: {
                    enabled: true,
                    genre: preset.genre,
                    maqam: preset.maqam,
                    microtonalEnabled: preset.microtonal,
                    melodicInstrument: preset.instrument,
                    rhythmId: preset.rhythmId,
                    rhythmIntensity: 0.9,
                    percSteps: structuredClone(rhythm.steps),
                    melodyPattern: structuredClone(preset.melodyPattern),
                  },
                });
                showToast(`Loaded "${preset.name}" (${preset.bpm} BPM, ${maqam.name}).`);
              }}
              onUpdateBpm={(bpm) => updateProject({ bpm })}
              onUpdateSwing={(swing) =>
                updateProject({ beatPattern: { ...project.beatPattern, swing } })
              }
            />
          )}

          {activeView === 'autotune' && (
            <AutoTuneStudio
              track={armedTrack}
              micActive={micActive}
              micSettings={micSettings}
              devices={devices}
              telemetry={telemetry}
              inputMeter={inputMeter}
              onToggleMic={handleToggleMic}
              onUpdateMicSettings={(patch) => {
                const next = { ...micSettings, ...patch };
                setMicSettings(next);
                studioEngine.updateMicSettings(patch);
                if (patch.deviceId !== undefined && micActive) {
                  studioEngine.startMicrophone(next, armedTrack.autoTune, armedTrack);
                }
              }}
              onUpdateAutoTune={(patch) => {
                const nextAt = { ...armedTrack.autoTune, ...patch };
                updateTrack(armedTrack.id, { autoTune: nextAt });
                studioEngine.updateLiveAutoTune(nextAt);
              }}
              onSelectStyle={(style: AutoTuneStyle) => {
                const preset = AUTOTUNE_STYLES[style];
                const nextAt: AutoTuneConfig = {
                  ...armedTrack.autoTune,
                  enabled: true,
                  style,
                  retuneSpeedMs: preset.retuneSpeedMs,
                  correctionStrength: preset.correctionStrength,
                  humanize: preset.humanize,
                  formantShift: preset.formantShift,
                };
                updateTrack(armedTrack.id, { autoTune: nextAt });
                studioEngine.updateLiveAutoTune(nextAt);
              }}
            />
          )}

          {activeView === 'beatmaker' && (
            <BeatMakerView
              pattern={project.beatPattern}
              bpm={project.bpm}
              isPlaying={isPlaying}
              playheadSec={playheadSec}
              onUpdatePattern={(beatPattern) => updateProject({ beatPattern })}
              onUpdateBpm={(bpm) => updateProject({ bpm })}
            />
          )}

          {activeView === 'instruments' && (
            <InstrumentsView
              synthConfig={project.synthConfig}
              midiNotes={project.midiNotes}
              bpm={project.bpm}
              projectKey={project.key}
              projectScale={project.scale}
              onUpdateSynth={(patch) =>
                updateProject({ synthConfig: { ...project.synthConfig, ...patch } })
              }
              onUpdateMidiNotes={(midiNotes) => updateProject({ midiNotes })}
            />
          )}

          {activeView === 'mixer' && (
            <MixingConsole
              project={project}
              selectedTrackId={selectedTrack.id}
              onSelectTrack={setSelectedTrackId}
              onUpdateTrack={updateTrack}
              onMasterVolumeChange={(v) => studioEngine.setMasterVolume(v)}
            />
          )}

          {activeView === 'effects' && (
            <EffectsAndPresetsView
              track={selectedTrack}
              customPresets={customPresets}
              onUpdateTrack={updateTrack}
              onApplyVocalPreset={handleApplyVocalPreset}
              onSaveCustomPreset={async (name, trk) => {
                const custom: VocalPreset = {
                  id: `custom-${Date.now()}`,
                  name,
                  category: 'Custom User Preset',
                  description: `Saved from ${trk.name} (${trk.effects.length} effects)`,
                  isCustom: true,
                  autoTune: { ...trk.autoTune },
                  effects: trk.effects.map(({ id: _id, ...rest }) => rest),
                };
                await saveCustomPresetToDB(custom);
                setCustomPresets((prev) => [...prev, custom]);
                showToast(`Saved custom preset "${name}".`);
              }}
            />
          )}

          {activeView === 'library' && (
            <MusicLibraryView
              samples={librarySamples}
              onImportSamples={async (files, category) => {
                for (const file of Array.from(files)) {
                  try {
                    const buf = await studioEngine.decodeAudioFile(file);
                    const bufferId = `lib-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
                    buffersRef.current.set(bufferId, buf);
                    await saveAudioBufferToDB(bufferId, buf);
                    const sample: LibrarySample = {
                      id: `samp-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
                      name: file.name,
                      category,
                      duration: buf.duration,
                      sampleRate: buf.sampleRate,
                      favorite: false,
                      playlist: 'Default',
                      bufferId,
                      peaks: computeWaveformPeaks(buf, 80),
                    };
                    await saveLibrarySampleToDB(sample);
                    setLibrarySamples((prev) => [sample, ...prev]);
                  } catch {
                    showToast(`Failed to import ${file.name}`);
                  }
                }
              }}
              onToggleFavorite={async (id) => {
                const target = librarySamples.find((s) => s.id === id);
                if (!target) return;
                const updated = { ...target, favorite: !target.favorite };
                await saveLibrarySampleToDB(updated);
                setLibrarySamples((prev) => prev.map((s) => (s.id === id ? updated : s)));
              }}
              onPreviewSample={async (sample) => {
                try {
                  previewSourceRef.current?.stop();
                } catch {}
                const ctx = await studioEngine.init();
                let buf = buffersRef.current.get(sample.bufferId);
                if (!buf) {
                  buf = (await loadAudioBufferFromDB(sample.bufferId, ctx)) || undefined;
                  if (buf) buffersRef.current.set(sample.bufferId, buf);
                }
                if (buf) {
                  previewSourceRef.current = await studioEngine.previewBuffer(buf);
                }
              }}
              onStopPreview={() => {
                try {
                  previewSourceRef.current?.stop();
                } catch {}
              }}
              onAddToTimeline={async (sample) => {
                const ctx = await studioEngine.init();
                let buf = buffersRef.current.get(sample.bufferId);
                if (!buf) {
                  buf = (await loadAudioBufferFromDB(sample.bufferId, ctx)) || undefined;
                  if (buf) buffersRef.current.set(sample.bufferId, buf);
                }
                if (!buf) return;
                const target =
                  project.tracks.find((t) => t.type === 'audio') || selectedTrack;
                const clip: AudioClip = {
                  id: `clip-${Date.now()}`,
                  trackId: target.id,
                  name: sample.name.replace(/\.[^/.]+$/, ''),
                  startTime: playheadSec,
                  offset: 0,
                  duration: buf.duration,
                  sourceDuration: buf.duration,
                  bufferId: sample.bufferId,
                  gain: 1,
                  color: target.color,
                  peaks: sample.peaks,
                };
                updateTrack(target.id, { clips: [...target.clips, clip] });
                setActiveView('timeline');
                showToast(`Added "${sample.name}" to ${target.name}.`);
              }}
            />
          )}

          {activeView === 'mastering' && (
            <MasteringView
              project={project}
              onUpdateMastering={(patch) => {
                const nextProj = { ...project, mastering: { ...project.mastering, ...patch } };
                setProject(nextProj);
                studioEngine.updateMastering(nextProj);
              }}
              onOpenExport={() => setExportModalOpen(true)}
            />
          )}
        </main>

        {assistantOpen && (
          <AIAssistantPanel
            project={project}
            armedTrack={armedTrack}
            telemetry={telemetry}
            inputPeak={inputMeter.peak}
            masterPeak={studioEngine.getMasterMeter().peak}
            onApplyAction={handleApplyAssistantAction}
            onClose={() => setAssistantOpen(false)}
          />
        )}
      </div>

      {exportModalOpen && (
        <ExportModal
          project={project}
          buffers={buffersRef.current}
          onClose={() => setExportModalOpen(false)}
        />
      )}

      {projectModalOpen && (
        <ProjectManagerModal
          currentProject={project}
          projects={savedProjects}
          onCreateNew={async (name) => {
            const np = createNewProject(name);
            await saveProjectToDB(np);
            setProject(np);
            setSavedProjects(await loadAllProjectsFromDB());
          }}
          onLoadProject={async (p) => {
            setProject(p);
            await hydrateBuffersForProject(p);
            showToast(`Loaded "${p.name}".`);
          }}
          onDuplicateProject={async (p) => {
            const dup: StudioProject = {
              ...structuredClone(p),
              id: `proj-${Date.now()}`,
              name: `${p.name} (Copy)`,
              updatedAt: Date.now(),
            };
            await saveProjectToDB(dup);
            setSavedProjects(await loadAllProjectsFromDB());
          }}
          onRenameProject={async (name) => {
            const renamed = { ...project, name };
            setProject(renamed);
            await saveProjectToDB(renamed);
            setSavedProjects(await loadAllProjectsFromDB());
          }}
          onDeleteProject={async (id) => {
            await deleteProjectFromDB(id);
            setSavedProjects(await loadAllProjectsFromDB());
          }}
          onClose={() => setProjectModalOpen(false)}
        />
      )}

      {toast && (
        <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-full bg-[#1a2234] border border-cyan-500/40 text-xs font-medium text-cyan-200 shadow-xl">
          {toast}
        </div>
      )}
    </div>
  );
}

export default App;
