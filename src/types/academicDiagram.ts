
export type AcademicDiagramType =
  | "architecture"
  | "timing"
  | "logic"
  | "circuit"
   | "data-structure"
   | "waveform"
   | "mathematical-graph";

export type DiagramColor =
  | "neutral"
  | "blue"
  | "green"
  | "yellow"
  | "purple"
  | "orange"
  | "red";

// ========================================
// ARCHITECTURE DIAGRAM
// ========================================

export interface DiagramPoint {
  x: number;
  y: number;
}

export interface DiagramGroup {
  id: string;
  label: string;
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface DiagramBlock {
  id: string;
  label: string;
  x: number;
  y: number;
  width: number;
  height: number;

  shape:
    | "rectangle"
    | "rounded"
    | "alu"
    | "adder";

  color?: DiagramColor;
}

// ========================================
// REGISTER BANKS AND QUEUES
// ========================================

export interface DiagramRegisterCell {
  label: string;
  color?: DiagramColor;
}

export interface DiagramRegisterRow {
  cells: DiagramRegisterCell[];
  label?: string;
}

export interface DiagramRegisterBank {
  id: string;
  label: string;
  x: number;
  y: number;
  width: number;
  rowHeight: number;
  rows: DiagramRegisterRow[];
}

// ========================================
// CONNECTIONS AND BUSES
// ========================================

export interface DiagramConnection {
  id: string;

  points: DiagramPoint[];

  label?: string;

  direction:
    | "none"
    | "forward"
    | "backward"
    | "both";

  style:
    | "solid"
    | "dashed"
    | "bus";
}

// ========================================
// DIAGRAM ANNOTATIONS
// ========================================

export interface DiagramAnnotation {
  id: string;
  text: string;
  x: number;
  y: number;

  align?:
    | "start"
    | "middle"
    | "end";
}

// ========================================
// COMPLETE ARCHITECTURE DIAGRAM
// ========================================

export interface ArchitectureDiagram {
  version: 1;
  type: "architecture";

  title: string;

  width: number;
  height: number;

  groups: DiagramGroup[];

  blocks: DiagramBlock[];

  registerBanks: DiagramRegisterBank[];

  connections: DiagramConnection[];

  annotations: DiagramAnnotation[];
}

// ========================================
// TIMING DIAGRAM
// ========================================

export interface TimingStage {
  label: string;

  startCycle: number;

  duration: number;

  color?: DiagramColor;
}

export interface TimingRow {
  label: string;

  stages: TimingStage[];
}

export interface TimingSection {
  title: string;

  rows: TimingRow[];
}

export interface TimingDiagram {
  version: 1;
  type: "timing";

  title: string;

  totalCycles: number;

  axisLabel: string;

  sections: TimingSection[];
}

// ========================================
// DIGITAL LOGIC DIAGRAM
// ========================================

export type LogicGateType =
  | "AND"
  | "OR"
  | "NOT"
  | "NAND"
  | "NOR"
  | "XOR"
  | "XNOR"
  | "BUFFER";

// ========================================
// LOGIC GATES
// ========================================

export interface LogicGate {
  id: string;

  type: LogicGateType;

  x: number;
  y: number;

  width: number;
  height: number;

  label?: string;

  inputCount: number;
}

// ========================================
// INPUT AND OUTPUT TERMINALS
// ========================================

export interface LogicTerminal {
  id: string;

  label: string;

  x: number;
  y: number;

  type: "input" | "output";
}

// ========================================
// CIRCUIT WIRES
// ========================================

export interface LogicWire {
  id: string;

  points: DiagramPoint[];

  label?: string;
}

// ========================================
// ELECTRICAL JUNCTIONS
// ========================================

export interface LogicJunction {
  id: string;

  x: number;
  y: number;
}

// ========================================
// COMPLETE DIGITAL LOGIC DIAGRAM
// ========================================

export interface LogicDiagram {
  version: 1;

  type: "logic";

  title: string;

  width: number;
  height: number;

  gates: LogicGate[];

  terminals: LogicTerminal[];

  wires: LogicWire[];

  junctions: LogicJunction[];

  annotations: DiagramAnnotation[];
}

// ========================================
// ELECTRONIC CIRCUIT DIAGRAM
// ========================================

export type CircuitComponentType =
  | "resistor"
  | "capacitor"
  | "polarized-capacitor"
  | "inductor"
  | "diode"
  | "led"
  | "zener-diode"
  | "npn-transistor"
  | "pnp-transistor"
  | "dc-source"
  | "ac-source"
  | "current-source"
  | "ground"
  | "switch-open"
  | "switch-closed"
  | "op-amp"
  | "transformer"
  | "fuse";

// ========================================
// COMPONENT ROTATION
// ========================================

export type CircuitRotation =
  | 0
  | 90
  | 180
  | 270;

// ========================================
// ELECTRONIC COMPONENT
// ========================================

export interface CircuitComponent {
  id: string;

  type: CircuitComponentType;

  x: number;
  y: number;

  rotation: CircuitRotation;

  label?: string;
  value?: string;

  scale?: number;
}

// ========================================
// COMPONENT PIN REFERENCE
// ========================================

export interface CircuitPinReference {
  componentId: string;

  pinId: string;
}

// ========================================
// CIRCUIT WIRE
// ========================================

export interface CircuitWire {
  id: string;

  points: DiagramPoint[];

  from?: CircuitPinReference;

  to?: CircuitPinReference;

  label?: string;
}

// ========================================
// ELECTRICAL JUNCTION
// ========================================

export interface CircuitJunction {
  id: string;

  x: number;
  y: number;
}

// ========================================
// EXTERNAL CIRCUIT TERMINAL
// ========================================

export interface CircuitTerminal {
  id: string;

  label: string;

  x: number;
  y: number;

  type:
    | "input"
    | "output"
    | "power"
    | "test-point";
}

// ========================================
// COMPLETE ELECTRONIC CIRCUIT
// ========================================

export interface CircuitDiagram {
  version: 1;

  type: "circuit";

  title: string;

  width: number;
  height: number;

  components: CircuitComponent[];

  wires: CircuitWire[];

  junctions: CircuitJunction[];

  terminals: CircuitTerminal[];

  annotations: DiagramAnnotation[];
}


// ========================================
// DATA STRUCTURE DIAGRAM
// ========================================

export type DataStructureKind =
  | "array"
  | "matrix"
  | "singly-linked-list"
  | "doubly-linked-list"
  | "circular-linked-list"
  | "stack"
  | "queue"
  | "circular-queue"
  | "deque"
  | "priority-queue"
  | "binary-tree"
  | "binary-search-tree"
  | "avl-tree"
  | "b-tree"
  | "b-plus-tree"
  | "min-heap"
  | "max-heap"
  | "graph"
  | "hash-table"
  | "memory-layout"
  | "custom";

// ========================================
// DATA STRUCTURE CELL
// ========================================

export interface DataStructureCell {
  id: string;

  value: string;

  label?: string;

  index?: string;

  address?: string;

  color?: DiagramColor;

  role?:
    | "value"
    | "pointer"
    | "key"
    | "index"
    | "empty"
    | "null";
}

// ========================================
// DATA STRUCTURE NODE
// ========================================

export interface DataStructureNode {
  id: string;

  x: number;
  y: number;

  width: number;
  height: number;

  shape:
    | "rectangle"
    | "rounded"
    | "circle"
    | "record";

  cells: DataStructureCell[];

  label?: string;

  color?: DiagramColor;

  highlighted?: boolean;
}

// ========================================
// DATA STRUCTURE PORT
// ========================================

export interface DataStructurePort {
  nodeId: string;

  cellId?: string;

  side:
    | "top"
    | "bottom"
    | "left"
    | "right"
    | "center";
}

// ========================================
// DATA STRUCTURE EDGE
// ========================================

export interface DataStructureEdge {
  id: string;

  from: DataStructurePort;

  to: DataStructurePort;

  points?: DiagramPoint[];

  label?: string;

  weight?: string;

  direction:
    | "none"
    | "forward"
    | "backward"
    | "both";

  style?:
    | "solid"
    | "dashed"
    | "curved";

  color?: DiagramColor;
}

// ========================================
// DATA STRUCTURE POINTER
// ========================================

export interface DataStructurePointer {
  id: string;

  label: string;

  x: number;
  y: number;

  target: DataStructurePort;

  points?: DiagramPoint[];

  color?: DiagramColor;
}

// ========================================
// DATA STRUCTURE GROUP
// ========================================

export interface DataStructureGroup {
  id: string;

  label: string;

  x: number;
  y: number;

  width: number;
  height: number;

  color?: DiagramColor;
}

// ========================================
// DATA STRUCTURE LEGEND
// ========================================

export interface DataStructureLegendItem {
  label: string;

  color: DiagramColor;
}

// ========================================
// COMPLETE DATA STRUCTURE DIAGRAM
// ========================================

export interface DataStructureDiagram {
  version: 1;

  type: "data-structure";

  kind: DataStructureKind;

  title: string;

  width: number;
  height: number;

  nodes: DataStructureNode[];

  edges: DataStructureEdge[];

  pointers: DataStructurePointer[];

  groups: DataStructureGroup[];

  annotations: DiagramAnnotation[];

  legend?: DataStructureLegendItem[];
}

// ========================================
// UNIVERSAL SIGNAL AND WAVEFORM DIAGRAM
// ========================================

export type WaveformKind =
  | "digital-timing"
  | "clock"
  | "flip-flop"
  | "analog-signal"
  | "rectifier"
  | "modulation"
  | "communication"
  | "transient-response"
  | "sampling"
  | "custom";

// ========================================
// DIGITAL SIGNAL LEVELS
// ========================================

export type DigitalSignalLevel =
  | "0"
  | "1"
  | "X"
  | "Z";

// ========================================
// DIGITAL SIGNAL SEGMENT
// ========================================

export interface DigitalSignalSegment {
  startTime: number;

  endTime: number;

  level: DigitalSignalLevel;

  label?: string;
}

// ========================================
// DIGITAL SIGNAL TRACE
// ========================================

export interface DigitalSignalTrace {
  id: string;

  type: "digital";

  label: string;

  color?: DiagramColor;

  segments: DigitalSignalSegment[];
}

// ========================================
// ANALOG SIGNAL SAMPLE
// ========================================

export interface AnalogSignalSample {
  time: number;

  value: number;
}

// ========================================
// ANALOG SIGNAL TRACE
// ========================================

export interface AnalogSignalTrace {
  id: string;

  type: "analog";

  label: string;

  unit?: string;

  color?: DiagramColor;

  minimumValue: number;

  maximumValue: number;

  samples: AnalogSignalSample[];

  interpolation?:
    | "linear"
    | "step";

  showSamplePoints?: boolean;
}

// ========================================
// DATA BUS SEGMENT
// ========================================

export interface WaveformBusSegment {
  startTime: number;

  endTime: number;

  value: string;

  state?:
    | "valid"
    | "unknown"
    | "high-impedance";
}

// ========================================
// DATA BUS TRACE
// ========================================

export interface WaveformBusTrace {
  id: string;

  type: "bus";

  label: string;

  color?: DiagramColor;

  segments: WaveformBusSegment[];
}

// ========================================
// UNIFIED SIGNAL TRACE
// ========================================

export type WaveformTrace =
  | DigitalSignalTrace
  | AnalogSignalTrace
  | WaveformBusTrace;

// ========================================
// TIMING REFERENCE MARKER
// ========================================

export interface WaveformMarker {
  id: string;

  time: number;

  label?: string;

  color?: DiagramColor;

  style?:
    | "solid"
    | "dashed";
}

// ========================================
// TIME INTERVAL HIGHLIGHT
// ========================================

export interface WaveformRegion {
  id: string;

  startTime: number;

  endTime: number;

  label?: string;

  color?: DiagramColor;
}

// ========================================
// TIMING MEASUREMENT
// ========================================

export interface WaveformMeasurement {
  id: string;

  startTime: number;

  endTime: number;

  label: string;

  traceId?: string;

  color?: DiagramColor;
}

// ========================================
// WAVEFORM ANNOTATION
// ========================================

export interface WaveformAnnotation {
  id: string;

  text: string;

  time: number;

  traceId?: string;

  position?:
    | "above"
    | "below";
}

// ========================================
// COMPLETE WAVEFORM DIAGRAM
// ========================================

export interface WaveformDiagram {
  version: 1;

  type: "waveform";

  kind: WaveformKind;

  title: string;

  width: number;

  startTime: number;

  endTime: number;

  timeUnit: string;

  tickInterval: number;

  traces: WaveformTrace[];

  markers: WaveformMarker[];

  regions: WaveformRegion[];

  measurements: WaveformMeasurement[];

  annotations: WaveformAnnotation[];

  showGrid?: boolean;

  showTimeAxis?: boolean;
}

// ========================================
// UNIVERSAL MATHEMATICAL GRAPH
// ========================================

export type MathematicalGraphKind =
  | "cartesian"
  | "polynomial"
  | "trigonometric"
  | "exponential"
  | "logarithmic"
  | "rational"
  | "parametric"
  | "coordinate-geometry"
  | "probability"
  | "statistics"
  | "histogram"
  | "scatter"
  | "regression"
  | "calculus"
  | "algorithm-complexity"
  | "scientific"
  | "frequency-response"
  | "custom";

// ========================================
// AXIS SCALE
// ========================================

export type GraphAxisScale =
  | "linear"
  | "logarithmic";

// ========================================
// GRAPH AXIS
// ========================================

export interface GraphAxis {
  label: string;

  unit?: string;

  minimum: number;

  maximum: number;

  scale?: GraphAxisScale;

  tickInterval?: number;

  showGrid?: boolean;

  showLabels?: boolean;

  showArrow?: boolean;

  tickFormat?:
    | "decimal"
    | "scientific"
    | "pi";
}

// ========================================
// MATHEMATICAL COORDINATE
// ========================================

export interface GraphCoordinate {
  x: number;

  y: number;
}

// ========================================
// LINE STYLE
// ========================================

export type GraphLineStyle =
  | "solid"
  | "dashed"
  | "dotted";

// ========================================
// FUNCTION CURVE
// ========================================

export interface GraphFunctionSeries {
  id: string;

  type: "function";

  label: string;

  expression: string;

  domainMinimum: number;

  domainMaximum: number;

  sampleCount?: number;

  color?: DiagramColor;

  lineStyle?: GraphLineStyle;

  strokeWidth?: number;

  discontinuities?: number[];
}

// ========================================
// NUMERICAL DATA CURVE
// ========================================

export interface GraphDataSeries {
  id: string;

  type: "data";

  label: string;

  points: Array<GraphCoordinate | null>;

  color?: DiagramColor;

  lineStyle?: GraphLineStyle;

  strokeWidth?: number;

  interpolation?:
    | "linear"
    | "step";

  showPoints?: boolean;
}

// ========================================
// PARAMETRIC CURVE
// ========================================

export interface GraphParametricSeries {
  id: string;

  type: "parametric";

  label: string;

  xExpression: string;

  yExpression: string;

  parameterMinimum: number;

  parameterMaximum: number;

  sampleCount?: number;

  color?: DiagramColor;

  lineStyle?: GraphLineStyle;

  strokeWidth?: number;
}

// ========================================
// SCATTER POINT
// ========================================

export interface GraphScatterPoint {
  x: number;

  y: number;

  label?: string;

  color?: DiagramColor;

  size?: number;
}

// ========================================
// SCATTER SERIES
// ========================================

export interface GraphScatterSeries {
  id: string;

  type: "scatter";

  label: string;

  points: GraphScatterPoint[];

  color?: DiagramColor;

  pointSize?: number;

  pointShape?:
    | "circle"
    | "square"
    | "diamond"
    | "cross";
}

// ========================================
// BAR AND HISTOGRAM DATA
// ========================================

export interface GraphBar {
  id: string;

  xStart: number;

  xEnd: number;

  value: number;

  baseline?: number;

  label?: string;

  color?: DiagramColor;
}

export interface GraphBarSeries {
  id: string;

  type: "bar";

  label: string;

  bars: GraphBar[];

  color?: DiagramColor;
}

// ========================================
// UNIFIED GRAPH SERIES
// ========================================

export type MathematicalGraphSeries =
  | GraphFunctionSeries
  | GraphDataSeries
  | GraphParametricSeries
  | GraphScatterSeries
  | GraphBarSeries;

// ========================================
// IMPORTANT MATHEMATICAL POINT
// ========================================

export interface GraphMarkedPoint {
  id: string;

  x: number;

  y: number;

  label?: string;

  color?: DiagramColor;

  size?: number;

  showCoordinates?: boolean;

  marker?:
    | "filled"
    | "open"
    | "cross";

  labelPosition?:
    | "above"
    | "below"
    | "left"
    | "right";
}

// ========================================
// REFERENCE LINE
// ========================================

export interface GraphReferenceLine {
  id: string;

  orientation:
    | "horizontal"
    | "vertical";

  value: number;

  label?: string;

  color?: DiagramColor;

  lineStyle?: GraphLineStyle;
}

// ========================================
// SHADED AREA BETWEEN CURVES
// ========================================

export interface GraphShadedRegion {
  id: string;

  type: "between-curves";

  upperSeriesId: string;

  lowerSeriesId?: string;

  baseline?: number;

  xMinimum: number;

  xMaximum: number;

  label?: string;

  color?: DiagramColor;

  opacity?: number;
}

// ========================================
// POLYGON REGION
// ========================================

export interface GraphPolygonRegion {
  id: string;

  type: "polygon";

  points: GraphCoordinate[];

  label?: string;

  color?: DiagramColor;

  opacity?: number;
}

export type MathematicalGraphRegion =
  | GraphShadedRegion
  | GraphPolygonRegion;

// ========================================
// MATHEMATICAL ANNOTATION
// ========================================

export interface GraphAnnotation {
  id: string;

  text: string;

  x: number;

  y: number;

  color?: DiagramColor;

  align?:
    | "start"
    | "middle"
    | "end";

  target?: GraphCoordinate;
}

// ========================================
// VECTOR REPRESENTATION
// ========================================

export interface GraphVector {
  id: string;

  start: GraphCoordinate;

  end: GraphCoordinate;

  label?: string;

  color?: DiagramColor;

  lineStyle?: GraphLineStyle;
}

// ========================================
// COMPLETE MATHEMATICAL GRAPH
// ========================================

export interface MathematicalGraphDiagram {
  version: 1;

  type: "mathematical-graph";

  kind: MathematicalGraphKind;

  title: string;

  width: number;

  height: number;

  xAxis: GraphAxis;

  yAxis: GraphAxis;

  series: MathematicalGraphSeries[];

  markedPoints: GraphMarkedPoint[];

  referenceLines: GraphReferenceLine[];

  regions: MathematicalGraphRegion[];

  annotations: GraphAnnotation[];

  vectors: GraphVector[];

  showLegend?: boolean;

  showOrigin?: boolean;

  equalAspectRatio?: boolean;
}


// ========================================
// UNIFIED DIAGRAM TYPE
// ========================================

export type AcademicDiagram =
  | ArchitectureDiagram
  | TimingDiagram
   | LogicDiagram
   | CircuitDiagram
   | DataStructureDiagram
   | WaveformDiagram
   | MathematicalGraphDiagram;
