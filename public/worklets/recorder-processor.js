// Low-Latency PCM Recorder AudioWorklet Processor
class RecorderProcessor extends AudioWorkletProcessor {
  constructor() {
    super();
    this.recording = false;
    this.paused = false;
    this.meterCounter = 0;

    this.port.onmessage = (e) => {
      const { type } = e.data || {};
      if (type === 'start') {
        this.recording = true;
        this.paused = false;
      } else if (type === 'pause') {
        this.paused = true;
      } else if (type === 'resume') {
        this.paused = false;
      } else if (type === 'stop') {
        this.recording = false;
        this.paused = false;
      }
    };
  }

  process(inputs, outputs) {
    const input = inputs[0];
    const output = outputs[0];
    if (!input || input.length === 0) return true;

    const ch0 = input[0];
    const ch1 = input[1] || ch0;

    // Pass through to output for monitoring if connected
    if (output && output[0]) {
      output[0].set(ch0);
      if (output[1]) output[1].set(ch1);
    }

    let sumSq = 0;
    let peak = 0;
    for (let i = 0; i < ch0.length; i++) {
      const v = Math.abs(ch0[i]);
      if (v > peak) peak = v;
      sumSq += ch0[i] * ch0[i];
    }

    if (this.recording && !this.paused) {
      // Copy Float32 chunks to transfer to main thread
      const left = new Float32Array(ch0);
      const right = new Float32Array(ch1);
      this.port.postMessage({ type: 'chunk', left, right }, [left.buffer, right.buffer]);
    }

    this.meterCounter += ch0.length;
    if (this.meterCounter >= 1024) {
      this.meterCounter = 0;
      this.port.postMessage({
        type: 'meter',
        rms: Math.sqrt(sumSq / ch0.length),
        peak,
      });
    }

    return true;
  }
}

registerProcessor('recorder-processor', RecorderProcessor);
