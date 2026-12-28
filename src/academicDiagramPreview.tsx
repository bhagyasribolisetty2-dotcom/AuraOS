
import { createRoot } from "react-dom/client";

import ArchitectureDiagramRenderer
  from "./components/questionPapers/ArchitectureDiagramRenderer";

import type {
  ArchitectureDiagram,
} from "./types/academicDiagram";
import TimingDiagramRenderer
  from "./components/questionPapers/TimingDiagramRenderer";

import type {
  TimingDiagram,
} from "./types/academicDiagram";
import LogicDiagramRenderer
  from "./components/questionPapers/LogicDiagramRenderer";

import type {
  LogicDiagram,
  LogicGateType,
} from "./types/academicDiagram";
import CircuitDiagramRenderer
  from "./components/questionPapers/CircuitDiagramRenderer";

import {
  rectifierDiagram,
  rcFilterDiagram,
  voltageDividerDiagram,
  opAmpDiagram,
  allCircuitSymbolsDiagram,
} from "./circuitDiagramTestData";
import DataStructureDiagramRenderer
  from "./components/questionPapers/DataStructureDiagramRenderer";

import {
  dataStructureTestDiagrams,
} from "./dataStructureDiagramTestData";
import WaveformDiagramRenderer from "./components/questionPapers/WaveformDiagramRenderer";

import {
  waveformTestDiagrams,
} from "./waveformDiagramTestData";
import MathematicalGraphDiagramRenderer from "./components/questionPapers/MathematicalGraphDiagramRenderer";

import {
  mathematicalGraphTestDiagrams,
} from "./mathematicalGraphTestData";

import AcademicDiagramValidationTestPanel
  from "./components/questionPapers/AcademicDiagramValidationTestPanel";
const diagram: ArchitectureDiagram = {
  version: 1,
  type: "architecture",

  title: "Architecture of 8086 Microprocessor",

  width: 800,
  height: 720,

  groups: [
    {
      id: "biu",
      label: "Bus Interface Unit (BIU)",
      x: 25,
      y: 90,
      width: 750,
      height: 280,
    },
    {
      id: "eu",
      label: "Execution Unit (EU)",
      x: 25,
      y: 390,
      width: 750,
      height: 300,
    },
  ],

  blocks: [
    {
      id: "memory",
      label: "Memory and Input / Output",
      x: 80,
      y: 15,
      width: 270,
      height: 50,
      shape: "rectangle",
      color: "blue",
    },
    {
      id: "adder",
      label: "Σ",
      x: 110,
      y: 135,
      width: 210,
      height: 65,
      shape: "adder",
      color: "yellow",
    },
    {
      id: "control",
      label: "Control Unit",
      x: 480,
      y: 430,
      width: 210,
      height: 50,
      shape: "rectangle",
      color: "blue",
    },
    {
      id: "alu",
      label: "ALU",
      x: 480,
      y: 525,
      width: 210,
      height: 75,
      shape: "alu",
      color: "blue",
    },
    {
      id: "flags",
      label: "FLAGS",
      x: 500,
      y: 630,
      width: 170,
      height: 35,
      shape: "rectangle",
      color: "purple",
    },
  ],

  registerBanks: [
    {
      id: "segments",
      label: "Segment Registers and IP",
      x: 110,
      y: 230,
      width: 210,
      rowHeight: 24,
      rows: [
        { cells: [{ label: "CS", color: "green" }] },
        { cells: [{ label: "SS", color: "green" }] },
        { cells: [{ label: "DS", color: "green" }] },
        { cells: [{ label: "ES", color: "green" }] },
        { cells: [{ label: "IP", color: "green" }] },
      ],
    },
    {
      id: "queue",
      label: "6-Byte Instruction Queue",
      x: 525,
      y: 150,
      width: 120,
      rowHeight: 30,
      rows: [
        { cells: [{ label: "6" }] },
        { cells: [{ label: "5" }] },
        { cells: [{ label: "4" }] },
        { cells: [{ label: "3" }] },
        { cells: [{ label: "2" }] },
        { cells: [{ label: "1" }] },
      ],
    },
    {
      id: "general-registers",
      label: "General Purpose Registers",
      x: 75,
      y: 450,
      width: 210,
      rowHeight: 25,
      rows: [
        {
          label: "AX",
          cells: [
            { label: "AH", color: "yellow" },
            { label: "AL", color: "yellow" },
          ],
        },
        {
          label: "BX",
          cells: [
            { label: "BH", color: "green" },
            { label: "BL", color: "green" },
          ],
        },
        {
          label: "CX",
          cells: [
            { label: "CH", color: "blue" },
            { label: "CL", color: "blue" },
          ],
        },
        {
          label: "DX",
          cells: [
            { label: "DH", color: "red" },
            { label: "DL", color: "red" },
          ],
        },
      ],
    },
    {
      id: "pointer-index",
      label: "Pointer and Index Registers",
      x: 75,
      y: 580,
      width: 210,
      rowHeight: 24,
      rows: [
        { cells: [{ label: "SP", color: "green" }] },
        { cells: [{ label: "BP", color: "green" }] },
        { cells: [{ label: "SI", color: "green" }] },
        { cells: [{ label: "DI", color: "green" }] },
      ],
    },
  ],

  connections: [
    {
      id: "address-output",
      points: [
        { x: 215, y: 135 },
        { x: 215, y: 65 },
      ],
      direction: "forward",
      style: "solid",
    },
    {
      id: "instruction-fetch",
      points: [
        { x: 350, y: 40 },
        { x: 680, y: 40 },
        { x: 680, y: 165 },
        { x: 645, y: 165 },
      ],
      direction: "forward",
      style: "solid",
    },
    {
      id: "segment-address",
      points: [
        { x: 140, y: 230 },
        { x: 140, y: 200 },
      ],
      direction: "forward",
      style: "solid",
    },
    {
      id: "queue-control",
      points: [
        { x: 585, y: 330 },
        { x: 585, y: 430 },
      ],
      direction: "forward",
      style: "solid",
    },
    {
      id: "control-alu",
      points: [
        { x: 585, y: 480 },
        { x: 585, y: 500 },
        { x: 515, y: 500 },
        { x: 515, y: 525 },
      ],
      direction: "forward",
      style: "solid",
    },
    {
      id: "register-alu",
      points: [
        { x: 285, y: 550 },
        { x: 380, y: 550 },
        { x: 380, y: 510 },
        { x: 655, y: 510 },
        { x: 655, y: 525 },
      ],
      direction: "both",
      style: "solid",
    },
    {
      id: "alu-flags",
      points: [
        { x: 585, y: 600 },
        { x: 585, y: 630 },
      ],
      direction: "forward",
      style: "solid",
    },
    {
      id: "internal-bus",
      points: [
        { x: 320, y: 290 },
        { x: 360, y: 290 },
        { x: 360, y: 490 },
        { x: 285, y: 490 },
      ],
      direction: "both",
      style: "bus",
    },
  ],

  annotations: [
    {
      id: "address-formula",
      text: "PA = Segment × 16 + Offset",
      x: 215,
      y: 120,
      align: "middle",
    },
    {
      id: "bus-label",
      text: "Internal bus",
      x: 375,
      y: 380,
      align: "start",
    },
  ],
};

const pipelineDiagram: TimingDiagram = {
  version: 1,
  type: "timing",
  title: "Pipelined vs Non-Pipelined Execution",
  totalCycles: 9,
  axisLabel: "Clock Cycles",

  sections: [
    {
      title: "Non-Pipelined Execution",
      rows: Array.from(
        { length: 3 },
        (_, index) => ({
          label: `Instruction ${index + 1}`,
          stages: [
            {
              label: "A",
              startCycle: index * 3 + 1,
              duration: 1,
              color: "blue",
            },
            {
              label: "B",
              startCycle: index * 3 + 2,
              duration: 1,
              color: "yellow",
            },
            {
              label: "C",
              startCycle: index * 3 + 3,
              duration: 1,
              color: "green",
            },
          ],
        })
      ),
    },
    {
      title: "Pipelined Execution",
      rows: Array.from(
        { length: 3 },
        (_, index) => ({
          label: `Instruction ${index + 1}`,
          stages: [
            {
              label: "A",
              startCycle: index + 1,
              duration: 1,
              color: "blue",
            },
            {
              label: "B",
              startCycle: index + 2,
              duration: 1,
              color: "yellow",
            },
            {
              label: "C",
              startCycle: index + 3,
              duration: 1,
              color: "green",
            },
          ],
        })
      ),
    },
  ],
};

const schedulingDiagram: TimingDiagram = {
  version: 1,
  type: "timing",
  title: "Round Robin CPU Scheduling",
  totalCycles: 10,
  axisLabel: "Execution Time Slots",

  sections: [
    {
      title: "Time Quantum = 2",
      rows: [
        {
          label: "CPU Execution",
          stages: [
            {
              label: "P1",
              startCycle: 1,
              duration: 2,
              color: "blue",
            },
            {
              label: "P2",
              startCycle: 3,
              duration: 2,
              color: "green",
            },
            {
              label: "P3",
              startCycle: 5,
              duration: 2,
              color: "yellow",
            },
            {
              label: "P1",
              startCycle: 7,
              duration: 2,
              color: "blue",
            },
            {
              label: "P2",
              startCycle: 9,
              duration: 1,
              color: "green",
            },
            {
              label: "P3",
              startCycle: 10,
              duration: 1,
              color: "yellow",
            },
          ],
        },
      ],
    },
  ],
};

const memoryDiagram: TimingDiagram = {
  version: 1,
  type: "timing",
  title: "Illustrative Memory Read Operation",
  totalCycles: 6,
  axisLabel: "Clock Cycles",

  sections: [
    {
      title: "Memory Read Sequence",
      rows: [
        {
          label: "Address Bus",
          stages: [
            {
              label: "Valid Address",
              startCycle: 1,
              duration: 4,
              color: "blue",
            },
          ],
        },
        {
          label: "Read Control",
          stages: [
            {
              label: "Read Active",
              startCycle: 2,
              duration: 3,
              color: "yellow",
            },
          ],
        },
        {
          label: "Data Bus",
          stages: [
            {
              label: "Valid Data",
              startCycle: 3,
              duration: 2,
              color: "green",
            },
          ],
        },
        {
          label: "CPU",
          stages: [
            {
              label: "Sample",
              startCycle: 4,
              duration: 1,
              color: "purple",
            },
          ],
        },
      ],
    },
  ],
};

const halfAdderDiagram: LogicDiagram = {
  version: 1,
  type: "logic",
  title: "Half Adder Logic Circuit",
  width: 640,
  height: 330,

  gates: [
    {
      id: "xor1",
      type: "XOR",
      x: 300,
      y: 40,
      width: 100,
      height: 60,
      inputCount: 2,
    },
    {
      id: "and1",
      type: "AND",
      x: 300,
      y: 190,
      width: 100,
      height: 60,
      inputCount: 2,
    },
  ],

  terminals: [
    { id: "a", label: "A", x: 60, y: 50, type: "input" },
    { id: "b", label: "B", x: 60, y: 90, type: "input" },
    { id: "sum", label: "Sum", x: 550, y: 70, type: "output" },
    { id: "carry", label: "Carry", x: 550, y: 220, type: "output" },
  ],

  wires: [
    {
      id: "w1",
      points: [
        { x: 60, y: 50 },
        { x: 300, y: 50 },
      ],
    },
    {
      id: "w2",
      points: [
        { x: 60, y: 90 },
        { x: 300, y: 90 },
      ],
    },
    {
      id: "w3",
      points: [
        { x: 140, y: 50 },
        { x: 140, y: 200 },
        { x: 300, y: 200 },
      ],
    },
    {
      id: "w4",
      points: [
        { x: 210, y: 90 },
        { x: 210, y: 240 },
        { x: 300, y: 240 },
      ],
    },
    {
      id: "w5",
      points: [
        { x: 400, y: 70 },
        { x: 550, y: 70 },
      ],
    },
    {
      id: "w6",
      points: [
        { x: 400, y: 220 },
        { x: 550, y: 220 },
      ],
    },
  ],

  junctions: [
    { id: "j1", x: 140, y: 50 },
    { id: "j2", x: 210, y: 90 },
  ],

  annotations: [
    {
      id: "note1",
      text: "Sum = A ⊕ B",
      x: 320,
      y: 295,
    },
    {
      id: "note2",
      text: "Carry = A · B",
      x: 320,
      y: 315,
    },
  ],
};

// ========================================
// BOOLEAN EXPRESSION TEST
// ========================================

const booleanDiagram: LogicDiagram = {
  version: 1,
  type: "logic",
  title: "Boolean Expression: Y = A'B + C",
  width: 800,
  height: 300,

  gates: [
    {
      id: "not1",
      type: "NOT",
      x: 140,
      y: 30,
      width: 100,
      height: 60,
      inputCount: 1,
    },
    {
      id: "and1",
      type: "AND",
      x: 330,
      y: 50,
      width: 100,
      height: 60,
      inputCount: 2,
    },
    {
      id: "or1",
      type: "OR",
      x: 530,
      y: 110,
      width: 100,
      height: 60,
      inputCount: 2,
    },
  ],

  terminals: [
    { id: "a", label: "A", x: 60, y: 60, type: "input" },
    { id: "b", label: "B", x: 60, y: 100, type: "input" },
    { id: "c", label: "C", x: 60, y: 210, type: "input" },
    { id: "y", label: "Y", x: 740, y: 140, type: "output" },
  ],

  wires: [
    {
      id: "w1",
      points: [
        { x: 60, y: 60 },
        { x: 140, y: 60 },
      ],
    },
    {
      id: "w2",
      points: [
        { x: 240, y: 60 },
        { x: 330, y: 60 },
      ],
    },
    {
      id: "w3",
      points: [
        { x: 60, y: 100 },
        { x: 280, y: 100 },
        { x: 280, y: 100 },
        { x: 330, y: 100 },
      ],
    },
    {
      id: "w4",
      points: [
        { x: 430, y: 80 },
        { x: 480, y: 80 },
        { x: 480, y: 120 },
        { x: 530, y: 120 },
      ],
    },
    {
      id: "w5",
      points: [
        { x: 60, y: 210 },
        { x: 480, y: 210 },
        { x: 480, y: 160 },
        { x: 530, y: 160 },
      ],
    },
    {
      id: "w6",
      points: [
        { x: 630, y: 140 },
        { x: 740, y: 140 },
      ],
    },
  ],

  junctions: [],

  annotations: [
    {
      id: "note1",
      text: "Y = A'B + C",
      x: 400,
      y: 270,
    },
  ],
};

// ========================================
// ALL SUPPORTED LOGIC GATE SYMBOLS
// ========================================

const gateTypes: LogicGateType[] = [
  "AND",
  "OR",
  "NOT",
  "NAND",
  "NOR",
  "XOR",
  "XNOR",
  "BUFFER",
];

const allGatesDiagram: LogicDiagram = {
  version: 1,
  type: "logic",
  title: "Standard Digital Logic Gate Symbols",
  width: 720,
  height: 540,

  gates: gateTypes.map((type, index) => ({
    id: `gate-${index}`,
    type,
    x: 100 + (index % 2) * 340,
    y: 30 + Math.floor(index / 2) * 130,
    width: 120,
    height: 72,
    inputCount:
      type === "NOT" || type === "BUFFER"
        ? 1
        : 2,
  })),

  terminals: [],
  wires: [],
  junctions: [],
  annotations: [],
};


function Preview() {
  return (
    <main
      style={{
        maxWidth: 1100,
        margin: "30px auto",
        padding: 20,
        fontFamily: "Arial, sans-serif",
        color: "#172033",
      }}
    >
      <h1>AuraOS Academic Diagram Test</h1>

      <p>
        Controlled architecture renderer preview
      </p>
      {/* UNIVERSAL ACADEMIC DIAGRAM VALIDATION TESTS */}

<AcademicDiagramValidationTestPanel
  fixtures={{
    architecture: diagram,

    pipeline: pipelineDiagram,

    scheduling: schedulingDiagram,

    memory: memoryDiagram,

    halfAdder: halfAdderDiagram,

    booleanExpression: booleanDiagram,

    allLogicGates: allGatesDiagram,
  }}
/>

<h2>Test 1 - Microprocessor Architecture</h2>

      <ArchitectureDiagramRenderer
        diagram={diagram}
      />
      <h2>Test 2 - Instruction Pipelining</h2>

<TimingDiagramRenderer
  diagram={pipelineDiagram}
/>

<h2>Test 3 - CPU Scheduling</h2>

<TimingDiagramRenderer
  diagram={schedulingDiagram}
/>

<h2>Test 4 - Memory Read Operation</h2>

<TimingDiagramRenderer
  diagram={memoryDiagram}
/>
<h2>Test 5 - Half Adder Circuit</h2>

<LogicDiagramRenderer
  diagram={halfAdderDiagram}
/>

<h2>Test 6 - Boolean Expression Circuit</h2>

<LogicDiagramRenderer
  diagram={booleanDiagram}
/>

<h2>Test 7 - Standard Logic Gate Symbols</h2>

<LogicDiagramRenderer
  diagram={allGatesDiagram}
/>

<h2>Test 8 - Half-Wave Rectifier</h2>

<CircuitDiagramRenderer
  diagram={rectifierDiagram}
/>

<h2>Test 9 - RC Low-Pass Filter</h2>

<CircuitDiagramRenderer
  diagram={rcFilterDiagram}
/>

<h2>Test 10 - Voltage Divider</h2>

<CircuitDiagramRenderer
  diagram={voltageDividerDiagram}
/>

<h2>Test 11 - Inverting Operational Amplifier</h2>

<CircuitDiagramRenderer
  diagram={opAmpDiagram}
/>

<h2>Test 12 - Electronic Component Symbols</h2>

<CircuitDiagramRenderer
  diagram={allCircuitSymbolsDiagram}
  showPins={true}
/>
{dataStructureTestDiagrams.map(
  (testDiagram, index) => (
    <section key={testDiagram.title}>
      <h2>
        Test {13 + index} - {testDiagram.title}
      </h2>

      <DataStructureDiagramRenderer
        diagram={testDiagram}
      />
    </section>
  )
)}
{waveformTestDiagrams.map(
  (testDiagram, index) => (
    <section key={testDiagram.title}>
      <h2>
        Test {24 + index} - {testDiagram.title}
      </h2>

      <WaveformDiagramRenderer
        diagram={testDiagram}
      />
    </section>
  )
)}
{/* MATHEMATICAL GRAPH ENGINE TESTS */}

{mathematicalGraphTestDiagrams.map(
  (testDiagram, index) => (
    <section key={testDiagram.title}>
      <h2>
        Test {34 + index} - {testDiagram.title}
      </h2>

      <MathematicalGraphDiagramRenderer
        diagram={testDiagram}
      />
    </section>
  )
)}

    </main>
  );
}

const root = document.getElementById("root");

if (!root) {
  throw new Error("Preview root was not found.");
}

createRoot(root).render(<Preview />);

