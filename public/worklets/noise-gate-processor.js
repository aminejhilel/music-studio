// Real-Time Noise Gate AudioWorklet Processor
class NoiseGateProcessor extends AudioWorkletProcessor {
  static get parameterDescriptors() {
    return [
      { name: 'thresholdDb', defaultValue: -45, minValue: -80, maxValue: 0, automationRate: 'k-rate' },
      { name: 'attackMs', defaultValue: 5, minValue: 0.5, maxValue: 50, automationRate: 'k-rate' },
      { name: 'releaseMs', defaultValue: 80, minValue: 10, maxValue: 500, automationRate: 'k-rate' },
      { name: 'enabled', defaultValue: 1, minValue: 0, maxValue: 1, automationRate: 'k-rate' },
    ];
  }

  constructor() {
    super();
    this.env = 0;
    this.gateGain = 1;
  }

  process(inputs, outputs, parameters) {
    const input = inputs[0];
    const output = outputs[0];
    if (!input || input.length === 0 || !output || output.length === 0) return true;

    const enabled = parameters.enabled[0] >= 0.5;
    const thresholdLin = Math.pow(10, parameters.thresholdDb[0] / 20);
    const attackCoeff = Math.exp(-1 / Math.max(1, (parameters.attackMs[0] / 1000) * sampleRate));
    const releaseCoeff = Math.exp(-1 / Math.max(1, (parameters.releaseMs[0] / 1000) * sampleRate));

    const in0 = input[0];
    const in1 = input[1] || in0;
    const out0 = output[0];
    const out1 = output[1];

    if (!enabled) {
      out0.set(in0);
      if (out1) out1.set(in1);
      return true;
    }

    for (let i = 0; i < in0.length; i++) {
      const level = Math.max(Math.abs(in0[i]), Math.abs(in1[i]));
      if (level > this.env) {
        this.env = 0.9 * this.env + 0.1 * level;
      } else {
        this.env = 0.999 * this.env + 0.001 * level;
      }

      const targetGate = this.env >= thresholdLin ? 1.0 : 0.0;
      const coeff = targetGate > this.gateGain ? attackCoeff : releaseCoeff;
      this.gateGain = coeff * this.gateGain + (1 - coeff) * targetGate;

      out0[i] = in0[i] * this.gateGain;
      if (out1) out1[i] = in1[i] * this.gateGain;
    }
    return true;
  }
}

registerProcessor('noise-gate-processor', NoiseGateProcessor);
