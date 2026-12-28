
import type {
  CircuitDiagram,
  CircuitComponentType,
} from "./types/academicDiagram";

// ========================================
// TEST 1 - HALF-WAVE RECTIFIER
// ========================================

export const rectifierDiagram: CircuitDiagram = {
  version: 1,
  type: "circuit",
  title: "Half-Wave Rectifier",
  width: 700,
  height: 390,

  components: [
    {
      id: "V1",
      type: "ac-source",
      x: 120,
      y: 180,
      rotation: 90,
      label: "V1",
    },
    {
      id: "D1",
      type: "diode",
      x: 350,
      y: 70,
      rotation: 0,
      label: "D1",
    },
    {
      id: "RL",
      type: "resistor",
      x: 580,
      y: 180,
      rotation: 90,
      label: "RL",
      value: "1 kΩ",
    },
  ],

  wires: [
    {
      id: "w1",
      from: { componentId: "V1", pinId: "1" },
      points: [{ x: 120, y: 70 }],
      to: { componentId: "D1", pinId: "anode" },
    },
    {
      id: "w2",
      from: { componentId: "D1", pinId: "cathode" },
      points: [{ x: 580, y: 70 }],
      to: { componentId: "RL", pinId: "1" },
    },
    {
      id: "w3",
      from: { componentId: "RL", pinId: "2" },
      points: [
        { x: 580, y: 310 },
        { x: 120, y: 310 },
      ],
      to: { componentId: "V1", pinId: "2" },
    },
  ],

  junctions: [],
  terminals: [],

  annotations: [
    {
      id: "a1",
      text: "AC input",
      x: 220,
      y: 180,
    },
    {
      id: "a2",
      text: "Pulsating DC output across RL",
      x: 350,
      y: 355,
    },
  ],
};

// ========================================
// TEST 2 - RC LOW-PASS FILTER
// ========================================

export const rcFilterDiagram: CircuitDiagram = {
  version: 1,
  type: "circuit",
  title: "RC Low-Pass Filter",
  width: 700,
  height: 380,

  components: [
    {
      id: "R1",
      type: "resistor",
      x: 240,
      y: 70,
      rotation: 0,
      label: "R1",
      value: "1 kΩ",
    },
    {
      id: "C1",
      type: "capacitor",
      x: 430,
      y: 190,
      rotation: 90,
      label: "C1",
      value: "100 nF",
    },
    {
      id: "GND",
      type: "ground",
      x: 430,
      y: 320,
      rotation: 0,
    },
  ],

  wires: [
    {
      id: "w1",
      points: [{ x: 70, y: 70 }],
      to: { componentId: "R1", pinId: "1" },
    },
    {
      id: "w2",
      from: { componentId: "R1", pinId: "2" },
      points: [
        { x: 430, y: 70 },
        { x: 630, y: 70 },
      ],
    },
    {
      id: "w3",
      points: [{ x: 430, y: 70 }],
      to: { componentId: "C1", pinId: "1" },
    },
    {
      id: "w4",
      from: { componentId: "C1", pinId: "2" },
      points: [],
      to: { componentId: "GND", pinId: "ground" },
    },
  ],

  junctions: [
    { id: "j1", x: 430, y: 70 },
  ],

  terminals: [
    {
      id: "vin",
      label: "Vin",
      x: 70,
      y: 70,
      type: "input",
    },
    {
      id: "vout",
      label: "Vout",
      x: 630,
      y: 70,
      type: "output",
    },
  ],

  annotations: [
    {
      id: "a1",
      text: "Cutoff frequency = 1 / (2πRC)",
      x: 190,
      y: 310,
    },
  ],
};

// ========================================
// TEST 3 - VOLTAGE DIVIDER
// ========================================

export const voltageDividerDiagram: CircuitDiagram = {
  version: 1,
  type: "circuit",
  title: "Resistive Voltage Divider",
  width: 700,
  height: 540,

  components: [
    {
      id: "R1",
      type: "resistor",
      x: 300,
      y: 130,
      rotation: 90,
      label: "R1",
      value: "10 kΩ",
    },
    {
      id: "R2",
      type: "resistor",
      x: 300,
      y: 340,
      rotation: 90,
      label: "R2",
      value: "10 kΩ",
    },
    {
      id: "GND",
      type: "ground",
      x: 300,
      y: 490,
      rotation: 0,
    },
  ],

  wires: [
    {
      id: "w1",
      points: [{ x: 300, y: 40 }],
      to: { componentId: "R1", pinId: "1" },
    },
    {
      id: "w2",
      from: { componentId: "R1", pinId: "2" },
      points: [{ x: 300, y: 260 }],
      to: { componentId: "R2", pinId: "1" },
    },
    {
      id: "w3",
      points: [
        { x: 300, y: 260 },
        { x: 600, y: 260 },
      ],
    },
    {
      id: "w4",
      from: { componentId: "R2", pinId: "2" },
      points: [],
      to: { componentId: "GND", pinId: "ground" },
    },
  ],

  junctions: [
    { id: "j1", x: 300, y: 260 },
  ],

  terminals: [
    {
      id: "vin",
      label: "Vin = 10 V",
      x: 300,
      y: 40,
      type: "power",
    },
    {
      id: "vout",
      label: "Vout = 5 V",
      x: 600,
      y: 260,
      type: "output",
    },
  ],

  annotations: [
    {
      id: "a1",
      text: "Vout = Vin × R2 / (R1 + R2)",
      x: 490,
      y: 460,
    },
  ],
};

// ========================================
// TEST 4 - INVERTING OPERATIONAL AMPLIFIER
// ========================================

export const opAmpDiagram: CircuitDiagram = {
  version: 1,
  type: "circuit",
  title: "Inverting Operational Amplifier",
  width: 900,
  height: 560,

  components: [
    {
      id: "RIN",
      type: "resistor",
      x: 200,
      y: 260,
      rotation: 0,
      label: "Rin",
      value: "10 kΩ",
    },
    {
      id: "RF",
      type: "resistor",
      x: 480,
      y: 70,
      rotation: 0,
      label: "Rf",
      value: "100 kΩ",
    },
    {
      id: "U1",
      type: "op-amp",
      x: 550,
      y: 280,
      rotation: 0,
      label: "U1",
    },
    {
      id: "GND",
      type: "ground",
      x: 400,
      y: 420,
      rotation: 0,
    },
  ],

  wires: [
    {
      id: "w1",
      points: [{ x: 60, y: 260 }],
      to: { componentId: "RIN", pinId: "1" },
    },
    {
      id: "w2",
      from: { componentId: "RIN", pinId: "2" },
      points: [{ x: 350, y: 260 }],
      to: { componentId: "U1", pinId: "inverting" },
    },
    {
      id: "w3",
      points: [
        { x: 350, y: 260 },
        { x: 350, y: 70 },
      ],
      to: { componentId: "RF", pinId: "1" },
    },
    {
      id: "w4",
      from: { componentId: "RF", pinId: "2" },
      points: [
        { x: 730, y: 70 },
        { x: 730, y: 280 },
      ],
    },
    {
      id: "w5",
      from: { componentId: "U1", pinId: "output" },
      points: [
        { x: 730, y: 280 },
        { x: 830, y: 280 },
      ],
    },
    {
      id: "w6",
      from: {
        componentId: "U1",
        pinId: "non-inverting",
      },
      points: [{ x: 400, y: 300 }],
      to: { componentId: "GND", pinId: "ground" },
    },
    {
      id: "w7",
      points: [{ x: 550, y: 170 }],
      to: {
        componentId: "U1",
        pinId: "positive-supply",
      },
    },
    {
      id: "w8",
      from: {
        componentId: "U1",
        pinId: "negative-supply",
      },
      points: [{ x: 550, y: 410 }],
    },
  ],

  junctions: [
    { id: "j1", x: 350, y: 260 },
    { id: "j2", x: 730, y: 280 },
  ],

  terminals: [
    {
      id: "vin",
      label: "Vin",
      x: 60,
      y: 260,
      type: "input",
    },
    {
      id: "vout",
      label: "Vout",
      x: 830,
      y: 280,
      type: "output",
    },
    {
      id: "vcc",
      label: "+15 V",
      x: 550,
      y: 170,
      type: "power",
    },
    {
      id: "vee",
      label: "-15 V",
      x: 550,
      y: 410,
      type: "power",
    },
  ],

  annotations: [
    {
      id: "a1",
      text: "Voltage gain = -Rf / Rin = -10",
      x: 450,
      y: 510,
    },
  ],
};

// ========================================
// TEST 5 - ALL ELECTRONIC SYMBOLS
// ========================================

const componentTypes: CircuitComponentType[] = [
  "resistor",
  "capacitor",
  "polarized-capacitor",
  "inductor",
  "diode",
  "led",
  "zener-diode",
  "dc-source",
  "ac-source",
  "current-source",
  "npn-transistor",
  "pnp-transistor",
  "switch-open",
  "switch-closed",
  "fuse",
  "ground",
  "op-amp",
  "transformer",
];

export const allCircuitSymbolsDiagram: CircuitDiagram = {
  version: 1,
  type: "circuit",
  title: "Standard Electronic Component Symbols",
  width: 900,
  height: 1200,

  components: componentTypes.map((type, index) => ({
    id: `component-${index}`,
    type,
    x: 150 + (index % 3) * 300,
    y: 100 + Math.floor(index / 3) * 195,
    rotation: 0,
    label: type
      .split("-")
      .map(
        (word) =>
          word.charAt(0).toUpperCase() +
          word.slice(1)
      )
      .join(" "),
  })),

  wires: [],
  junctions: [],
  terminals: [],
  annotations: [],
};
