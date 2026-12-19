// Real-Time Auto-Tune AudioWorklet Processor
// Implements YIN Fundamental Frequency (F0) Detection + Scale Quantization + Dual-Window Granular Pitch Shifting

const SCALES = {
  chromatic: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11],
  major: [0, 2, 4, 5, 7, 9, 11],
  minor: [0, 2, 3, 5, 7, 8, 10],
  harmonicMinor: [0, 2, 3, 5, 7, 8, 11],
  dorian: [0, 2, 3, 5, 7, 9, 10],
  phrygian: [0, 1, 3, 5, 7, 8, 10],
  pentatonicMajor: [0, 2, 4, 7, 9],
  pentatonicMinor: [0, 3, 5, 7, 10],
  blues: [0, 3, 5, 6, 7, 10],
};

class AutoTuneProcessor extends AudioWorkletProcessor {
  static get parameterDescriptors() {
    return [
      { name: 'enabled', defaultValue: 1, minValue: 0, maxValue: 1, automationRate: 'k-rate' },
      { name: 'retuneSpeedMs', defaultValue: 15, minValue: 0, maxValue: 200, automationRate: 'k-rate' },
      { name: 'correctionStrength', defaultValue: 0.9, minValue: 0, maxValue: 1, automationRate: 'k-rate' },
      { name: 'humanize', defaultValue: 0.15, minValue: 0, maxValue: 1, automationRate: 'k-rate' },
      { name: 'formantShift', defaultValue: 0, minValue: -12, maxValue: 12, automationRate: 'k-rate' },
      { name: 'rootKey', defaultValue: 0, minValue: 0, maxValue: 11, automationRate: 'k-rate' },
    ];
  }

  constructor() {
    super();
    this.scaleName = 'minor';
    this.analysisSize = 1024;
    this.hopSize = 256;
    this.analysisBuf = new Float32Array(this.analysisSize);
    this.analysisIdx = 0;
    this.hopCounter = 0;

    // YIN scratch buffers (allocated once for zero GC in audio thread)
    this.halfSize = this.analysisSize >> 1;
    this.yinDiff = new Float32Array(this.halfSize);
    this.yinCmndf = new Float32Array(this.halfSize);

    // Dual-tap granular pitch shifter ring buffer
    this.ringSize = 8192;
    this.ringMask = this.ringSize - 1;
    this.ring = new Float32Array(this.ringSize);
    this.writePos = 0;

    // Two overlapping read heads 180 degrees out of phase
    this.grainSize = 2048;
    this.phaseA = 0;
    this.phaseB = 0.5;

    // Pitch state
    this.detectedHz = 0;
    this.targetHz = 0;
    this.confidence = 0;
    this.currentRatio = 1.0;
    this.smoothedRatio = 1.0;
    this.telemetryCounter = 0;

    this.port.onmessage = (e) => {
      if (e.data && e.data.type === 'setScale') {
        if (SCALES[e.data.scale]) {
          this.scaleName = e.data.scale;
        }
      }
    };
  }

  detectPitchYIN(buf) {
    const half = this.halfSize;
    const diff = this.yinDiff;
    const cmndf = this.yinCmndf;

    // 1. Difference function
    diff[0] = 0;
    for (let tau = 1; tau < half; tau++) {
      let sum = 0;
      for (let i = 0; i < half; i++) {
        const d = buf[i] - buf[i + tau];
        sum += d * d;
      }
      diff[tau] = sum;
    }

    // 2. Cumulative mean normalized difference function
    cmndf[0] = 1;
    let runningSum = 0;
    for (let tau = 1; tau < half; tau++) {
      runningSum += diff[tau];
      cmndf[tau] = runningSum > 0 ? (diff[tau] * tau) / runningSum : 1;
    }

    // 3. Absolute threshold (human voice range ~65Hz to ~1000Hz)
    const minTau = Math.max(2, Math.floor(sampleRate / 1000));
    const maxTau = Math.min(half - 2, Math.floor(sampleRate / 65));
    const threshold = 0.18;

    let bestTau = -1;
    for (let tau = minTau; tau < maxTau; tau++) {
      if (cmndf[tau] < threshold) {
        while (tau + 1 < maxTau && cmndf[tau + 1] < cmndf[tau]) {
          tau++;
        }
        bestTau = tau;
        break;
      }
    }

    if (bestTau === -1) {
      // Fallback: find global minimum in vocal range
      let minVal = 1.0;
      for (let tau = minTau; tau < maxTau; tau++) {
        if (cmndf[tau] < minVal) {
          minVal = cmndf[tau];
          bestTau = tau;
        }
      }
      if (minVal > 0.45 || bestTau <= 0) {
        return { hz: 0, conf: 0 };
      }
    }

    // 4. Parabolic interpolation for sub-sample accuracy
    let betterTau = bestTau;
    if (bestTau > 1 && bestTau < half - 1) {
      const s0 = cmndf[bestTau - 1];
      const s1 = cmndf[bestTau];
      const s2 = cmndf[bestTau + 1];
      const denom = 2 * (2 * s1 - s2 - s0);
      if (Math.abs(denom) > 1e-6) {
        betterTau = bestTau + (s2 - s0) / denom;
      }
    }

    const hz = sampleRate / betterTau;
    const conf = Math.max(0, Math.min(1, 1 - cmndf[bestTau]));
    return { hz, conf };
  }

  quantizeToScale(hz, rootKey, humanize) {
    if (hz <= 0) return { targetHz: 0, centsOff: 0 };
    const midiFloat = 69 + 12 * Math.log2(hz / 440);
    const scaleIntervals = SCALES[this.scaleName] || SCALES.chromatic;

    let bestMidi = Math.round(midiFloat);
    let minDistance = 999;

    const baseOctave = Math.floor(midiFloat / 12) - 1;
    for (let oct = baseOctave; oct <= baseOctave + 2; oct++) {
      for (let i = 0; i < scaleIntervals.length; i++) {
        const candidateMidi = oct * 12 + rootKey + scaleIntervals[i];
        const dist = Math.abs(midiFloat - candidateMidi);
        if (dist < minDistance) {
          minDistance = dist;
          bestMidi = candidateMidi;
        }
      }
    }

    // Humanize preserves a fraction of natural vibrato/micro-pitch deviation
    const deviation = midiFloat - bestMidi;
    const quantizedMidi = bestMidi + deviation * (humanize * 0.45);
    const targetHz = 440 * Math.pow(2, (quantizedMidi - 69) / 12);
    const centsOff = (midiFloat - bestMidi) * 100;

    return { targetHz, centsOff };
  }

  readRingLinear(pos) {
    const wrapped = ((pos % this.ringSize) + this.ringSize) % this.ringSize;
    const i0 = Math.floor(wrapped);
    const i1 = (i0 + 1) & this.ringMask;
    const frac = wrapped - i0;
    return this.ring[i0] * (1 - frac) + this.ring[i1] * frac;
  }

  process(inputs, outputs, parameters) {
    const input = inputs[0];
    const output = outputs[0];
    if (!input || input.length === 0 || !output || output.length === 0) {
      return true;
    }

    const inCh = input[0];
    const outCh0 = output[0];
    const outCh1 = output[1];
    const blockSize = inCh.length;

    const enabled = parameters.enabled[0] >= 0.5;
    const retuneSpeedMs = parameters.retuneSpeedMs[0];
    const strength = parameters.correctionStrength[0];
    const humanize = parameters.humanize[0];
    const formantShift = parameters.formantShift[0];
    const rootKey = Math.round(parameters.rootKey[0]) % 12;

    let sumSq = 0;
    let peak = 0;
    let lastCentsOff = 0;

    // Smoothing coefficient for retune speed
    const retuneSamples = Math.max(1, (retuneSpeedMs / 1000) * sampleRate);
    const alpha = Math.exp(-1 / retuneSamples);

    for (let i = 0; i < blockSize; i++) {
      const sample = inCh[i];
      const absS = Math.abs(sample);
      if (absS > peak) peak = absS;
      sumSq += sample * sample;

      // Write into analysis circular buffer & pitch-shift ring buffer
      this.analysisBuf[this.analysisIdx] = sample;
      this.analysisIdx = (this.analysisIdx + 1) % this.analysisSize;

      this.ring[this.writePos] = sample;

      // Run YIN pitch detection every hopSize samples
      this.hopCounter++;
      if (this.hopCounter >= this.hopSize) {
        this.hopCounter = 0;
        // Linearize analysis buffer into ordered array for YIN
        const ordered = new Float32Array(this.analysisSize);
        for (let k = 0; k < this.analysisSize; k++) {
          ordered[k] = this.analysisBuf[(this.analysisIdx + k) % this.analysisSize];
        }
        const rmsHop = Math.sqrt(sumSq / (i + 1));
        if (rmsHop > 0.008) {
          const { hz, conf } = this.detectPitchYIN(ordered);
          if (hz > 60 && hz < 1100 && conf > 0.55) {
            this.detectedHz = hz;
            this.confidence = conf;
            const q = this.quantizeToScale(hz, rootKey, humanize);
            this.targetHz = q.targetHz;
            lastCentsOff = q.centsOff;

            const rawRatio = this.targetHz / this.detectedHz;
            // Clamp ratio to +/- 1 octave to prevent artifacts
            const clampedRatio = Math.max(0.5, Math.min(2.0, rawRatio));
            const formantFactor = Math.pow(2, formantShift * 0.02 / 12);
            this.currentRatio = (1 - strength) * 1.0 + strength * clampedRatio * formantFactor;
          } else {
            this.confidence *= 0.85;
            this.currentRatio = 1.0;
          }
        } else {
          this.confidence *= 0.7;
          this.currentRatio = 1.0;
        }
      }

      // Smooth pitch ratio according to retuneSpeedMs
      this.smoothedRatio = alpha * this.smoothedRatio + (1 - alpha) * this.currentRatio;

      let outSample = sample;
      if (enabled && Math.abs(this.smoothedRatio - 1.0) > 0.001) {
        // Dual-tap overlapping Hann-windowed delay-line pitch shifter
        const rateDelta = (1.0 - this.smoothedRatio) / this.grainSize;
        this.phaseA = (this.phaseA + rateDelta + 1.0) % 1.0;
        this.phaseB = (this.phaseB + rateDelta + 1.0) % 1.0;

        const delayA = this.phaseA * this.grainSize;
        const delayB = this.phaseB * this.grainSize;

        const tapA = this.readRingLinear(this.writePos - delayA);
        const tapB = this.readRingLinear(this.writePos - delayB);

        const winA = 0.5 * (1 - Math.cos(2 * Math.PI * this.phaseA));
        const winB = 0.5 * (1 - Math.cos(2 * Math.PI * this.phaseB));

        outSample = tapA * winA + tapB * winB;
      }

      this.writePos = (this.writePos + 1) & this.ringMask;

      outCh0[i] = outSample;
      if (outCh1) outCh1[i] = outSample;
    }

    // Copy any extra channels
    for (let ch = 2; ch < output.length; ch++) {
      output[ch].set(outCh0);
    }

    // Post telemetry ~20 times/sec
    this.telemetryCounter += blockSize;
    if (this.telemetryCounter >= sampleRate / 22) {
      this.telemetryCounter = 0;
      const rms = Math.sqrt(sumSq / blockSize);
      this.port.postMessage({
        type: 'telemetry',
        detectedHz: this.detectedHz,
        targetHz: this.targetHz,
        confidence: this.confidence,
        centsOff: lastCentsOff,
        rms,
        peak,
      });
    }

    return true;
  }
}

registerProcessor('autotune-processor', AutoTuneProcessor);
