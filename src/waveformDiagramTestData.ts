
import type {
  WaveformDiagram,
  DigitalSignalSegment,
} from "./types/academicDiagram";

import {
  generateSineWaveSamples,
  generateRectifiedSamples,
  sampleAnalogSignal,
} from "./services/waveformGeometryService";

// ========================================
// COMMON CLOCK GENERATOR
// ========================================

function createClock(
  cycles: number,
  period: number
): DigitalSignalSegment[] {
  return Array.from(
    { length: cycles * 2 },
    (_, index) => ({
      startTime: index * period / 2,
      endTime: (index + 1) * period / 2,
      level: index % 2 === 0 ? "0" : "1",
    })
  );
}

// ========================================
// TEST 24 - DIGITAL CLOCK
// ========================================

export const clockDiagram: WaveformDiagram = {
  version: 1,
  type: "waveform",
  kind: "clock",
  title: "Digital Clock Pulse and Duty Cycle",
  width: 900,
  startTime: 0,
  endTime: 40,
  timeUnit: "ns",
  tickInterval: 5,

  traces: [
    {
      id: "clk",
      type: "digital",
      label: "CLK",
      color: "blue",
      segments: createClock(4, 10),
    },
  ],

  markers: [
    {
      id: "m1",
      time: 5,
      label: "Rising edge",
      color: "green",
    },
    {
      id: "m2",
      time: 10,
      label: "Falling edge",
      color: "red",
    },
  ],

  regions: [],

  measurements: [
    {
      id: "period",
      startTime: 5,
      endTime: 15,
      label: "Clock period",
      traceId: "clk",
    },
    {
      id: "pulse",
      startTime: 5,
      endTime: 10,
      label: "HIGH duration",
      traceId: "clk",
      color: "green",
    },
  ],

  annotations: [],
};

// ========================================
// TEST 25 - D FLIP-FLOP
// ========================================

export const flipFlopDiagram: WaveformDiagram = {
  version: 1,
  type: "waveform",
  kind: "flip-flop",
  title: "Positive Edge Triggered D Flip-Flop",
  width: 1000,
  startTime: 0,
  endTime: 40,
  timeUnit: "ns",
  tickInterval: 5,

  traces: [
    {
      id: "clk",
      type: "digital",
      label: "CLK",
      color: "blue",
      segments: createClock(4, 10),
    },
    {
      id: "d",
      type: "digital",
      label: "D",
      color: "green",
      segments: [
        { startTime: 0, endTime: 2, level: "0" },
        { startTime: 2, endTime: 12, level: "1" },
        { startTime: 12, endTime: 22, level: "0" },
        { startTime: 22, endTime: 32, level: "1" },
        { startTime: 32, endTime: 40, level: "0" },
      ],
    },
    {
      id: "q",
      type: "digital",
      label: "Q",
      color: "purple",
      segments: [
        { startTime: 0, endTime: 5, level: "0" },
        { startTime: 5, endTime: 15, level: "1" },
        { startTime: 15, endTime: 25, level: "0" },
        { startTime: 25, endTime: 35, level: "1" },
        { startTime: 35, endTime: 40, level: "0" },
      ],
    },
  ],

  markers: [5, 15, 25, 35].map(
    (time, index) => ({
      id: `edge-${index}`,
      time,
      label: "Sample",
      color: "red",
      style: "dashed",
    })
  ),

  regions: [],
  measurements: [],
  annotations: [
    {
      id: "a1",
      text: "Q captures D at each rising edge",
      time: 20,
      traceId: "q",
      position: "below",
    },
  ],
};

// ========================================
// TEST 26 - MEMORY READ
// ========================================

export const memoryReadDiagram: WaveformDiagram = {
  version: 1,
  type: "waveform",
  kind: "digital-timing",
  title: "Simplified Memory Read Bus Cycle",
  width: 1000,
  startTime: 0,
  endTime: 4,
  timeUnit: "cycles",
  tickInterval: 1,

  traces: [
    {
      id: "clk",
      type: "digital",
      label: "CLK",
      segments: createClock(4, 1),
    },
    {
      id: "address",
      type: "bus",
      label: "Address",
      color: "blue",
      segments: [
        {
          startTime: 0,
          endTime: 4,
          value: "2000H",
        },
      ],
    },
    {
      id: "read",
      type: "digital",
      label: "RD (active low)",
      color: "green",
      segments: [
        { startTime: 0, endTime: 1, level: "1" },
        { startTime: 1, endTime: 3, level: "0" },
        { startTime: 3, endTime: 4, level: "1" },
      ],
    },
    {
      id: "data",
      type: "bus",
      label: "Data",
      color: "purple",
      segments: [
        {
          startTime: 0,
          endTime: 1.5,
          value: "Z",
          state: "high-impedance",
        },
        {
          startTime: 1.5,
          endTime: 2,
          value: "X",
          state: "unknown",
        },
        {
          startTime: 2,
          endTime: 3,
          value: "3AH",
          state: "valid",
        },
        {
          startTime: 3,
          endTime: 4,
          value: "Z",
          state: "high-impedance",
        },
      ],
    },
  ],

  regions: Array.from(
    { length: 4 },
    (_, index) => ({
      id: `cycle-${index}`,
      startTime: index,
      endTime: index + 1,
      label: `T${index + 1}`,
      color: index % 2 === 0
        ? "blue"
        : "neutral",
    })
  ),

  markers: [
    {
      id: "sample",
      time: 2.5,
      label: "Sample data",
      color: "red",
    },
  ],

  measurements: [
    {
      id: "valid",
      startTime: 2,
      endTime: 3,
      label: "Data valid interval",
      traceId: "data",
    },
  ],

  annotations: [],
};

// ========================================
// TEST 27 - RECTIFIER WAVEFORMS
// ========================================

const acSamples = generateSineWaveSamples(
  0, 40, 401, 5, 0.05
);

export const rectifierWaveform: WaveformDiagram = {
  version: 1,
  type: "waveform",
  kind: "rectifier",
  title: "Ideal Half-Wave and Full-Wave Rectification",
  width: 1000,
  startTime: 0,
  endTime: 40,
  timeUnit: "ms",
  tickInterval: 5,

  traces: [
    {
      id: "input",
      type: "analog",
      label: "AC input (V)",
      unit: "V",
      color: "blue",
      minimumValue: -5,
      maximumValue: 5,
      samples: acSamples,
    },
    {
      id: "half",
      type: "analog",
      label: "Half-wave (V)",
      unit: "V",
      color: "green",
      minimumValue: -5,
      maximumValue: 5,
      samples: generateRectifiedSamples(
        acSamples,
        "half-wave"
      ),
    },
    {
      id: "full",
      type: "analog",
      label: "Full-wave (V)",
      unit: "V",
      color: "purple",
      minimumValue: -5,
      maximumValue: 5,
      samples: generateRectifiedSamples(
        acSamples,
        "full-wave"
      ),
    },
  ],

  markers: [],
  regions: [],
  measurements: [],
  annotations: [],
};

// ========================================
// TEST 28 - RC TRANSIENT RESPONSE
// ========================================

export const rcWaveform: WaveformDiagram = {
  version: 1,
  type: "waveform",
  kind: "transient-response",
  title: "RC Charging and Discharging",
  width: 900,
  startTime: 0,
  endTime: 5,
  timeUnit: "s",
  tickInterval: 1,

  traces: [
    {
      id: "charging",
      type: "analog",
      label: "Charging (V)",
      color: "blue",
      minimumValue: 0,
      maximumValue: 10,
      samples: sampleAnalogSignal(
        0, 5, 301,
        (t) => 10 * (1 - Math.exp(-t))
      ),
    },
    {
      id: "discharging",
      type: "analog",
      label: "Discharge (V)",
      color: "green",
      minimumValue: 0,
      maximumValue: 10,
      samples: sampleAnalogSignal(
        0, 5, 301,
        (t) => 10 * Math.exp(-t)
      ),
    },
  ],

  markers: [
    {
      id: "tau",
      time: 1,
      label: "Time constant",
      color: "red",
    },
  ],

  regions: [],

  measurements: [
    {
      id: "m1",
      startTime: 0,
      endTime: 1,
      label: "RC time constant",
    },
  ],

  annotations: [
    {
      id: "a1",
      text: "63.2% of final voltage at t = RC",
      time: 1,
      traceId: "charging",
      position: "below",
    },
    {
      id: "a2",
      text: "36.8% of initial voltage at t = RC",
      time: 1,
      traceId: "discharging",
      position: "below",
    },
  ],
};

// ========================================
// TEST 29 - AMPLITUDE MODULATION
// ========================================

export const amWaveform: WaveformDiagram = {
  version: 1,
  type: "waveform",
  kind: "modulation",
  title: "Amplitude Modulation (AM)",
  width: 1100,
  startTime: 0,
  endTime: 2,
  timeUnit: "ms",
  tickInterval: 0.25,

  traces: [
    {
      id: "message",
      type: "analog",
      label: "Message (V)",
      color: "green",
      minimumValue: -1,
      maximumValue: 1,
      samples: generateSineWaveSamples(
        0, 2, 401, 1, 1
      ),
    },
    {
      id: "carrier",
      type: "analog",
      label: "Carrier (V)",
      color: "blue",
      minimumValue: -2,
      maximumValue: 2,
      samples: generateSineWaveSamples(
        0, 2, 1001, 2, 12
      ),
    },
    {
      id: "modulated",
      type: "analog",
      label: "AM signal (V)",
      color: "purple",
      minimumValue: -4,
      maximumValue: 4,
      samples: sampleAnalogSignal(
        0, 2, 1001,
        (t) =>
          2 *
          (1 + 0.7 * Math.sin(2 * Math.PI * t)) *
          Math.sin(2 * Math.PI * 12 * t)
      ),
    },
  ],

  markers: [],
  regions: [],
  measurements: [],
  annotations: [],
};

// ========================================
// TEST 30 - FREQUENCY MODULATION
// ========================================

export const fmWaveform: WaveformDiagram = {
  version: 1,
  type: "waveform",
  kind: "modulation",
  title: "Frequency Modulation (FM)",
  width: 1100,
  startTime: 0,
  endTime: 2,
  timeUnit: "ms",
  tickInterval: 0.25,

  traces: [
    {
      id: "message",
      type: "analog",
      label: "Message (V)",
      color: "green",
      minimumValue: -1,
      maximumValue: 1,
      samples: generateSineWaveSamples(
        0, 2, 401, 1, 1
      ),
    },
    {
      id: "fm",
      type: "analog",
      label: "FM signal (V)",
      color: "blue",
      minimumValue: -2,
      maximumValue: 2,
      samples: sampleAnalogSignal(
        0, 2, 1201,
        (t) =>
          2 * Math.sin(
            2 * Math.PI * 12 * t -
            5 * Math.cos(2 * Math.PI * t)
          )
      ),
    },
  ],

  markers: [],
  regions: [],
  measurements: [],
  annotations: [],
};

// ========================================
// TEST 31 - ANALOG COMPARATOR
// ========================================

export const comparatorWaveform: WaveformDiagram = {
  version: 1,
  type: "waveform",
  kind: "custom",
  title: "Ideal Zero-Crossing Comparator",
  width: 900,
  startTime: 0,
  endTime: 4,
  timeUnit: "ms",
  tickInterval: 0.5,

  traces: [
    {
      id: "input",
      type: "analog",
      label: "Input (V)",
      color: "blue",
      minimumValue: -5,
      maximumValue: 5,
      samples: generateSineWaveSamples(
        0, 4, 401, 5, 0.5
      ),
    },
    {
      id: "output",
      type: "digital",
      label: "Output",
      color: "green",
      segments: [
        { startTime: 0, endTime: 1, level: "1" },
        { startTime: 1, endTime: 2, level: "0" },
        { startTime: 2, endTime: 3, level: "1" },
        { startTime: 3, endTime: 4, level: "0" },
      ],
    },
  ],

  markers: [1, 2, 3].map(
    (time, index) => ({
      id: `crossing-${index}`,
      time,
      label: "Zero crossing",
      color: "red",
    })
  ),

  regions: [],
  measurements: [],
  annotations: [],
};

// ========================================
// TEST 32 - SAMPLED SIGNAL
// ========================================

export const sampledWaveform: WaveformDiagram = {
  version: 1,
  type: "waveform",
  kind: "sampling",
  title: "Signal Sampling and Zero-Order Hold",
  width: 1000,
  startTime: 0,
  endTime: 4,
  timeUnit: "ms",
  tickInterval: 0.25,

  traces: [
    {
      id: "original",
      type: "analog",
      label: "Original (V)",
      color: "blue",
      minimumValue: -5,
      maximumValue: 5,
      samples: generateSineWaveSamples(
        0, 4, 401, 5, 0.5
      ),
    },
    {
      id: "sampled",
      type: "analog",
      label: "Sampled (V)",
      color: "green",
      minimumValue: -5,
      maximumValue: 5,
      samples: generateSineWaveSamples(
        0, 4, 17, 5, 0.5
      ),
      interpolation: "step",
      showSamplePoints: true,
    },
  ],

  markers: [],
  regions: [],

  measurements: [
    {
      id: "sampling-period",
      startTime: 0,
      endTime: 0.25,
      label: "Sampling period",
    },
  ],

  annotations: [],
};

// ========================================
// TEST 33 - DIGITAL AND BUS STATES
// ========================================

export const signalStatesDiagram: WaveformDiagram = {
  version: 1,
  type: "waveform",
  kind: "digital-timing",
  title: "Digital Logic and Data Bus States",
  width: 1000,
  startTime: 0,
  endTime: 8,
  timeUnit: "ns",
  tickInterval: 1,

  traces: [
    {
      id: "logic",
      type: "digital",
      label: "Logic signal",
      segments: [
        { startTime: 0, endTime: 2, level: "0" },
        { startTime: 2, endTime: 4, level: "1" },
        { startTime: 4, endTime: 6, level: "X" },
        { startTime: 6, endTime: 8, level: "Z" },
      ],
    },
    {
      id: "bus",
      type: "bus",
      label: "Data bus",
      segments: [
        {
          startTime: 0,
          endTime: 2,
          value: "1010",
        },
        {
          startTime: 2,
          endTime: 4,
          value: "0xFF",
        },
        {
          startTime: 4,
          endTime: 6,
          value: "X",
          state: "unknown",
        },
        {
          startTime: 6,
          endTime: 8,
          value: "Z",
          state: "high-impedance",
        },
      ],
    },
  ],

  markers: [],
  regions: [],
  measurements: [],
  annotations: [],
};

// ========================================
// EXPORT ALL WAVEFORM TEST DIAGRAMS
// ========================================

export const waveformTestDiagrams: WaveformDiagram[] = [
  clockDiagram,
  flipFlopDiagram,
  memoryReadDiagram,
  rectifierWaveform,
  rcWaveform,
  amWaveform,
  fmWaveform,
  comparatorWaveform,
  sampledWaveform,
  signalStatesDiagram,
];
