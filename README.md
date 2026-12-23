# JHILEL STUDIO — AI Music Production Studio

A local-first, browser-based Digital Audio Workstation (DAW) built with **React**, **TypeScript**, **Tailwind CSS**, and **Web Audio API / AudioWorklet**. Designed for real-time vocal recording, live pitch correction (Auto-Tune), Quran & vocal echo recitation, beat making, MIDI synthesis, mixing, mastering, and offline audio export.

------

## Key Features

### 1. Real-Time Auto-Tune & Vocal DSP (`public/worklets/autotune-processor.js`)
- **YIN Fundamental Frequency ($F_0$) Detection** with parabolic interpolation running in a dedicated `AudioWorklet` thread.
- **Scale Quantization** across Chromatic, Major, Natural Minor, Harmonic Minor, Dorian, Phrygian, Major/Minor Pentatonic, and Blues scales.
- **Live Controls**: Retune Speed (`0–200 ms`), Correction Strength, Humanize (vibrato retention), Formant Shift, and 6 Auto-Tune styles (*Natural*, *Modern Rap*, *Melodic Trap*, *Robotic*, *R&B*, *Aggressive*).
- **Real-Time Pitch Curve & Stability Score** visualization.

### 2. Echo Mic / Quran Recitation Booth (`src/components/QuranRecitationBooth.tsx`)
- Dedicated natural-voice microphone booth with **Auto-Tune bypass** for clean Maqam & Tajweed recitation.
- **One-click Recitation Presets**: *Masjid Hall Echo*, *Grand Haramain Echo*, *Warm Studio Recitation*, and *Pure Clear Mic (No Echo)*.
- Direct live sliders for **Echo Mix**, **Echo Delay Time**, **Echo Repeats (Feedback)**, **Echo Tone**, **Hall Reverb**, and **Background Noise Gate**.
- Instant take recording, playback, and 1-click **WAV** download.

### 3. Microphone Recording & Monitoring (`public/worklets/recorder-processor.js`)
- Audio input device enumeration and hot-plug detection.
- Live RMS/peak input metering with clipping detection, input gain, headphone live monitoring, and hardware noise/echo/AGC options.
- Record, pause, resume, and stop directly into armed multitrack lanes.

### 4. Multitrack Arrangement Timeline (`src/components/MultitrackTimeline.tsx`)
- Unlimited vocal and audio tracks with mute, solo, arm, rename, and per-track volume.
- Drag-and-drop or file import for **MP3, WAV, OGG, and FLAC** audio files.
- Move clips, trim left/right edges, split at playhead, duplicate, delete, and zoom.

### 5. Beat Maker & 808 Step Sequencer (`src/components/BeatMakerView.tsx`)
- 16/32-step synthesized drum machine (**Kick, Snare, Clap, Closed Hat, Open Hat, Percussion, 808 Bass**) with per-step 808 pitch control and swing.
- 8 genre presets: *Trap*, *Drill*, *Hip-Hop*, *Rap*, *R&B*, *Afrobeat*, *Pop*, and *Electronic*.

### 6. Virtual Instruments & MIDI Piano Roll (`src/components/InstrumentsView.tsx`)
- Polyphonic synthesizer with 5 patches (*Lead, Pad, 808 Bass, Pluck, Keys*), cutoff, attack, release, and velocity controls.
- Web MIDI API hardware keyboard support, scale-highlighted Piano Roll, and `.mid` file export.

### 7. Mixing Console, Effects Rack & Vocal Presets
- **Mixer** (`src/components/MixingConsole.tsx`): Channel strips with 3-band EQ, Aux Reverb & Delay sends, stereo pan, volume faders, peak/RMS meters, clipping LEDs, and Master Bus strip.
- **Effects Rack** (`src/components/EffectsAndPresetsView.tsx`): Add, remove, bypass, and reorder 19 real-time Web Audio DSP effects (High-Pass, Low-Pass, 3-Band EQ, Parametric EQ, Noise Gate, De-Esser, Compressor, Limiter, Reverb, Delay, Tape Echo, Chorus, Flanger, Phaser, Saturation, Distortion, Vocal Doubler, Stereo Width, Formant Character).
- **10 Built-in Vocal Presets** + custom user preset saving in IndexedDB.

### 8. AI Music Producer Assistant (`src/components/AIAssistantPanel.tsx`)
- Analyzes live session telemetry (input clipping, low mic signal, master peak, pitch stability, missing vocal HPF/compressor) and applies recommended Auto-Tune, EQ, Compression, FX, and Beat settings.

### 9. Mastering, Offline Export & Project Persistence
- **Master Bus**: Master 3-band EQ, Glue Compressor, Brickwall Limiter, and peak normalization.
- **Offline Rendering** (`src/audio/exportEngine.ts`): Export full mixes or selected stems to **WAV (16-bit / 24-bit PCM)** and **MP3 (128 / 192 / 320 kbps via `lamejs`)**, plus **MIDI (`.mid`)**.
- **IndexedDB Storage** (`src/storage/projectStorage.ts`): Auto-save, project manager (create, load, duplicate, rename, delete), custom presets, and sample library persistence.

---

## Tech Stack

- **Frontend**: React 19, TypeScript, Vite 6, Tailwind CSS v4, Lucide React
- **Audio / DSP**: Web Audio API, `AudioWorklet`, `OfflineAudioContext`, Web MIDI API, `lamejs` (MP3 encoding)
- **Storage**: Browser IndexedDB

---

## Getting Started

### Prerequisites
- **Node.js** 18+ and **npm**
- A modern desktop browser (**Chrome** or **Edge** recommended for `AudioWorklet` and microphone access on `localhost` or HTTPS)

### Installation & Running Locally

```bash
# 1. Clone the repository
git clone https://github.com/aminejhilel/music-studio.git
cd music-studio

# 2. Install dependencies
npm install

# 3. Start the development server
npm run dev
```

Open `http://localhost:5173` in your browser.

### Production Build

```bash
npm run build
npm run preview
```

---

## Project Structure

```text
├── public/worklets/
│   ├── autotune-processor.js      # YIN pitch detection + granular pitch shifter
│   ├── recorder-processor.js      # Low-latency PCM recorder + metering
│   └── noise-gate-processor.js    # Real-time envelope noise gate
├── src/
│   ├── audio/
│   │   ├── StudioAudioEngine.ts   # Main Web Audio graph & transport scheduler
│   │   ├── effectsFactory.ts      # 19 modular Web Audio DSP effect builders
│   │   ├── drumSynth.ts           # Synthesized drum kit & 808 bass
│   │   ├── polySynth.ts           # Polyphonic synthesizer patches
│   │   └── exportEngine.ts        # OfflineAudioContext renderer + WAV/MP3/MIDI encoders
│   ├── components/                # Studio UI panels (Timeline, Quran Booth, Auto-Tune, Mixer, etc.)
│   ├── storage/projectStorage.ts  # IndexedDB persistence for projects, audio buffers, presets
│   ├── types/studio.ts            # TypeScript domain models
│   └── utils/                     # Music theory scales, presets, AI Producer diagnostics
```

<img width="1917" height="763" alt="image" src="https://github.com/user-attachments/assets/bbd8ebd8-a373-469b-b26a-04e660f2f6b1" />

