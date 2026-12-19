import React, { useRef, useState } from 'react';
import { FolderOpen, Heart, Play, Plus, Search, Square, Upload } from 'lucide-react';
import { LibrarySample } from '../types/studio';

interface MusicLibraryViewProps {
  samples: LibrarySample[];
  onImportSamples: (files: FileList, category: LibrarySample['category']) => void;
  onToggleFavorite: (id: string) => void;
  onPreviewSample: (sample: LibrarySample) => void;
  onStopPreview: () => void;
  onAddToTimeline: (sample: LibrarySample) => void;
}

export const MusicLibraryView: React.FC<MusicLibraryViewProps> = ({
  samples,
  onImportSamples,
  onToggleFavorite,
  onPreviewSample,
  onStopPreview,
  onAddToTimeline,
}) => {
  const [query, setQuery] = useState('');
  const [filterCat, setFilterCat] = useState<'all' | 'favorites' | LibrarySample['category']>('all');
  const [importCat, setImportCat] = useState<LibrarySample['category']>('beat');
  const fileRef = useRef<HTMLInputElement | null>(null);

  const filtered = samples.filter((s) => {
    const matchQ = s.name.toLowerCase().includes(query.toLowerCase());
    if (!matchQ) return false;
    if (filterCat === 'all') return true;
    if (filterCat === 'favorites') return s.favorite;
    return s.category === filterCat;
  });

  return (
    <div className="h-full overflow-y-auto p-4 flex flex-col gap-4">
      <div className="bg-[#11141c] border border-[#23293a] rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <FolderOpen className="w-4 h-4 text-emerald-400" />
          <h2 className="text-sm font-bold text-white">Music & Sample Library</h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-500 absolute left-2.5 top-2" />
            <input
              type="text"
              placeholder="Search samples, beats, vocals..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className="bg-[#090b10] border border-[#283045] rounded-lg pl-8 pr-3 py-1.5 text-xs text-white focus:outline-none focus:border-cyan-500 w-56"
            />
          </div>

          <select
            value={importCat}
            onChange={(e) => setImportCat(e.target.value as LibrarySample['category'])}
            className="bg-[#090b10] border border-[#283045] rounded-lg px-2 py-1.5 text-xs text-slate-200"
          >
            <option value="beat">Beat</option>
            <option value="instrumental">Instrumental</option>
            <option value="vocal">Vocal</option>
            <option value="oneshot">One-Shot</option>
          </select>

          <button
            onClick={() => fileRef.current?.click()}
            className="px-3 py-1.5 rounded-lg bg-emerald-500 text-slate-950 font-semibold text-xs flex items-center gap-1.5 hover:bg-emerald-400"
          >
            <Upload className="w-3.5 h-3.5" /> Import Audio
          </button>
          <input
            ref={fileRef}
            type="file"
            multiple
            accept="audio/*,.mp3,.wav,.ogg,.flac"
            className="hidden"
            onChange={(e) => {
              if (e.target.files?.length) {
                onImportSamples(e.target.files, importCat);
                e.target.value = '';
              }
            }}
          />
        </div>
      </div>

      {/* Filter Tabs */}
      <div className="flex items-center gap-1.5">
        {(['all', 'favorites', 'beat', 'instrumental', 'vocal', 'oneshot'] as const).map((cat) => (
          <button
            key={cat}
            onClick={() => setFilterCat(cat)}
            className={`px-3 py-1 rounded-md text-xs font-medium capitalize ${
              filterCat === cat
                ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/40'
                : 'bg-[#11141c] text-slate-400 border border-[#23293a] hover:text-white'
            }`}
          >
            {cat}
          </button>
        ))}
        <button
          onClick={onStopPreview}
          className="ml-auto px-2.5 py-1 rounded bg-[#171c28] text-slate-300 text-xs flex items-center gap-1 hover:text-white"
        >
          <Square className="w-3 h-3" /> Stop Preview
        </button>
      </div>

      {/* Sample Grid */}
      {filtered.length === 0 ? (
        <div className="flex-1 bg-[#11141c] border border-dashed border-[#262d40] rounded-xl flex flex-col items-center justify-center p-10 text-slate-400 text-xs">
          Import your MP3, WAV, OGG, or FLAC beats, instrumentals, and vocal stems to build your studio library.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {filtered.map((s) => (
            <div
              key={s.id}
              className="bg-[#11141c] border border-[#23293a] rounded-xl p-3 flex flex-col justify-between gap-2"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-xs font-bold text-white truncate">{s.name}</div>
                  <div className="text-[10px] text-slate-400 uppercase mt-0.5">
                    {s.category} • {s.duration.toFixed(1)}s • {s.sampleRate} Hz
                  </div>
                </div>
                <button
                  onClick={() => onToggleFavorite(s.id)}
                  className={`p-1 rounded ${s.favorite ? 'text-rose-400' : 'text-slate-500 hover:text-white'}`}
                >
                  <Heart className={`w-4 h-4 ${s.favorite ? 'fill-current' : ''}`} />
                </button>
              </div>

              <div className="h-8 bg-[#090b10] rounded px-1 flex items-center gap-px">
                {s.peaks.slice(0, 60).map((pk, idx) => (
                  <div
                    key={idx}
                    style={{ height: `${Math.max(10, pk * 100)}%` }}
                    className="flex-1 bg-cyan-500/70 rounded-full"
                  />
                ))}
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={() => onPreviewSample(s)}
                  className="flex-1 py-1.5 rounded bg-[#171c28] hover:bg-[#202738] text-xs text-slate-200 flex items-center justify-center gap-1"
                >
                  <Play className="w-3 h-3" /> Preview
                </button>
                <button
                  onClick={() => onAddToTimeline(s)}
                  className="flex-1 py-1.5 rounded bg-cyan-500/20 hover:bg-cyan-500/30 text-cyan-300 border border-cyan-500/40 text-xs font-semibold flex items-center justify-center gap-1"
                >
                  <Plus className="w-3 h-3" /> Add to Track
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
