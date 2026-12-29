import React, { useState } from 'react';
import { Download, Loader2, ShieldCheck, Volume2, X } from 'lucide-react';
import { MasteringConfig, StudioProject } from '../types/studio';
import {
  encodeMp3Blob,
  encodeWavBlob,
  ExportOptions,
  renderProjectOffline,
} from '../audio/exportEngine';

interface MasteringViewProps {
  project: StudioProject;
  onUpdateMastering: (patch: Partial<MasteringConfig>) => void;
  onOpenExport: () => void;
}

export const MasteringView: React.FC<MasteringViewProps> = ({
  project,
  onUpdateMastering,
  onOpenExport,
}) => {
  const m = project.mastering;

  return (
    <div className="h-full overflow-y-auto p-4 grid grid-cols-1 lg:grid-cols-12 gap-4">
      <div className="lg:col-span-8 bg-[#11141c] border border-[#23293a] rounded-xl p-5 space-y-5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Volume2 className="w-5 h-5 text-cyan-400" />
            <h2 className="text-base font-bold text-white">Master Bus Processing Chain</h2>
          </div>
          <button
            onClick={() => onUpdateMastering({ enabled: !m.enabled })}
            className={`px-3 py-1 rounded-full text-xs font-bold ${
              m.enabled
                ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                : 'bg-[#1a2030] text-slate-400'
            }`}
          >
            {m.enabled ? 'MASTERING ACTIVE' : 'BYPASSED'}
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="bg-[#090b10] border border-[#23293a] rounded-lg p-3 space-y-2">
            <div className="text-xs font-bold text-cyan-300">Master 3-Band EQ</div>
            {(['eqLowDb', 'eqMidDb', 'eqHighDb'] as const).map((k) => (
              <div key={k}>
                <div className="flex justify-between text-[11px]">
                  <span className="text-slate-400">
                    {k === 'eqLowDb' ? 'Low Shelf' : k === 'eqMidDb' ? 'Mid Presence' : 'High Air'}
                  </span>
                  <span className="font-mono-tech text-white">{m[k]} dB</span>
                </div>
                <input
                  type="range"
                  min={-8}
                  max={8}
                  step={0.5}
                  value={m[k]}
                  onChange={(e) => onUpdateMastering({ [k]: Number(e.target.value) })}
                  className="w-full daw-slider"
                />
              </div>
            ))}
          </div>

          <div className="bg-[#090b10] border border-[#23293a] rounded-lg p-3 space-y-2">
            <div className="text-xs font-bold text-violet-300">Glue Compressor</div>
            <div>
              <div className="flex justify-between text-[11px]">
                <span className="text-slate-400">Threshold</span>
                <span className="font-mono-tech text-white">{m.compThresholdDb} dB</span>
              </div>
              <input
                type="range"
                min={-30}
                max={0}
                step={1}
                value={m.compThresholdDb}
                onChange={(e) => onUpdateMastering({ compThresholdDb: Number(e.target.value) })}
                className="w-full daw-slider"
              />
            </div>
            <div>
              <div className="flex justify-between text-[11px]">
                <span className="text-slate-400">Ratio</span>
                <span className="font-mono-tech text-white">{m.compRatio}:1</span>
              </div>
              <input
                type="range"
                min={1}
                max={10}
                step={0.5}
                value={m.compRatio}
                onChange={(e) => onUpdateMastering({ compRatio: Number(e.target.value) })}
                className="w-full daw-slider"
              />
            </div>
          </div>

          <div className="bg-[#090b10] border border-[#23293a] rounded-lg p-3 space-y-2">
            <div className="text-xs font-bold text-rose-300">Brickwall Limiter & Stereo</div>
            <div>
              <div className="flex justify-between text-[11px]">
                <span className="text-slate-400">Ceiling</span>
                <span className="font-mono-tech text-white">{m.limiterCeilingDb} dB</span>
              </div>
              <input
                type="range"
                min={-6}
                max={0}
                step={0.2}
                value={m.limiterCeilingDb}
                onChange={(e) => onUpdateMastering({ limiterCeilingDb: Number(e.target.value) })}
                className="w-full daw-slider"
              />
            </div>
            <label className="flex items-center justify-between text-xs text-slate-300 pt-2 cursor-pointer">
              <span>Normalize on Export (-0.4 dBFS)</span>
              <input
                type="checkbox"
                checked={m.normalizeOnExport}
                onChange={(e) => onUpdateMastering({ normalizeOnExport: e.target.checked })}
                className="accent-cyan-500"
              />
            </label>
          </div>
        </div>
      </div>

      <div className="lg:col-span-4 bg-[#11141c] border border-[#23293a] rounded-xl p-5 flex flex-col justify-between">
        <div className="space-y-3">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-emerald-400" />
            <h3 className="text-sm font-bold text-white">Offline Render & Export</h3>
          </div>
          <p className="text-xs text-slate-400 leading-relaxed">
            Your entire multitrack project—including all vocal recordings, Auto-Tune, FX chains, Beat Maker drums, MIDI Synth, and Master Bus—is rendered offline with zero-glitch precision.
          </p>
        </div>

        <button
          onClick={onOpenExport}
          className="w-full py-3 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-white font-bold text-sm flex items-center justify-center gap-2 shadow-lg shadow-cyan-500/20"
        >
          <Download className="w-4 h-4" />
          Open Export Studio
        </button>
      </div>
    </div>
  );
};

interface ExportModalProps {
  project: StudioProject;
  buffers: Map<string, AudioBuffer>;
  onClose: () => void;
}

export const ExportModal: React.FC<ExportModalProps> = ({ project, buffers, onClose }) => {
  const [format, setFormat] = useState<'wav' | 'mp3'>('wav');
  const [sampleRate, setSampleRate] = useState<44100 | 48000>(44100);
  const [bitDepth, setBitDepth] = useState<16 | 24>(16);
  const [mp3Bitrate, setMp3Bitrate] = useState<128 | 192 | 320>(320);
  const [channels, setChannels] = useState<1 | 2>(2);
  const [exportScope, setExportScope] = useState<'all' | 'selected'>('all');
  const [selectedIds, setSelectedIds] = useState<string[]>(project.tracks.map((t) => t.id));
  const [rendering, setRendering] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const handleExport = async () => {
    setRendering(true);
    setStatusMsg('Rendering multitrack mix offline...');
    try {
      const opts: ExportOptions = {
        format,
        sampleRate,
        bitDepth,
        mp3Bitrate,
        channels,
        selectedTrackIds: exportScope === 'selected' ? selectedIds : undefined,
      };
      const rendered = await renderProjectOffline(project, buffers, opts);
      setStatusMsg(`Encoding ${format.toUpperCase()}...`);
      const blob =
        format === 'wav'
          ? encodeWavBlob(rendered, bitDepth)
          : encodeMp3Blob(rendered, mp3Bitrate);

      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${project.name.replace(/[^a-z0-9-_]/gi, '_')}.${format}`;
      a.click();
      URL.revokeObjectURL(url);
      setStatusMsg('Export complete!');
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : 'Export failed.');
    } finally {
      setRendering(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4">
      <div className="w-full max-w-lg max-h-[90dvh] overflow-y-auto bg-[#11141c] border border-[#2a3247] rounded-2xl p-4 sm:p-5 space-y-4 shadow-2xl">
        <div className="flex items-center justify-between">
          <h3 className="text-base font-bold text-white">Export Finished Song</h3>
          <button onClick={onClose} className="text-slate-400 hover:text-white">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="text-xs text-slate-400 block mb-1">Format</label>
            <select
              value={format}
              onChange={(e) => setFormat(e.target.value as 'wav' | 'mp3')}
              className="w-full bg-[#090b10] border border-[#283045] rounded-lg px-3 py-2 text-xs text-white"
            >
              <option value="wav">WAV (Lossless PCM)</option>
              <option value="mp3">MP3 (LAME Stereo)</option>
            </select>
          </div>

          <div>
            <label className="text-xs text-slate-400 block mb-1">Sample Rate</label>
            <select
              value={sampleRate}
              onChange={(e) => setSampleRate(Number(e.target.value) as 44100 | 48000)}
              className="w-full bg-[#090b10] border border-[#283045] rounded-lg px-3 py-2 text-xs text-white"
            >
              <option value={44100}>44,100 Hz (CD Standard)</option>
              <option value={48000}>48,000 Hz (Studio / Video)</option>
            </select>
          </div>

          {format === 'wav' ? (
            <div>
              <label className="text-xs text-slate-400 block mb-1">Bit Depth</label>
              <select
                value={bitDepth}
                onChange={(e) => setBitDepth(Number(e.target.value) as 16 | 24)}
                className="w-full bg-[#090b10] border border-[#283045] rounded-lg px-3 py-2 text-xs text-white"
              >
                <option value={16}>16-bit PCM</option>
                <option value={24}>24-bit Studio PCM</option>
              </select>
            </div>
          ) : (
            <div>
              <label className="text-xs text-slate-400 block mb-1">MP3 Bitrate</label>
              <select
                value={mp3Bitrate}
                onChange={(e) => setMp3Bitrate(Number(e.target.value) as 128 | 192 | 320)}
                className="w-full bg-[#090b10] border border-[#283045] rounded-lg px-3 py-2 text-xs text-white"
              >
                <option value={320}>320 kbps (High)</option>
                <option value={192}>192 kbps (Standard)</option>
                <option value={128}>128 kbps (Compact)</option>
              </select>
            </div>
          )}

          <div>
            <label className="text-xs text-slate-400 block mb-1">Channels</label>
            <select
              value={channels}
              onChange={(e) => setChannels(Number(e.target.value) as 1 | 2)}
              className="w-full bg-[#090b10] border border-[#283045] rounded-lg px-3 py-2 text-xs text-white"
            >
              <option value={2}>Stereo</option>
              <option value={1}>Mono</option>
            </select>
          </div>
        </div>

        <div>
          <label className="text-xs text-slate-400 block mb-1">Export Scope</label>
          <div className="flex gap-2 mb-2">
            <button
              onClick={() => setExportScope('all')}
              className={`flex-1 py-1.5 rounded-lg text-xs font-semibold ${
                exportScope === 'all' ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/40' : 'bg-[#171c28] text-slate-400'
              }`}
            >
              Full Mix (All Tracks)
            </button>
            <button
              onClick={() => setExportScope('selected')}
              className={`flex-1 py-1.5 rounded-lg text-xs font-semibold ${
                exportScope === 'selected' ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/40' : 'bg-[#171c28] text-slate-400'
              }`}
            >
              Selected Stems
            </button>
          </div>

          {exportScope === 'selected' && (
            <div className="max-h-28 overflow-y-auto bg-[#090b10] border border-[#23293a] rounded-lg p-2 space-y-1">
              {project.tracks.map((t) => (
                <label key={t.id} className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={selectedIds.includes(t.id)}
                    onChange={(e) => {
                      if (e.target.checked) setSelectedIds([...selectedIds, t.id]);
                      else setSelectedIds(selectedIds.filter((id) => id !== t.id));
                    }}
                    className="accent-cyan-500"
                  />
                  {t.name}
                </label>
              ))}
            </div>
          )}
        </div>

        {statusMsg && <div className="text-xs text-cyan-300">{statusMsg}</div>}

        <button
          onClick={handleExport}
          disabled={rendering}
          className="w-full py-2.5 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 text-white font-bold text-sm flex items-center justify-center gap-2 disabled:opacity-50"
        >
          {rendering ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
          {rendering ? 'Rendering Audio...' : `Export ${format.toUpperCase()}`}
        </button>
      </div>
    </div>
  );
};
