import {
  AutoTuneConfig,
  EffectInstance,
  NoteName,
  PitchTelemetry,
  ScaleType,
  StudioProject,
  Track,
} from '../types/studio';
import { VOCAL_PRESETS } from './musicTheory';

export interface AssistantAction {
  label: string;
  applyPresetId?: string;
  setBpm?: number;
  setKey?: NoteName;
  setScale?: ScaleType;
  setAutoTune?: Partial<AutoTuneConfig>;
  addEffects?: Omit<EffectInstance, 'id'>[];
  setBeatGenre?: string;
}

export interface AssistantMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  diagnostics?: string[];
  actions?: AssistantAction[];
  timestamp: number;
}

export function analyzeStudioState(
  project: StudioProject,
  armedTrack: Track | undefined,
  telemetry: PitchTelemetry,
  inputPeak: number,
  masterPeak: number
): string[] {
  const insights: string[] = [];

  if (inputPeak >= 0.95) {
    insights.push('⚠️ Microphone input is clipping! Lower Input Gain or add a Limiter.');
  } else if (inputPeak > 0.005 && inputPeak < 0.04) {
    insights.push('🎙️ Microphone signal is quiet — consider raising Input Gain for better SNR.');
  }

  if (masterPeak >= 0.98) {
    insights.push('🔴 Master bus is hitting 0 dBFS! Enable Mastering Limiter or pull down track faders.');
  }

  if (telemetry.detectedHz > 0 && telemetry.confidence > 0.55) {
    insights.push(
      `🎵 Live vocal detected at ${telemetry.detectedNote} (${telemetry.detectedHz.toFixed(1)} Hz), stability ${telemetry.stabilityScore}%.`
    );
  }

  if (armedTrack) {
    const hasHP = armedTrack.effects.some((e) => e.type === 'highPass' && e.enabled);
    if (!hasHP) {
      insights.push('🎛️ Tip: Add a High-Pass Filter (~85 Hz) on your vocal track to remove low-end rumble.');
    }
    const hasComp = armedTrack.effects.some((e) => e.type === 'compressor' && e.enabled);
    if (!hasComp) {
      insights.push('🎚️ Tip: Enable a Compressor on your vocal track to keep vocal dynamics consistent.');
    }
  }

  if (insights.length === 0) {
    insights.push(
      `✅ Session healthy: ${project.bpm} BPM in ${project.key} ${project.scale} with ${project.tracks.length} tracks.`
    );
  }

  return insights;
}

export function generateAssistantReply(
  prompt: string,
  project: StudioProject,
  armedTrack: Track | undefined,
  telemetry: PitchTelemetry,
  inputPeak: number,
  masterPeak: number
): AssistantMessage {
  const q = prompt.toLowerCase();
  const diagnostics = analyzeStudioState(project, armedTrack, telemetry, inputPeak, masterPeak);
  const actions: AssistantAction[] = [];
  let text = '';

  if (q.includes('gnawa') || q.includes('chaabi') || q.includes('rai') || q.includes('aita') || q.includes('moroc') || q.includes('maroc') || q.includes('amazigh') || q.includes('andalus')) {
    const isGnawa = q.includes('gnawa');
    const isChaabi = q.includes('chaabi');
    const isRai = q.includes('rai');
    const isAndalus = q.includes('andalus');
    const isAmazigh = q.includes('amazigh') || q.includes('ahidous') || q.includes('ahwach') || q.includes('rif');

    if (isGnawa) {
      text =
        `🇲🇦 **Gnawa / Gnawa Fusion Arrangement**:\n` +
        `• **Instruments**: Guembri (الكمبري) bassline + Qraqeb (القراقب) triplet pulse + Bendir\n` +
        `• **Mode**: Maqam Bayati / Kurd (106–122 BPM)\n` +
        `• **Fusion**: Layer with Trap 808s in the **Moroccan Studio** tab.`;
      actions.push({ label: 'Set Gnawa Fusion BPM (122) & Trap Beat', setBpm: 122, setBeatGenre: 'Trap' });
    } else if (isChaabi) {
      text =
        `🇲🇦 **Chaabi Marocain Arrangement**:\n` +
        `• **Instruments**: Loutar (اللوطار), Bendir (البندير), Darbuka & Ta'arija\n` +
        `• **Mode**: Maqam Rast (quarter-tone 3rd & 7th) at **124–128 BPM** (6/8 & 2/4 feel).`;
      actions.push({ label: 'Set Chaabi Tempo (126 BPM)', setBpm: 126, applyPresetId: 'studio-clean' });
    } else if (isRai) {
      text =
        `🇲🇦 **Moroccan Rai Arrangement**:\n` +
        `• **Instruments**: Gasba / Flute + Darbuka + expressive Auto-Tune vocal\n` +
        `• **Mode**: Maqam Nahawand / Kurd at **98–104 BPM**.`;
      actions.push({ label: 'Apply Rai Vocal & 100 BPM Groove', setBpm: 100, applyPresetId: 'melodic-trap', setBeatGenre: 'R&B' });
    } else if (isAndalus) {
      text =
        `🇲🇦 **Andalusian Moroccan (الطرب الأندلسي)**:\n` +
        `• **Instruments**: Oud (العود) + Bowed Violin + Darbuka & Tar\n` +
        `• **Mode**: Authentic quarter-tone Maqam Rast / Sika at **88–94 BPM**.`;
      actions.push({ label: 'Set Andalusian Tempo (90 BPM)', setBpm: 90, applyPresetId: 'natural-vocal' });
    } else if (isAmazigh) {
      text =
        `🇲🇦 **Amazigh / Ahidous / Ahwach**:\n` +
        `• **Instruments**: Loutar + Bendir + Group Handclaps\n` +
        `• **Mode**: Maqam Bayati at **116 BPM** with traditional swing.`;
      actions.push({ label: 'Set Amazigh Tempo (116 BPM)', setBpm: 116, applyPresetId: 'natural-vocal' });
    } else {
      text =
        `🇲🇦 **Moroccan Studio Ready**: Open the **Moroccan 🇲🇦** tab to access all 16 Moroccan genres, 7 Maqamat with quarter-tone tuning, 11 traditional instruments, 8 Fusion recipes, and the Darija Lyrics Assistant.`;
      actions.push({ label: 'Load Moroccan Trap Vocal (134 BPM)', setBpm: 134, setScale: 'phrygian', applyPresetId: 'melodic-trap', setBeatGenre: 'Trap' });
    }
  } else if (q.includes('trap') || q.includes('travis') || q.includes('melodic')) {
    const preset = q.includes('travis')
      ? VOCAL_PRESETS.find((p) => p.id === 'travis-inspired')!
      : VOCAL_PRESETS.find((p) => p.id === 'melodic-trap')!;
    text =
      `For a **${preset.name}** sound, I recommend:\n` +
      `• **Auto-Tune**: Fast retune (${preset.autoTune.retuneSpeedMs}ms), 95–98% correction in **${project.key} Minor**\n` +
      `• **EQ**: High-pass at 95Hz, slight low-mid cut, +4dB air boost at 6.5kHz\n` +
      `• **Dynamics**: 5:1–6:1 compression (-20dB threshold) + subtle warm saturation\n` +
      `• **Space**: Tempo-synced stereo delay + dark hall/plate reverb\n` +
      `• **Beat**: 132–144 BPM Trap bounce.`;
    actions.push({
      label: `Apply "${preset.name}" Chain`,
      applyPresetId: preset.id,
      setScale: 'minor',
      setBeatGenre: 'Trap',
    });
  } else if (q.includes('rap') || q.includes('drill') || q.includes('hip')) {
    const isDrill = q.includes('drill');
    text =
      `For a punchy **${isDrill ? 'Drill' : 'Modern Rap'}** mix:\n` +
      `• **Auto-Tune**: 12–15ms retune speed with ~20% humanize to keep consonant bite\n` +
      `• **Dynamics**: Fast-attack compressor (3ms) + peak limiter for upfront presence\n` +
      `• **Space**: Keep reverb short (0.6–0.8s, 12% mix) so bars stay crisp.`;
    actions.push({
      label: 'Apply Modern Rap Vocal Chain',
      applyPresetId: 'modern-rap',
      setBpm: isDrill ? 142 : 128,
      setBeatGenre: isDrill ? 'Drill' : 'Rap',
    });
  } else if (q.includes('r&b') || q.includes('rnb') || q.includes('smooth')) {
    text =
      `For a silky **R&B Vocal** production:\n` +
      `• **Auto-Tune**: 35–40ms retune speed + 45% humanize so runs and vibrato breathe naturally\n` +
      `• **Width**: Subtle Vocal Doubler (18ms spread) + silky plate reverb\n` +
      `• **Tempo**: 85–98 BPM groove.`;
    actions.push({
      label: 'Apply R&B Vocal Chain',
      applyPresetId: 'rnb-vocal',
      setBpm: 92,
      setBeatGenre: 'R&B',
    });
  } else if (q.includes('clip') || q.includes('distort') || q.includes('noise') || q.includes('fix')) {
    text =
      `Based on your live studio telemetry:\n` +
      diagnostics.map((d) => `• ${d}`).join('\n') +
      `\n\nI can add a **Noise Gate + High-Pass + Limiter** safety chain to clean up background noise and prevent clipping.`;
    actions.push({
      label: 'Apply Clean & Anti-Clip Chain',
      addEffects: [
        { type: 'noiseGate', name: 'Noise Gate', enabled: true, params: { thresholdDb: -48, attackMs: 4, releaseMs: 100 } },
        { type: 'highPass', name: 'High-Pass Filter', enabled: true, params: { frequency: 90, q: 0.7 } },
        { type: 'limiter', name: 'Safety Limiter', enabled: true, params: { threshold: -2, ratio: 20 } },
      ],
    });
  } else if (q.includes('afro')) {
    text = `For **Afrobeat**, set BPM around **104–112 BPM** with 14% swing and a warm, clean vocal chain.`;
    actions.push({
      label: 'Load Afrobeat Groove (108 BPM)',
      setBpm: 108,
      setBeatGenre: 'Afrobeat',
      applyPresetId: 'studio-clean',
    });
  } else {
    text =
      `Here is my live analysis of your session (**${project.bpm} BPM**, **${project.key} ${project.scale}**):\n` +
      diagnostics.map((d) => `• ${d}`).join('\n') +
      `\n\nAsk me for a style (e.g. *"modern melodic trap vocal"*, *"R&B vocal"*, *"fix clipping & noise"*, or *"Afrobeat vibe"*) and I'll configure your Auto-Tune, EQ, Compression, and FX chain.`;
    actions.push({
      label: 'Apply Studio Clean Vocal',
      applyPresetId: 'studio-clean',
    });
  }

  return {
    id: `msg-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    role: 'assistant',
    text,
    diagnostics,
    actions,
    timestamp: Date.now(),
  };
}
