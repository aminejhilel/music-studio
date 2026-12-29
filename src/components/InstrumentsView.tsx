import React, { useEffect, useState } from 'react';
import { Download, Music, Piano, Trash2 } from 'lucide-react';
import { MidiNote, NoteName, ScaleType, SynthConfig, SynthPatch } from '../types/studio';
import { isNoteInScale, midiToNoteName } from '../utils/musicTheory';
import { SYNTH_PATCHES } from '../audio/polySynth';
import { studioEngine } from '../audio/StudioAudioEngine';
import { encodeMidiBlob } from '../audio/exportEngine';

interface InstrumentsViewProps {
  synthConfig: SynthConfig;
  midiNotes: MidiNote[];
  bpm: number;
  projectKey: NoteName;
  projectScale: ScaleType;
  onUpdateSynth: (patch: Partial<SynthConfig>) => void;
  onUpdateMidiNotes: (notes: MidiNote[]) => void;
}

const PIANO_ROLL_NOTES = Array.from({ length: 25 }, (_, i) => 72 - i); // C5 down to C3
const TOTAL_STEPS = 32;

export const InstrumentsView: React.FC<InstrumentsViewProps> = ({
  synthConfig,
  midiNotes,
  bpm,
  projectKey,
  projectScale,
  onUpdateSynth,
  onUpdateMidiNotes,
}) => {
  const [selectedVelocity, setSelectedVelocity] = useState(100);
  const [midiConnected, setMidiConnected] = useState<string | null>(null);

  // Optional Web MIDI API support
  useEffect(() => {
    if (!('requestMIDIAccess' in navigator)) return;
    navigator
      .requestMIDIAccess()
      .then((access) => {
        const inputs = Array.from(access.inputs.values());
        if (inputs.length > 0) setMidiConnected(inputs[0].name || 'MIDI Keyboard');
        inputs.forEach((input) => {
          input.onmidimessage = (msg) => {
            if (!msg.data || msg.data.length < 3) return;
            const [status, note, vel] = msg.data;
            if ((status & 0xf0) === 0x90 && vel > 0) {
              studioEngine.previewSynthNote(note, 0.4, synthConfig);
            }
          };
        });
      })
      .catch(() => {});
  }, [synthConfig]);

  const toggleMidiCell = (pitch: number, step: number) => {
    const existing = midiNotes.find(
      (n) => n.pitch === pitch && step >= n.startStep && step < n.startStep + n.durationSteps
    );
    if (existing) {
      onUpdateMidiNotes(midiNotes.filter((n) => n.id !== existing.id));
    } else {
      studioEngine.previewSynthNote(pitch, 0.25, synthConfig);
      onUpdateMidiNotes([
        ...midiNotes,
        {
          id: `mn-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
          pitch,
          startStep: step,
          durationSteps: 2,
          velocity: selectedVelocity,
        },
      ]);
    }
  };

  const handleExportMidi = () => {
    const blob = encodeMidiBlob(midiNotes, bpm);
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'melody.mid';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="h-full overflow-y-auto p-3 sm:p-4 flex flex-col gap-3 sm:gap-4">
      {/* Top: Synth Patch & Sound Design */}
      <div className="bg-[#11141c] border border-[#23293a] rounded-xl p-3 sm:p-4 grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-5 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Music className="w-4 h-4 text-violet-400" />
              <h2 className="text-sm font-bold text-white">Virtual Synthesizer & Instruments</h2>
            </div>
            {midiConnected && (
              <span className="text-[10px] px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300">
                MIDI: {midiConnected}
              </span>
            )}
          </div>

          <div className="flex flex-wrap gap-1.5">
            {(Object.keys(SYNTH_PATCHES) as SynthPatch[]).map((p) => (
              <button
                key={p}
                onClick={() => onUpdateSynth({ ...SYNTH_PATCHES[p] })}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold capitalize transition ${
                  synthConfig.patch === p
                    ? 'bg-violet-500/25 text-violet-200 border border-violet-500/50'
                    : 'bg-[#171c28] text-slate-300 border border-[#262d40]'
                }`}
              >
                {p}
              </button>
            ))}
          </div>
        </div>

        <div className="lg:col-span-7 grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div>
            <div className="flex justify-between text-[11px] mb-1">
              <span className="text-slate-400">Filter Cutoff</span>
              <span className="font-mono-tech text-cyan-300">{synthConfig.cutoffHz} Hz</span>
            </div>
            <input
              type="range"
              min={150}
              max={10000}
              step={50}
              value={synthConfig.cutoffHz}
              onChange={(e) => onUpdateSynth({ cutoffHz: Number(e.target.value) })}
              className="w-full daw-slider"
            />
          </div>
          <div>
            <div className="flex justify-between text-[11px] mb-1">
              <span className="text-slate-400">Attack</span>
              <span className="font-mono-tech text-cyan-300">{synthConfig.attack.toFixed(2)}s</span>
            </div>
            <input
              type="range"
              min={0.004}
              max={0.8}
              step={0.01}
              value={synthConfig.attack}
              onChange={(e) => onUpdateSynth({ attack: Number(e.target.value) })}
              className="w-full daw-slider"
            />
          </div>
          <div>
            <div className="flex justify-between text-[11px] mb-1">
              <span className="text-slate-400">Release</span>
              <span className="font-mono-tech text-cyan-300">{synthConfig.release.toFixed(2)}s</span>
            </div>
            <input
              type="range"
              min={0.05}
              max={1.5}
              step={0.02}
              value={synthConfig.release}
              onChange={(e) => onUpdateSynth({ release: Number(e.target.value) })}
              className="w-full daw-slider"
            />
          </div>
          <div>
            <div className="flex justify-between text-[11px] mb-1">
              <span className="text-slate-400">Note Velocity</span>
              <span className="font-mono-tech text-violet-300">{selectedVelocity}</span>
            </div>
            <input
              type="range"
              min={20}
              max={127}
              value={selectedVelocity}
              onChange={(e) => setSelectedVelocity(Number(e.target.value))}
              className="w-full daw-slider"
            />
          </div>
        </div>
      </div>

      {/* Piano Roll & Virtual Keyboard */}
      <div className="bg-[#11141c] border border-[#23293a] rounded-xl p-3 sm:p-4 flex-1 flex flex-col gap-3 min-h-[340px] sm:min-h-[380px]">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 text-xs text-slate-300">
            <Piano className="w-4 h-4 text-cyan-400 shrink-0" />
            <span className="font-bold text-white">MIDI Piano Roll</span>
            <span className="text-slate-400">
              ({projectKey} {projectScale})
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => onUpdateMidiNotes([])}
              className="px-2.5 py-1 rounded bg-rose-500/15 text-rose-300 text-xs flex items-center gap-1"
            >
              <Trash2 className="w-3.5 h-3.5" /> Clear MIDI
            </button>
            <button
              onClick={handleExportMidi}
              className="px-2.5 py-1 rounded bg-cyan-500/20 text-cyan-300 border border-cyan-500/40 text-xs font-semibold flex items-center gap-1"
            >
              <Download className="w-3.5 h-3.5" /> Export .MID
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-auto border border-[#23293a] rounded-lg bg-[#090b10]">
          <div className="min-w-[820px]">
            {PIANO_ROLL_NOTES.map((pitch) => {
              const inScale = isNoteInScale(pitch, projectKey, projectScale);
              const name = midiToNoteName(pitch);
              const isSharp = name.includes('#');
              return (
                <div key={pitch} className="flex items-center h-5 border-b border-[#151926]">
                  {/* Virtual Piano Key */}
                  <button
                    onPointerDown={() => studioEngine.previewSynthNote(pitch, 0.35, synthConfig)}
                    className={`w-16 shrink-0 h-full px-2 text-left text-[10px] font-mono-tech border-r border-[#262d40] flex items-center justify-between ${
                      isSharp ? 'bg-[#0f131d] text-slate-400' : 'bg-[#1a2030] text-slate-200'
                    } hover:bg-cyan-500/30`}
                  >
                    <span>{name}</span>
                    {inScale && <span className="w-1.5 h-1.5 rounded-full bg-cyan-400" />}
                  </button>

                  {/* 32 Steps */}
                  <div className="flex-1 flex h-full">
                    {Array.from({ length: TOTAL_STEPS }).map((_, step) => {
                      const note = midiNotes.find(
                        (n) =>
                          n.pitch === pitch &&
                          step >= n.startStep &&
                          step < n.startStep + n.durationSteps
                      );
                      return (
                        <div
                          key={step}
                          onClick={() => toggleMidiCell(pitch, step)}
                          className={`flex-1 h-full border-r cursor-pointer ${
                            step % 4 === 3 ? 'border-[#283045]' : 'border-[#141925]'
                          } ${
                            note
                              ? 'bg-violet-500 hover:bg-violet-400'
                              : inScale
                              ? 'bg-[#101624] hover:bg-[#1a2338]'
                              : 'bg-[#090b10] hover:bg-[#131722]'
                          }`}
                        />
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
