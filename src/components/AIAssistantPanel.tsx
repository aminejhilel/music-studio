import React, { useState } from 'react';
import { Send, Sparkles, Wand2, X } from 'lucide-react';
import { AssistantAction, AssistantMessage, generateAssistantReply } from '../utils/aiAssistant';
import { PitchTelemetry, StudioProject, Track } from '../types/studio';

interface AIAssistantPanelProps {
  project: StudioProject;
  armedTrack: Track | undefined;
  telemetry: PitchTelemetry;
  inputPeak: number;
  masterPeak: number;
  onApplyAction: (action: AssistantAction) => void;
  onClose: () => void;
}

export const AIAssistantPanel: React.FC<AIAssistantPanelProps> = ({
  project,
  armedTrack,
  telemetry,
  inputPeak,
  masterPeak,
  onApplyAction,
  onClose,
}) => {
  const [input, setInput] = useState('');
  const [messages, setMessages] = useState<AssistantMessage[]>([
    {
      id: 'welcome',
      role: 'assistant',
      text: 'I am your **AI Music Producer**. Tell me what vocal sound or beat vibe you want (e.g. *"modern melodic trap vocal"*, *"R&B vocal"*, or *"check my mix for clipping"*), and I will configure your Auto-Tune, EQ, Compression, and FX.',
      timestamp: Date.now(),
    },
  ]);

  const sendPrompt = (promptText: string) => {
    const trimmed = promptText.trim();
    if (!trimmed) return;
    const userMsg: AssistantMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      text: trimmed,
      timestamp: Date.now(),
    };
    const reply = generateAssistantReply(
      trimmed,
      project,
      armedTrack,
      telemetry,
      inputPeak,
      masterPeak
    );
    setMessages((prev) => [...prev, userMsg, reply]);
    setInput('');
  };

  return (
    <aside className="fixed inset-0 z-40 md:static md:w-80 shrink-0 bg-[#11141c] border-l border-[#23293a] flex flex-col h-full">
      <div className="h-11 px-3 border-b border-[#23293a] flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-violet-400" />
          <span className="text-xs font-bold text-white">AI Music Producer</span>
        </div>
        <button onClick={onClose} className="text-slate-400 hover:text-white">
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Quick Prompts */}
      <div className="p-2 border-b border-[#1c2130] flex flex-wrap gap-1">
        {[
          'Modern melodic trap vocal',
          'Drill rap mix',
          'R&B vocal chain',
          'Fix clipping & noise',
        ].map((q) => (
          <button
            key={q}
            onClick={() => sendPrompt(q)}
            className="px-2 py-1 rounded bg-[#171c28] hover:bg-[#22293a] text-[10px] text-violet-300 border border-[#283045]"
          >
            {q}
          </button>
        ))}
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto p-3 space-y-3">
        {messages.map((m) => (
          <div
            key={m.id}
            className={`rounded-xl p-2.5 text-xs leading-relaxed ${
              m.role === 'user'
                ? 'bg-cyan-500/15 border border-cyan-500/30 text-cyan-100 ml-6'
                : 'bg-[#171c28] border border-[#262d40] text-slate-200 mr-2'
            }`}
          >
            <div className="whitespace-pre-line">{m.text}</div>
            {m.actions && m.actions.length > 0 && (
              <div className="mt-2 pt-2 border-t border-[#262d40] space-y-1.5">
                {m.actions.map((act, idx) => (
                  <button
                    key={idx}
                    onClick={() => onApplyAction(act)}
                    className="w-full py-1.5 px-2.5 rounded-lg bg-violet-500 hover:bg-violet-400 text-white font-semibold text-[11px] flex items-center justify-center gap-1.5 transition"
                  >
                    <Wand2 className="w-3 h-3" />
                    {act.label}
                  </button>
                ))}
              </div>
            )}
          </div>
        ))}
      </div>

      {/* Input */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          sendPrompt(input);
        }}
        className="p-2.5 border-t border-[#23293a] flex gap-1.5"
      >
        <input
          type="text"
          placeholder="Ask AI Producer..."
          value={input}
          onChange={(e) => setInput(e.target.value)}
          className="flex-1 bg-[#090b10] border border-[#283045] rounded-lg px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-violet-500"
        />
        <button
          type="submit"
          className="p-2 rounded-lg bg-violet-500 hover:bg-violet-400 text-white"
        >
          <Send className="w-3.5 h-3.5" />
        </button>
      </form>
    </aside>
  );
};
