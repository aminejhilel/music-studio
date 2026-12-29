import React, { useEffect, useState } from 'react';
import { StudioProject, Track } from '../types/studio';
import { studioEngine, TrackMeters } from '../audio/StudioAudioEngine';

interface MixingConsoleProps {
  project: StudioProject;
  selectedTrackId: string;
  onSelectTrack: (id: string) => void;
  onUpdateTrack: (trackId: string, patch: Partial<Track>) => void;
  onMasterVolumeChange: (val: number) => void;
}

export const MixingConsole: React.FC<MixingConsoleProps> = ({
  project,
  selectedTrackId,
  onSelectTrack,
  onUpdateTrack,
  onMasterVolumeChange,
}) => {
  const [meters, setMeters] = useState<Record<string, TrackMeters>>({});
  const [masterMeter, setMasterMeter] = useState<TrackMeters>({ rms: 0, peak: 0, clipped: false });
  const [masterVol, setMasterVol] = useState(0.92);

  useEffect(() => {
    const id = window.setInterval(() => {
      const next: Record<string, TrackMeters> = {};
      for (const t of project.tracks) {
        next[t.id] = studioEngine.getTrackMeter(t.id);
      }
      setMeters(next);
      setMasterMeter(studioEngine.getMasterMeter());
    }, 60);
    return () => clearInterval(id);
  }, [project.tracks]);

  return (
    <div className="h-full overflow-auto p-3 sm:p-4 flex items-start sm:items-stretch gap-3 bg-[#090b10]">
      {project.tracks.map((track) => {
        const m = meters[track.id] || { rms: 0, peak: 0, clipped: false };
        const meterPct = Math.min(100, Math.round(m.peak * 100));
        const selected = track.id === selectedTrackId;

        return (
          <div
            key={track.id}
            onClick={() => onSelectTrack(track.id)}
            className={`w-36 shrink-0 min-h-[440px] rounded-xl border p-3 flex flex-col justify-between bg-[#11141c] cursor-pointer ${
              selected ? 'border-cyan-500/60' : 'border-[#23293a]'
            }`}
          >
            <div>
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-bold text-white truncate">{track.name}</span>
                <span
                  className="w-2.5 h-2.5 rounded-full shrink-0"
                  style={{ backgroundColor: track.color }}
                />
              </div>

              {/* 3-Band Channel EQ */}
              <div className="bg-[#090b10] border border-[#1f2536] rounded-lg p-2 space-y-1.5 mb-2">
                <div className="text-[10px] text-slate-500 uppercase font-semibold">Channel EQ</div>
                {(['eqHigh', 'eqMid', 'eqLow'] as const).map((band) => (
                  <div key={band} className="flex items-center gap-1.5">
                    <span className="text-[9px] text-slate-400 w-6">
                      {band === 'eqHigh' ? 'HI' : band === 'eqMid' ? 'MID' : 'LOW'}
                    </span>
                    <input
                      type="range"
                      min={-12}
                      max={12}
                      step={0.5}
                      value={track[band]}
                      onChange={(e) => onUpdateTrack(track.id, { [band]: Number(e.target.value) })}
                      className="flex-1 daw-slider"
                    />
                  </div>
                ))}
              </div>

              {/* Aux Sends */}
              <div className="bg-[#090b10] border border-[#1f2536] rounded-lg p-2 space-y-1.5 mb-2">
                <div className="text-[10px] text-slate-500 uppercase font-semibold">Aux Sends</div>
                <div className="flex items-center gap-1.5">
                  <span className="text-[9px] text-cyan-400 w-6">REV</span>
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.02}
                    value={track.auxReverbSend}
                    onChange={(e) =>
                      onUpdateTrack(track.id, { auxReverbSend: Number(e.target.value) })
                    }
                    className="flex-1 daw-slider"
                  />
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="text-[9px] text-violet-400 w-6">DLY</span>
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.02}
                    value={track.auxDelaySend}
                    onChange={(e) =>
                      onUpdateTrack(track.id, { auxDelaySend: Number(e.target.value) })
                    }
                    className="flex-1 daw-slider"
                  />
                </div>
              </div>

              {/* Pan */}
              <div className="mb-2">
                <div className="flex justify-between text-[10px] text-slate-400 mb-0.5">
                  <span>PAN</span>
                  <span className="font-mono-tech text-cyan-300">
                    {track.pan === 0
                      ? 'C'
                      : track.pan < 0
                      ? `L${Math.round(Math.abs(track.pan) * 100)}`
                      : `R${Math.round(track.pan * 100)}`}
                  </span>
                </div>
                <input
                  type="range"
                  min={-1}
                  max={1}
                  step={0.05}
                  value={track.pan}
                  onChange={(e) => onUpdateTrack(track.id, { pan: Number(e.target.value) })}
                  className="w-full daw-slider"
                />
              </div>
            </div>

            {/* Fader + Meter */}
            <div className="flex items-center justify-center gap-3 h-40 my-1">
              <input
                type="range"
                min={0}
                max={1.4}
                step={0.02}
                value={track.volume}
                onChange={(e) => onUpdateTrack(track.id, { volume: Number(e.target.value) })}
                className="daw-slider-vertical h-36"
              />
              <div className="w-3 h-36 bg-[#090b10] border border-[#23293a] rounded overflow-hidden flex flex-col justify-end p-0.5">
                <div
                  className={`w-full rounded-sm transition-all duration-75 ${
                    m.clipped
                      ? 'bg-rose-500'
                      : meterPct > 75
                      ? 'bg-amber-400'
                      : 'bg-emerald-400'
                  }`}
                  style={{ height: `${meterPct}%` }}
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="text-center text-[11px] font-mono-tech text-slate-300">
                {Math.round(track.volume * 100)}%
              </div>
              <div className="flex gap-1">
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    onUpdateTrack(track.id, { muted: !track.muted });
                  }}
                  className={`flex-1 py-1 rounded text-[10px] font-bold ${
                    track.muted ? 'bg-amber-500 text-slate-950' : 'bg-[#1a2030] text-slate-300'
                  }`}
                >
                  MUTE
                </button>
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    onUpdateTrack(track.id, { solo: !track.solo });
                  }}
                  className={`flex-1 py-1 rounded text-[10px] font-bold ${
                    track.solo ? 'bg-cyan-400 text-slate-950' : 'bg-[#1a2030] text-slate-300'
                  }`}
                >
                  SOLO
                </button>
              </div>
            </div>
          </div>
        );
      })}

      {/* Master Bus Strip */}
      <div className="w-40 shrink-0 rounded-xl border border-cyan-500/40 bg-[#141926] p-3 flex flex-col justify-between">
        <div>
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-bold text-cyan-300">MASTER BUS</span>
            <span
              className={`px-1.5 py-0.5 rounded text-[9px] font-bold ${
                masterMeter.clipped ? 'bg-rose-500 text-white' : 'bg-emerald-500/20 text-emerald-300'
              }`}
            >
              {masterMeter.clipped ? 'CLIP' : 'OK'}
            </span>
          </div>
          <div className="text-[11px] text-slate-400 mb-2">
            RMS: <span className="font-mono-tech text-slate-200">{(masterMeter.rms * 100).toFixed(0)}%</span>
          </div>
        </div>

        <div className="flex items-center justify-center gap-3 h-48">
          <input
            type="range"
            min={0}
            max={1.25}
            step={0.01}
            value={masterVol}
            onChange={(e) => {
              const v = Number(e.target.value);
              setMasterVol(v);
              onMasterVolumeChange(v);
            }}
            className="daw-slider-vertical h-44"
          />
          <div className="w-4 h-44 bg-[#090b10] border border-[#23293a] rounded overflow-hidden flex flex-col justify-end p-0.5">
            <div
              className={`w-full rounded-sm transition-all duration-75 ${
                masterMeter.clipped ? 'bg-rose-500' : 'bg-gradient-to-t from-emerald-500 via-cyan-400 to-amber-400'
              }`}
              style={{ height: `${Math.min(100, Math.round(masterMeter.peak * 100))}%` }}
            />
          </div>
        </div>

        <div className="text-center text-xs font-mono-tech text-cyan-300">
          {Math.round(masterVol * 100)}%
        </div>
      </div>
    </div>
  );
};
