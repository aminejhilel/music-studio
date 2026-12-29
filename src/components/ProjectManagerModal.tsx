import React, { useState } from 'react';
import { Copy, FolderOpen, Plus, Trash2, X } from 'lucide-react';
import { StudioProject } from '../types/studio';

interface ProjectManagerModalProps {
  currentProject: StudioProject;
  projects: StudioProject[];
  onCreateNew: (name: string) => void;
  onLoadProject: (proj: StudioProject) => void;
  onDuplicateProject: (proj: StudioProject) => void;
  onRenameProject: (name: string) => void;
  onDeleteProject: (id: string) => void;
  onClose: () => void;
}

export const ProjectManagerModal: React.FC<ProjectManagerModalProps> = ({
  currentProject,
  projects,
  onCreateNew,
  onLoadProject,
  onDuplicateProject,
  onRenameProject,
  onDeleteProject,
  onClose,
}) => {
  const [newName, setNewName] = useState('');
  const [renameVal, setRenameVal] = useState(currentProject.name);

  return (
    <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4">
      <div className="w-full max-w-lg max-h-[90dvh] overflow-y-auto bg-[#11141c] border border-[#2a3247] rounded-2xl p-4 sm:p-5 space-y-4 shadow-2xl">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <FolderOpen className="w-5 h-5 text-cyan-400" />
            <h3 className="text-base font-bold text-white">Studio Project Manager</h3>
          </div>
          <button onClick={onClose} className="text-slate-400 hover:text-white">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Rename current project */}
        <div className="flex flex-col sm:flex-row gap-2">
          <input
            type="text"
            value={renameVal}
            onChange={(e) => setRenameVal(e.target.value)}
            className="flex-1 bg-[#090b10] border border-[#283045] rounded-lg px-3 py-1.5 text-xs text-white"
          />
          <button
            onClick={() => onRenameProject(renameVal.trim() || currentProject.name)}
            className="px-3 py-1.5 rounded-lg bg-[#1a2030] border border-[#2b3347] text-xs text-cyan-300 font-semibold shrink-0"
          >
            Rename Current
          </button>
        </div>

        {/* Create new project */}
        <div className="flex flex-col sm:flex-row gap-2">
          <input
            type="text"
            placeholder="New project name..."
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            className="flex-1 bg-[#090b10] border border-[#283045] rounded-lg px-3 py-1.5 text-xs text-white"
          />
          <button
            onClick={() => {
              onCreateNew(newName.trim() || 'New Studio Session');
              setNewName('');
              onClose();
            }}
            className="px-3 py-1.5 rounded-lg bg-cyan-500 text-slate-950 font-bold text-xs flex items-center justify-center gap-1 shrink-0"
          >
            <Plus className="w-3.5 h-3.5" /> New Project
          </button>
        </div>

        {/* Saved Projects List */}
        <div className="max-h-64 overflow-y-auto space-y-2">
          {projects.map((p) => (
            <div
              key={p.id}
              className={`p-3 rounded-xl border flex items-center justify-between gap-2 ${
                p.id === currentProject.id
                  ? 'bg-cyan-500/10 border-cyan-500/40'
                  : 'bg-[#151a26] border-[#262d40]'
              }`}
            >
              <div className="min-w-0">
                <div className="text-xs font-bold text-white truncate">{p.name}</div>
                <div className="text-[10px] text-slate-400">
                  {p.bpm} BPM • {p.key} {p.scale} • {p.tracks.length} tracks
                </div>
              </div>
              <div className="flex items-center gap-1">
                {p.id !== currentProject.id && (
                  <button
                    onClick={() => {
                      onLoadProject(p);
                      onClose();
                    }}
                    className="px-2.5 py-1 rounded bg-cyan-500/20 text-cyan-300 text-xs font-semibold"
                  >
                    Load
                  </button>
                )}
                <button
                  onClick={() => onDuplicateProject(p)}
                  className="p-1.5 rounded bg-[#1a2030] text-slate-300 hover:text-white"
                  title="Duplicate Project"
                >
                  <Copy className="w-3.5 h-3.5" />
                </button>
                {projects.length > 1 && p.id !== currentProject.id && (
                  <button
                    onClick={() => onDeleteProject(p.id)}
                    className="p-1.5 rounded bg-rose-500/15 text-rose-400 hover:bg-rose-500/25"
                    title="Delete Project"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
