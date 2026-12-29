import React, { useRef, useState } from 'react';
import {
  Copy,
  Mic,
  Plus,
  Scissors,
  Trash2,
  Upload,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { AudioClip, StudioProject, Track } from '../types/studio';

interface MultitrackTimelineProps {
  project: StudioProject;
  playheadSec: number;
  selectedTrackId: string;
  selectedClipId: string | null;
  onSelectTrack: (id: string) => void;
  onSelectClip: (id: string | null) => void;
  onSeek: (sec: number) => void;
  onAddTrack: (type: Track['type']) => void;
  onUpdateTrack: (trackId: string, patch: Partial<Track>) => void;
  onDeleteTrack: (trackId: string) => void;
  onImportFiles: (files: FileList, trackId?: string, startTime?: number) => void;
  onUpdateClip: (trackId: string, clipId: string, patch: Partial<AudioClip>) => void;
  onSplitClip: (trackId: string, clipId: string, atSec: number) => void;
  onDuplicateClip: (trackId: string, clipId: string) => void;
  onDeleteClip: (trackId: string, clipId: string) => void;
}

export const MultitrackTimeline: React.FC<MultitrackTimelineProps> = ({
  project,
  playheadSec,
  selectedTrackId,
  selectedClipId,
  onSelectTrack,
  onSelectClip,
  onSeek,
  onAddTrack,
  onUpdateTrack,
  onDeleteTrack,
  onImportFiles,
  onUpdateClip,
  onSplitClip,
  onDuplicateClip,
  onDeleteClip,
}) => {
  const [pxPerSec, setPxPerSec] = useState(55);
  const [editingTrackId, setEditingTrackId] = useState<string | null>(null);
  const [dragState, setDragState] = useState<{
    mode: 'move' | 'trimLeft' | 'trimRight';
    trackId: string;
    clip: AudioClip;
    startX: number;
  } | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const timelineWidth = Math.max(1400, 60 * pxPerSec);

  const handleTimelinePointerMove = (e: React.PointerEvent) => {
    if (!dragState) return;
    const dx = e.clientX - dragState.startX;
    const dt = dx / pxPerSec;
    const { mode, trackId, clip } = dragState;

    if (mode === 'move') {
      onUpdateClip(trackId, clip.id, {
        startTime: Math.max(0, Number((clip.startTime + dt).toFixed(3))),
      });
    } else if (mode === 'trimRight') {
      const maxDur = clip.sourceDuration - clip.offset;
      const newDur = Math.max(0.25, Math.min(maxDur, clip.duration + dt));
      onUpdateClip(trackId, clip.id, { duration: Number(newDur.toFixed(3)) });
    } else if (mode === 'trimLeft') {
      const maxDelta = clip.duration - 0.25;
      const clampedDt = Math.max(-clip.offset, Math.min(maxDelta, dt));
      onUpdateClip(trackId, clip.id, {
        startTime: Math.max(0, Number((clip.startTime + clampedDt).toFixed(3))),
        offset: Number((clip.offset + clampedDt).toFixed(3)),
        duration: Number((clip.duration - clampedDt).toFixed(3)),
      });
    }
  };

  const selectedClipObj = (() => {
    for (const t of project.tracks) {
      const c = t.clips.find((x) => x.id === selectedClipId);
      if (c) return { track: t, clip: c };
    }
    return null;
  })();

  const barSec = (60 / project.bpm) * 4;
  const totalBars = Math.ceil(60 / barSec);

  return (
    <div
      className="h-full flex flex-col bg-[#0b0d12] select-none"
      onPointerMove={handleTimelinePointerMove}
      onPointerUp={() => setDragState(null)}
      onPointerCancel={() => setDragState(null)}
    >
      {/* Timeline Toolbar */}
      <div className="min-h-10 px-2.5 sm:px-3 py-1.5 bg-[#11141c] border-b border-[#23293a] flex flex-wrap items-center justify-between gap-2 shrink-0">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            onClick={() => onAddTrack('vocal')}
            className="px-2.5 py-1 rounded bg-cyan-500/15 text-cyan-300 border border-cyan-500/30 hover:bg-cyan-500/25 text-xs font-semibold flex items-center gap-1"
          >
            <Plus className="w-3.5 h-3.5" /> Vocal Track
          </button>
          <button
            onClick={() => onAddTrack('audio')}
            className="px-2.5 py-1 rounded bg-[#1a2030] text-slate-200 border border-[#2b3347] hover:border-slate-500 text-xs font-medium flex items-center gap-1"
          >
            <Plus className="w-3.5 h-3.5" /> Audio Track
          </button>
          <button
            onClick={() => fileInputRef.current?.click()}
            className="px-2.5 py-1 rounded bg-[#1a2030] text-emerald-300 border border-emerald-500/30 hover:bg-emerald-500/15 text-xs font-medium flex items-center gap-1"
          >
            <Upload className="w-3.5 h-3.5" /> Import Audio<span className="hidden sm:inline"> (WAV/MP3/OGG/FLAC)</span>
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="audio/*,.mp3,.wav,.ogg,.flac"
            multiple
            className="hidden"
            onChange={(e) => {
              if (e.target.files?.length) {
                onImportFiles(e.target.files, selectedTrackId, playheadSec);
                e.target.value = '';
              }
            }}
          />
        </div>

        {/* Clip Edit Actions + Zoom */}
        <div className="flex items-center gap-1.5">
          {selectedClipObj && (
            <>
              <button
                onClick={() =>
                  onSplitClip(selectedClipObj.track.id, selectedClipObj.clip.id, playheadSec)
                }
                className="px-2 py-1 rounded bg-[#1a2030] text-amber-300 border border-[#2b3347] hover:border-amber-500/50 text-xs flex items-center gap-1"
                title="Split Clip at Playhead"
              >
                <Scissors className="w-3.5 h-3.5" /> Split
              </button>
              <button
                onClick={() =>
                  onDuplicateClip(selectedClipObj.track.id, selectedClipObj.clip.id)
                }
                className="px-2 py-1 rounded bg-[#1a2030] text-slate-200 border border-[#2b3347] hover:border-cyan-500/50 text-xs flex items-center gap-1"
                title="Duplicate Clip"
              >
                <Copy className="w-3.5 h-3.5" /> Duplicate
              </button>
              <button
                onClick={() =>
                  onDeleteClip(selectedClipObj.track.id, selectedClipObj.clip.id)
                }
                className="px-2 py-1 rounded bg-rose-500/15 text-rose-300 border border-rose-500/30 hover:bg-rose-500/25 text-xs flex items-center gap-1"
                title="Delete Clip"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
              <div className="h-4 w-px bg-[#262d40] mx-1" />
            </>
          )}

          <button
            onClick={() => setPxPerSec((z) => Math.max(20, z - 10))}
            className="p-1.5 rounded bg-[#1a2030] text-slate-300 hover:text-white"
            title="Zoom Out"
          >
            <ZoomOut className="w-3.5 h-3.5" />
          </button>
          <span className="text-[11px] font-mono-tech text-slate-400 w-10 text-center">
            {pxPerSec}px
          </span>
          <button
            onClick={() => setPxPerSec((z) => Math.min(180, z + 10))}
            className="p-1.5 rounded bg-[#1a2030] text-slate-300 hover:text-white"
            title="Zoom In"
          >
            <ZoomIn className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Main Split: Track Headers (sticky left) + Timeline Grid (right) in shared scroll container */}
      <div className="flex-1 overflow-auto relative bg-[#090b10]">
        <div className="flex min-h-full w-max min-w-full">
          {/* Track Headers */}
          <div className="w-32 sm:w-52 md:w-64 shrink-0 bg-[#11141c] border-r border-[#23293a] sticky left-0 z-20">
            <div className="h-7 border-b border-[#23293a] px-2.5 sm:px-3 flex items-center text-[10px] font-semibold text-slate-500 uppercase tracking-wider bg-[#11141c] sticky top-0 z-30">
              Tracks ({project.tracks.length})
            </div>
          {project.tracks.map((track) => {
            const isSelected = track.id === selectedTrackId;
            return (
              <div
                key={track.id}
                onClick={() => onSelectTrack(track.id)}
                className={`h-24 px-3 py-2 border-b border-[#1c2130] flex flex-col justify-between cursor-pointer transition ${
                  isSelected ? 'bg-[#171d2c]' : 'hover:bg-[#141824]'
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: track.color }}
                    />
                    {editingTrackId === track.id ? (
                      <input
                        autoFocus
                        defaultValue={track.name}
                        onBlur={(e) => {
                          onUpdateTrack(track.id, { name: e.target.value || track.name });
                          setEditingTrackId(null);
                        }}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            onUpdateTrack(track.id, {
                              name: (e.target as HTMLInputElement).value || track.name,
                            });
                            setEditingTrackId(null);
                          }
                        }}
                        className="bg-[#090b10] border border-cyan-500 rounded px-1 text-xs text-white w-28 focus:outline-none"
                      />
                    ) : (
                      <span
                        onDoubleClick={() => setEditingTrackId(track.id)}
                        className="text-xs font-semibold text-slate-100 truncate"
                        title="Double-click to rename"
                      >
                        {track.name}
                      </span>
                    )}
                  </div>

                  {project.tracks.length > 1 && track.type !== 'beat' && track.type !== 'synth' && (
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        onDeleteTrack(track.id);
                      }}
                      className="text-slate-500 hover:text-rose-400 p-0.5"
                      title="Delete Track"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  )}
                </div>

                <div className="flex items-center justify-between gap-1">
                  <div className="flex items-center gap-1">
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        onUpdateTrack(track.id, { muted: !track.muted });
                      }}
                      className={`w-6 h-5 rounded text-[10px] font-bold ${
                        track.muted
                          ? 'bg-amber-500 text-slate-950'
                          : 'bg-[#0b0d12] text-slate-400 hover:text-white'
                      }`}
                    >
                      M
                    </button>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        onUpdateTrack(track.id, { solo: !track.solo });
                      }}
                      className={`w-6 h-5 rounded text-[10px] font-bold ${
                        track.solo
                          ? 'bg-cyan-400 text-slate-950'
                          : 'bg-[#0b0d12] text-slate-400 hover:text-white'
                      }`}
                    >
                      S
                    </button>
                    {(track.type === 'vocal' || track.type === 'audio') && (
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          onUpdateTrack(track.id, { armed: !track.armed });
                        }}
                        className={`px-1.5 h-5 rounded text-[10px] font-bold flex items-center gap-0.5 ${
                          track.armed
                            ? 'bg-rose-500 text-white'
                            : 'bg-[#0b0d12] text-slate-400 hover:text-white'
                        }`}
                        title="Arm Track for Vocal Recording"
                      >
                        <Mic className="w-2.5 h-2.5" />
                      </button>
                    )}
                  </div>

                  <div className="hidden sm:flex items-center gap-1 w-20 md:w-24">
                    <input
                      type="range"
                      min={0}
                      max={1.4}
                      step={0.02}
                      value={track.volume}
                      onClick={(e) => e.stopPropagation()}
                      onChange={(e) => onUpdateTrack(track.id, { volume: Number(e.target.value) })}
                      className="w-full daw-slider"
                      title={`Volume: ${Math.round(track.volume * 100)}%`}
                    />
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Arrangement Canvas */}
        <div className="flex-1 relative bg-[#090b10]">
          <div style={{ width: timelineWidth }} className="relative min-h-full">
            {/* Bar Ruler */}
            <div
              onClick={(e) => {
                const rect = e.currentTarget.getBoundingClientRect();
                const x = e.clientX - rect.left;
                onSeek(Math.max(0, x / pxPerSec));
              }}
              className="h-7 bg-[#11141c] border-b border-[#23293a] relative cursor-pointer sticky top-0 z-10"
            >
              {Array.from({ length: totalBars }).map((_, i) => (
                <div
                  key={i}
                  style={{ left: i * barSec * pxPerSec }}
                  className="absolute top-0 bottom-0 border-l border-[#283045] pl-1 text-[10px] font-mono-tech text-slate-400 flex items-center"
                >
                  {i + 1}
                </div>
              ))}
            </div>

            {/* Track Lanes */}
            {project.tracks.map((track) => (
              <div
                key={track.id}
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  const rect = e.currentTarget.getBoundingClientRect();
                  const dropSec = Math.max(0, (e.clientX - rect.left) / pxPerSec);
                  if (e.dataTransfer.files?.length) {
                    onImportFiles(e.dataTransfer.files, track.id, dropSec);
                  }
                }}
                onClick={() => onSelectTrack(track.id)}
                className="h-24 border-b border-[#181d2a] relative"
              >
                {/* Vertical Bar Grid */}
                {Array.from({ length: totalBars }).map((_, i) => (
                  <div
                    key={i}
                    style={{ left: i * barSec * pxPerSec }}
                    className="absolute top-0 bottom-0 border-l border-[#141925] pointer-events-none"
                  />
                ))}

                {/* Special indicator for Beat / Synth pattern lanes */}
                {(track.type === 'beat' || track.type === 'synth') && (
                  <div className="absolute inset-y-2 left-2 right-2 rounded-lg border border-dashed border-[#283045] bg-[#121622]/60 flex items-center px-4 text-xs text-slate-400 pointer-events-none">
                    {track.type === 'beat'
                      ? `🥁 Live Beat Sequencer Pattern: "${project.beatPattern.name}" (${project.bpm} BPM)`
                      : `🎹 Live MIDI Synth Pattern (${project.midiNotes.length} notes, Patch: ${project.synthConfig.patch})`}
                  </div>
                )}

                {/* Audio Clips */}
                {track.clips.map((clip) => {
                  const left = clip.startTime * pxPerSec;
                  const width = Math.max(24, clip.duration * pxPerSec);
                  const isClipSelected = clip.id === selectedClipId;
                  return (
                    <div
                      key={clip.id}
                      style={{
                        left,
                        width,
                        borderColor: isClipSelected ? '#22d3ee' : clip.color,
                      }}
                      onPointerDown={(e) => {
                        e.stopPropagation();
                        onSelectTrack(track.id);
                        onSelectClip(clip.id);
                        setDragState({ mode: 'move', trackId: track.id, clip, startX: e.clientX });
                      }}
                      className={`absolute top-1.5 bottom-1.5 rounded-md border bg-[#161c2b]/90 overflow-hidden cursor-grab active:cursor-grabbing group touch-none ${
                        isClipSelected ? 'ring-2 ring-cyan-400/40' : ''
                      }`}
                    >
                      {/* Clip Header */}
                      <div
                        className="h-4 px-1.5 text-[10px] font-semibold text-white truncate flex items-center justify-between"
                        style={{ backgroundColor: `${clip.color}44` }}
                      >
                        <span className="truncate">{clip.name}</span>
                        <span className="text-[9px] font-mono-tech opacity-75">
                          {clip.duration.toFixed(1)}s
                        </span>
                      </div>

                      {/* Waveform Peaks */}
                      <div className="h-[calc(100%-16px)] px-0.5 flex items-center gap-px">
                        {clip.peaks.map((pk, idx) => (
                          <div
                            key={idx}
                            style={{
                              height: `${Math.max(8, Math.min(100, pk * 100))}%`,
                              backgroundColor: clip.color,
                            }}
                            className="flex-1 rounded-full opacity-80"
                          />
                        ))}
                      </div>

                      {/* Trim Left Handle */}
                      <div
                        onPointerDown={(e) => {
                          e.stopPropagation();
                          setDragState({
                            mode: 'trimLeft',
                            trackId: track.id,
                            clip,
                            startX: e.clientX,
                          });
                        }}
                        className="absolute left-0 top-0 bottom-0 w-3 sm:w-2 cursor-ew-resize hover:bg-cyan-400/40 touch-none"
                      />
                      {/* Trim Right Handle */}
                      <div
                        onPointerDown={(e) => {
                          e.stopPropagation();
                          setDragState({
                            mode: 'trimRight',
                            trackId: track.id,
                            clip,
                            startX: e.clientX,
                          });
                        }}
                        className="absolute right-0 top-0 bottom-0 w-3 sm:w-2 cursor-ew-resize hover:bg-cyan-400/40 touch-none"
                      />
                    </div>
                  );
                })}
              </div>
            ))}

            {/* Playhead */}
            <div
              style={{ left: playheadSec * pxPerSec }}
              className="absolute top-0 bottom-0 w-0.5 bg-cyan-400 shadow-[0_0_8px_#22d3ee] pointer-events-none z-10"
            >
              <div className="w-2.5 h-2.5 bg-cyan-400 -ml-1 rotate-45 -mt-0.5" />
            </div>
          </div>
        </div>
        </div>
      </div>
    </div>
  );
};
