
import type {
  WaveformDiagram,
  WaveformTrace,
  DigitalSignalTrace,
  DigitalSignalLevel,
  AnalogSignalTrace,
  AnalogSignalSample,
  WaveformBusTrace,
  DiagramPoint,
} from "../types/academicDiagram";

// ========================================
// WAVEFORM LAYOUT CONFIGURATION
// ========================================

export const WAVEFORM_LAYOUT = {
  leftPadding: 160,
  rightPadding: 40,
  topPadding: 70,
  bottomPadding: 85,

  digitalHeight: 90,
  analogHeight: 150,
  busHeight: 90,

  traceGap: 25,

  minimumWidth: 480,
  maximumWidth: 5000,

  maximumTraces: 24,
  maximumTicks: 200,
  maximumSamples: 5000,
  maximumSegments: 1000,
} as const;

// ========================================
// GEOMETRY INTERFACES
// ========================================

export interface WaveformTraceLayout {
  traceId: string;

  x: number;
  y: number;

  width: number;
  height: number;

  top: number;
  bottom: number;
  center: number;
}

export interface WaveformLayout {
  width: number;
  height: number;

  plotLeft: number;
  plotRight: number;
  plotWidth: number;

  plotTop: number;
  plotBottom: number;

  traceLayouts: WaveformTraceLayout[];
}

export interface WaveformTick {
  time: number;
  x: number;
  label: string;
}

export interface DigitalWaveformPart {
  level: DigitalSignalLevel;

  startX: number;
  endX: number;

  y: number;

  label?: string;
}

export interface BusWaveformPart {
  startX: number;
  endX: number;

  top: number;
  bottom: number;
  center: number;

  value: string;

  state:
    | "valid"
    | "unknown"
    | "high-impedance";
}

// ========================================
// NUMERICAL VALIDATION
// ========================================

function requireFinite(
  value: number,
  name: string
): void {
  if (!Number.isFinite(value)) {
    throw new Error(
      `Invalid numerical value: ${name}`
    );
  }
}

function validateTimeRange(
  startTime: number,
  endTime: number
): void {
  requireFinite(startTime, "startTime");
  requireFinite(endTime, "endTime");

  if (
    endTime <= startTime ||
    !Number.isFinite(endTime - startTime)
  ) {
    throw new Error(
      "Waveform end time must be greater than start time."
    );
  }
}

// ========================================
// TRACE HEIGHT
// ========================================

export function getWaveformTraceHeight(
  trace: WaveformTrace
): number {
  switch (trace.type) {
    case "digital":
      return WAVEFORM_LAYOUT.digitalHeight;

    case "analog":
      return WAVEFORM_LAYOUT.analogHeight;

    case "bus":
      return WAVEFORM_LAYOUT.busHeight;

    default:
      throw new Error(
        "Unsupported waveform trace type."
      );
  }
}

// ========================================
// CREATE COMPLETE WAVEFORM LAYOUT
// ========================================

export function createWaveformLayout(
  diagram: WaveformDiagram
): WaveformLayout {
  validateTimeRange(
    diagram.startTime,
    diagram.endTime
  );

  requireFinite(diagram.width, "width");

  if (
    diagram.width <
      WAVEFORM_LAYOUT.minimumWidth ||
    diagram.width >
      WAVEFORM_LAYOUT.maximumWidth
  ) {
    throw new Error(
      "Waveform width is outside supported limits."
    );
  }

  if (
    diagram.traces.length === 0 ||
    diagram.traces.length >
      WAVEFORM_LAYOUT.maximumTraces
  ) {
    throw new Error(
      "Invalid number of waveform traces."
    );
  }

  const plotLeft =
    WAVEFORM_LAYOUT.leftPadding;

  const plotRight =
    diagram.width -
    WAVEFORM_LAYOUT.rightPadding;

  const plotWidth =
    plotRight - plotLeft;

  let currentY =
    WAVEFORM_LAYOUT.topPadding;

  const traceIds = new Set<string>();

  const traceLayouts =
    diagram.traces.map((trace) => {
      if (
        !trace.id ||
        traceIds.has(trace.id)
      ) {
        throw new Error(
          `Invalid or duplicate trace ID: ${trace.id}`
        );
      }

      traceIds.add(trace.id);

      const height =
        getWaveformTraceHeight(trace);

      const layout: WaveformTraceLayout = {
        traceId: trace.id,

        x: plotLeft,
        y: currentY,

        width: plotWidth,
        height,

        top: currentY,
        bottom: currentY + height,
        center: currentY + height / 2,
      };

      currentY +=
        height + WAVEFORM_LAYOUT.traceGap;

      return layout;
    });

  const plotBottom =
    currentY - WAVEFORM_LAYOUT.traceGap;

  return {
    width: diagram.width,

    height:
      plotBottom +
      WAVEFORM_LAYOUT.bottomPadding,

    plotLeft,
    plotRight,
    plotWidth,

    plotTop:
      WAVEFORM_LAYOUT.topPadding,

    plotBottom,

    traceLayouts,
  };
}

// ========================================
// CONVERT TIME TO SVG X COORDINATE
// ========================================

export function waveformTimeToX(
  time: number,
  diagram: WaveformDiagram,
  layout: WaveformLayout
): number {
  requireFinite(time, "time");

  validateTimeRange(
    diagram.startTime,
    diagram.endTime
  );

  if (
    time < diagram.startTime ||
    time > diagram.endTime
  ) {
    throw new Error(
      `Time ${time} is outside the waveform range.`
    );
  }

  const ratio =
    (time - diagram.startTime) /
    (diagram.endTime - diagram.startTime);

  return (
    layout.plotLeft +
    ratio * layout.plotWidth
  );
}

// ========================================
// GET INDIVIDUAL TRACE LAYOUT
// ========================================

export function getWaveformTraceLayout(
  layout: WaveformLayout,
  traceId: string
): WaveformTraceLayout {
  const traceLayout =
    layout.traceLayouts.find(
      (trace) => trace.traceId === traceId
    );

  if (!traceLayout) {
    throw new Error(
      `Waveform trace not found: ${traceId}`
    );
  }

  return traceLayout;
}

// ========================================
// TIME AXIS TICKS
// ========================================

export function createWaveformTicks(
  diagram: WaveformDiagram,
  layout: WaveformLayout
): WaveformTick[] {
  const interval = diagram.tickInterval;

  requireFinite(interval, "tickInterval");

  if (interval <= 0) {
    throw new Error(
      "Tick interval must be positive."
    );
  }

  const duration =
    diagram.endTime - diagram.startTime;

  const count =
    Math.floor(duration / interval + 1e-10);

  if (
    !Number.isFinite(count) ||
    count + 1 >
      WAVEFORM_LAYOUT.maximumTicks
  ) {
    throw new Error(
      "Waveform contains too many time ticks."
    );
  }

  const ticks: WaveformTick[] = [];

  for (
    let index = 0;
    index <= count;
    index++
  ) {
    const time = Math.min(
      diagram.endTime,
      diagram.startTime + index * interval
    );

    ticks.push({
      time,

      x: waveformTimeToX(
        time,
        diagram,
        layout
      ),

      label: String(
        Number(time.toPrecision(10))
      ),
    });
  }

  return ticks;
}

// ========================================
// VALIDATE DIGITAL OR BUS SEGMENTS
// ========================================

function validateSegments(
  segments: {
    startTime: number;
    endTime: number;
  }[],
  diagram: WaveformDiagram
): void {
  if (
    segments.length >
      WAVEFORM_LAYOUT.maximumSegments
  ) {
    throw new Error(
      "Signal contains too many segments."
    );
  }

  let previousEnd = diagram.startTime;

  for (const segment of segments) {
    validateTimeRange(
      segment.startTime,
      segment.endTime
    );

    if (
      segment.startTime <
        diagram.startTime ||
      segment.endTime >
        diagram.endTime
    ) {
      throw new Error(
        "Signal segment is outside the time range."
      );
    }

    if (
      segment.startTime < previousEnd
    ) {
      throw new Error(
        "Signal segments overlap or are not ordered."
      );
    }

    previousEnd = segment.endTime;
  }
}

// ========================================
// DIGITAL SIGNAL LEVEL GEOMETRY
// ========================================

export function getDigitalLevelY(
  level: DigitalSignalLevel,
  layout: WaveformTraceLayout
): number {
  switch (level) {
    case "1":
      return layout.top + 20;

    case "0":
      return layout.bottom - 20;

    case "X":
    case "Z":
      return layout.center;

    default:
      throw new Error(
        `Unsupported digital level: ${level}`
      );
  }
}

// ========================================
// DIGITAL SIGNAL SEGMENTS
// ========================================

export function createDigitalWaveformParts(
  trace: DigitalSignalTrace,
  diagram: WaveformDiagram,
  layout: WaveformLayout
): DigitalWaveformPart[] {
  validateSegments(
    trace.segments,
    diagram
  );

  const traceLayout =
    getWaveformTraceLayout(
      layout,
      trace.id
    );

  return trace.segments.map(
    (segment) => ({
      level: segment.level,

      startX: waveformTimeToX(
        segment.startTime,
        diagram,
        layout
      ),

      endX: waveformTimeToX(
        segment.endTime,
        diagram,
        layout
      ),

      y: getDigitalLevelY(
        segment.level,
        traceLayout
      ),

      label: segment.label,
    })
  );
}

// ========================================
// DIGITAL WAVEFORM PATH
// ========================================

export function createDigitalWaveformPath(
  parts: DigitalWaveformPart[]
): string {
  let path = "";

  let previous:
    | DigitalWaveformPart
    | undefined;

  for (const part of parts) {
    // Unknown and high-impedance states
    // are rendered separately.

    if (
      part.level === "X" ||
      part.level === "Z"
    ) {
      previous = undefined;
      continue;
    }

    const connected =
      previous !== undefined &&
      Math.abs(
        previous.endX - part.startX
      ) < 0.000001;

    if (!connected) {
      path +=
        ` M ${part.startX} ${part.y}`;
    } else {
      path +=
        ` L ${part.startX} ${part.y}`;
    }

    path +=
      ` H ${part.endX}`;

    previous = part;
  }

  return path.trim();
}

// ========================================
// ANALOG VALUE TO SVG Y COORDINATE
// ========================================

export function analogValueToY(
  value: number,
  trace: AnalogSignalTrace,
  layout: WaveformTraceLayout
): number {
  requireFinite(value, "analog value");

  requireFinite(
    trace.minimumValue,
    "minimumValue"
  );

  requireFinite(
    trace.maximumValue,
    "maximumValue"
  );

  const range =
    trace.maximumValue -
    trace.minimumValue;

  if (
    range <= 0 ||
    !Number.isFinite(range)
  ) {
    throw new Error(
      "Invalid analog signal value range."
    );
  }

  if (
    value < trace.minimumValue ||
    value > trace.maximumValue
  ) {
    throw new Error(
      "Analog sample exceeds its declared range."
    );
  }

  const padding = 18;

  const usableHeight =
    layout.height - padding * 2;

  const ratio =
    (value - trace.minimumValue) /
    range;

  return (
    layout.bottom -
    padding -
    ratio * usableHeight
  );
}

// ========================================
// ANALOG SIGNAL SAMPLE GEOMETRY
// ========================================

export function createAnalogWaveformPoints(
  trace: AnalogSignalTrace,
  diagram: WaveformDiagram,
  layout: WaveformLayout
): DiagramPoint[] {
  if (
    trace.samples.length < 2 ||
    trace.samples.length >
      WAVEFORM_LAYOUT.maximumSamples
  ) {
    throw new Error(
      "Invalid number of analog samples."
    );
  }

  const traceLayout =
    getWaveformTraceLayout(
      layout,
      trace.id
    );

  let previousTime = -Infinity;

  return trace.samples.map((sample) => {
    requireFinite(sample.time, "sample time");

    if (sample.time <= previousTime) {
      throw new Error(
        "Analog sample times must be strictly increasing."
      );
    }

    previousTime = sample.time;

    return {
      x: waveformTimeToX(
        sample.time,
        diagram,
        layout
      ),

      y: analogValueToY(
        sample.value,
        trace,
        traceLayout
      ),
    };
  });
}

// ========================================
// ANALOG SIGNAL PATH
// ========================================

export function createAnalogWaveformPath(
  points: DiagramPoint[],
  interpolation: "linear" | "step" = "linear"
): string {
  if (points.length === 0) {
    return "";
  }

  let path =
    `M ${points[0].x} ${points[0].y}`;

  for (
    let index = 1;
    index < points.length;
    index++
  ) {
    const point = points[index];

    if (interpolation === "step") {
      path +=
        ` H ${point.x} V ${point.y}`;
    } else {
      path +=
        ` L ${point.x} ${point.y}`;
    }
  }

  return path;
}

// ========================================
// DATA BUS GEOMETRY
// ========================================

export function createBusWaveformParts(
  trace: WaveformBusTrace,
  diagram: WaveformDiagram,
  layout: WaveformLayout
): BusWaveformPart[] {
  validateSegments(
    trace.segments,
    diagram
  );

  const traceLayout =
    getWaveformTraceLayout(
      layout,
      trace.id
    );

  return trace.segments.map(
    (segment) => ({
      startX: waveformTimeToX(
        segment.startTime,
        diagram,
        layout
      ),

      endX: waveformTimeToX(
        segment.endTime,
        diagram,
        layout
      ),

      top: traceLayout.top + 22,

      bottom: traceLayout.bottom - 22,

      center: traceLayout.center,

      value: segment.value,

      state: segment.state ?? "valid",
    })
  );
}

// ========================================
// DATA BUS POLYGON
// ========================================

export function createBusWaveformPolygon(
  part: BusWaveformPart
): string {
  const bevel = Math.min(
    12,
    (part.endX - part.startX) / 3
  );

  return [
    `${part.startX},${part.center}`,

    `${part.startX + bevel},${part.top}`,

    `${part.endX - bevel},${part.top}`,

    `${part.endX},${part.center}`,

    `${part.endX - bevel},${part.bottom}`,

    `${part.startX + bevel},${part.bottom}`,
  ].join(" ");
}

// ========================================
// SAFE NUMERICAL SIGNAL SAMPLING
// ========================================

export function sampleAnalogSignal(
  startTime: number,
  endTime: number,
  sampleCount: number,
  evaluator: (time: number) => number
): AnalogSignalSample[] {
  validateTimeRange(
    startTime,
    endTime
  );

  if (
    !Number.isInteger(sampleCount) ||
    sampleCount < 2 ||
    sampleCount >
      WAVEFORM_LAYOUT.maximumSamples
  ) {
    throw new Error(
      "Invalid signal sample count."
    );
  }

  const duration = endTime - startTime;

  return Array.from(
    { length: sampleCount },
    (_, index) => {
      const time =
        index === sampleCount - 1
          ? endTime
          : startTime +
            (index / (sampleCount - 1)) *
              duration;

      const value = evaluator(time);

      requireFinite(
        value,
        "generated signal sample"
      );

      return {
        time,
        value,
      };
    }
  );
}

// ========================================
// SINE WAVE GENERATOR
// ========================================

export function generateSineWaveSamples(
  startTime: number,
  endTime: number,
  sampleCount: number,
  amplitude: number,
  frequency: number,
  phaseRadians = 0,
  offset = 0
): AnalogSignalSample[] {
  requireFinite(amplitude, "amplitude");
  requireFinite(frequency, "frequency");
  requireFinite(phaseRadians, "phase");
  requireFinite(offset, "offset");

  if (amplitude < 0 || frequency < 0) {
    throw new Error(
      "Amplitude and frequency must be non-negative."
    );
  }

  return sampleAnalogSignal(
    startTime,
    endTime,
    sampleCount,
    (time) =>
      offset +
      amplitude *
        Math.sin(
          2 * Math.PI * frequency * time +
          phaseRadians
        )
  );
}

// ========================================
// IDEAL RECTIFIER SIGNALS
// ========================================

export function generateRectifiedSamples(
  samples: AnalogSignalSample[],
  mode: "half-wave" | "full-wave"
): AnalogSignalSample[] {
  if (
    mode !== "half-wave" &&
    mode !== "full-wave"
  ) {
    throw new Error(
      "Unsupported rectifier mode."
    );
  }

  if (
    samples.length >
      WAVEFORM_LAYOUT.maximumSamples
  ) {
    throw new Error(
      "Too many rectifier samples."
    );
  }

  return samples.map((sample) => {
    requireFinite(sample.time, "sample time");
    requireFinite(sample.value, "sample value");

    return {
      time: sample.time,

      value:
        mode === "full-wave"
          ? Math.abs(sample.value)
          : Math.max(0, sample.value),
    };
  });
}
