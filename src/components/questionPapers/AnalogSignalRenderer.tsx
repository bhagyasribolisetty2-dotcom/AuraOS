
import { useId } from "react";

import type {
  DiagramColor,
  AnalogSignalTrace,
  WaveformDiagram,
} from "../../types/academicDiagram";

import {
  analogValueToY,
  createAnalogWaveformPoints,
  createAnalogWaveformPath,
  getWaveformTraceLayout,
} from "../../services/waveformGeometryService";

import type {
  WaveformLayout,
} from "../../services/waveformGeometryService";

// ========================================
// ANALOG SIGNAL COLOR PALETTE
// ========================================

const SIGNAL_COLORS: Record<DiagramColor, string> = {
  neutral: "#475569",
  blue: "#2563eb",
  green: "#15803d",
  yellow: "#a16207",
  purple: "#7e22ce",
  orange: "#c2410c",
  red: "#b91c1c",
};

// ========================================
// COMPONENT PROPERTIES
// ========================================

interface AnalogSignalRendererProps {
  trace: AnalogSignalTrace;

  diagram: WaveformDiagram;

  layout: WaveformLayout;

  showSamples?: boolean;

  interpolation?: "linear" | "step";
}

// ========================================
// FORMAT NUMERICAL VALUES
// ========================================

function formatAnalogValue(
  value: number
): string {
  if (value === 0) {
    return "0";
  }

  const absoluteValue =
    Math.abs(value);

  if (
    absoluteValue >= 100000 ||
    absoluteValue < 0.001
  ) {
    return value.toExponential(2);
  }

  return String(
    Number(value.toPrecision(5))
  );
}

// ========================================
// CREATE VERTICAL AXIS VALUES
// ========================================

function createAnalogAxisValues(
  minimum: number,
  maximum: number
): number[] {
  const range = maximum - minimum;

  if (
    !Number.isFinite(range) ||
    range <= 0
  ) {
    throw new Error(
      "Invalid analog axis range."
    );
  }

  const values = [
    minimum,
    minimum + range * 0.25,
    minimum + range * 0.5,
    minimum + range * 0.75,
    maximum,
  ];

  return values;
}

// ========================================
// ANALOG SIGNAL RENDERER
// ========================================

export default function AnalogSignalRenderer({
  trace,
  diagram,
  layout,
  showSamples = false,
  interpolation = "linear",
}: AnalogSignalRendererProps) {
  const uniqueId = useId();

  const clipId =
    `analog-signal-clip-${uniqueId}`;

  const traceLayout =
    getWaveformTraceLayout(
      layout,
      trace.id
    );

  const points =
    createAnalogWaveformPoints(
      trace,
      diagram,
      layout
    );

  const signalPath =
    createAnalogWaveformPath(
      points,
      interpolation
    );

  const signalColor =
    SIGNAL_COLORS[
      trace.color ?? "blue"
    ] ?? SIGNAL_COLORS.blue;

  const axisValues =
    createAnalogAxisValues(
      trace.minimumValue,
      trace.maximumValue
    );

  const includesZero =
    trace.minimumValue <= 0 &&
    trace.maximumValue >= 0;

  const zeroY = includesZero
    ? analogValueToY(
        0,
        trace,
        traceLayout
      )
    : null;

  const maximumY =
    analogValueToY(
      trace.maximumValue,
      trace,
      traceLayout
    );

  const minimumY =
    analogValueToY(
      trace.minimumValue,
      trace,
      traceLayout
    );

  // Limit visible sample markers
  // without reducing waveform resolution.

  const sampleMarkerInterval =
    Math.max(
      1,
      Math.ceil(points.length / 200)
    );

  return (
    <g>
      <title>{trace.label}</title>

      {/* =================================
          SVG CLIPPING
      ================================= */}

      <defs>
        <clipPath id={clipId}>
          <rect
            x={layout.plotLeft}
            y={traceLayout.top}
            width={layout.plotWidth}
            height={traceLayout.height}
          />
        </clipPath>
      </defs>

      {/* =================================
          SIGNAL NAME
      ================================= */}

      <text
        x={16}
        y={traceLayout.center + 5}
        fontSize={15}
        fontWeight={600}
        fill="#172033"
      >
        {trace.label.length > 12
          ? `${trace.label.slice(0, 11)}…`
          : trace.label}

        <title>{trace.label}</title>
      </text>

      {/* =================================
          VERTICAL VALUE AXIS
      ================================= */}

      <line
        x1={layout.plotLeft}
        y1={maximumY}
        x2={layout.plotLeft}
        y2={minimumY}
        stroke="#64748b"
        strokeWidth={1.2}
      />

      {/* =================================
          AXIS TICKS AND GRID LINES
      ================================= */}

      {axisValues.map((value, index) => {
        const y =
          analogValueToY(
            value,
            trace,
            traceLayout
          );

        return (
          <g key={index}>
            <line
              x1={layout.plotLeft - 5}
              y1={y}
              x2={layout.plotLeft}
              y2={y}
              stroke="#64748b"
              strokeWidth={1}
            />

            <text
              x={layout.plotLeft - 10}
              y={y + 4}
              textAnchor="end"
              fontSize={10}
              fill="#475569"
            >
              {formatAnalogValue(value)}
            </text>

            {diagram.showGrid !== false && (
              <line
                x1={layout.plotLeft}
                y1={y}
                x2={layout.plotRight}
                y2={y}
                stroke="#e2e8f0"
                strokeWidth={1}
                strokeDasharray="4 4"
              />
            )}
          </g>
        );
      })}

      {/* =================================
          ANALOG SIGNAL PLOT
      ================================= */}

      <g clipPath={`url(#${clipId})`}>

        {/* ZERO REFERENCE LINE */}

        {zeroY !== null && (
          <line
            x1={layout.plotLeft}
            y1={zeroY}
            x2={layout.plotRight}
            y2={zeroY}
            stroke="#94a3b8"
            strokeWidth={1.2}
            strokeDasharray="6 4"
          />
        )}

        {/* CONTINUOUS OR STEP SIGNAL */}

        <path
          d={signalPath}
          fill="none"
          stroke={signalColor}
          strokeWidth={2.4}
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        {/* ===============================
            OPTIONAL SAMPLE MARKERS
        =============================== */}

        {showSamples &&
          points.map((point, index) => {
            const isLastPoint =
              index === points.length - 1;

            if (
              index %
                sampleMarkerInterval !== 0 &&
              !isLastPoint
            ) {
              return null;
            }

            const sample =
              trace.samples[index];

            return (
              <circle
                key={index}
                cx={point.x}
                cy={point.y}
                r={3}
                fill="#ffffff"
                stroke={signalColor}
                strokeWidth={1.5}
              >
                <title>
                  {`Time: ${formatAnalogValue(
                    sample.time
                  )}, Value: ${formatAnalogValue(
                    sample.value
                  )}`}
                </title>
              </circle>
            );
          })}
      </g>

      {/* =================================
          TRACE SEPARATOR
      ================================= */}

      <line
        x1={16}
        y1={traceLayout.bottom + 10}
        x2={layout.plotRight}
        y2={traceLayout.bottom + 10}
        stroke="#e2e8f0"
        strokeWidth={1}
      />
    </g>
  );
}
