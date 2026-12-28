
import { useId } from "react";

import type {
  DiagramColor,
  WaveformBusTrace,
  WaveformDiagram,
} from "../../types/academicDiagram";

import {
  createBusWaveformParts,
  createBusWaveformPolygon,
  getWaveformTraceLayout,
} from "../../services/waveformGeometryService";

import type {
  WaveformLayout,
} from "../../services/waveformGeometryService";

// ========================================
// DATA BUS COLOR PALETTE
// ========================================

const BUS_COLORS: Record<
  DiagramColor,
  { stroke: string; fill: string }
> = {
  neutral: {
    stroke: "#475569",
    fill: "#e2e8f0",
  },

  blue: {
    stroke: "#2563eb",
    fill: "#dbeafe",
  },

  green: {
    stroke: "#15803d",
    fill: "#dcfce7",
  },

  yellow: {
    stroke: "#a16207",
    fill: "#fef3c7",
  },

  purple: {
    stroke: "#7e22ce",
    fill: "#e9d5ff",
  },

  orange: {
    stroke: "#c2410c",
    fill: "#fed7aa",
  },

  red: {
    stroke: "#b91c1c",
    fill: "#fee2e2",
  },
};

// ========================================
// COMPONENT PROPERTIES
// ========================================

interface BusSignalRendererProps {
  trace: WaveformBusTrace;

  diagram: WaveformDiagram;

  layout: WaveformLayout;
}

// ========================================
// FIT BUS LABEL INSIDE SEGMENT
// ========================================

function fitBusLabel(
  value: string,
  width: number
): string {
  const availableWidth =
    Math.max(0, width - 16);

  const maximumCharacters =
    Math.floor(availableWidth / 8);

  if (maximumCharacters < 1) {
    return "";
  }

  if (value.length <= maximumCharacters) {
    return value;
  }

  if (maximumCharacters < 3) {
    return "";
  }

  return (
    value.slice(0, maximumCharacters - 1) +
    "…"
  );
}

// ========================================
// DATA BUS SIGNAL RENDERER
// ========================================

export default function BusSignalRenderer({
  trace,
  diagram,
  layout,
}: BusSignalRendererProps) {
  const uniqueId = useId().replace(
    /[^a-zA-Z0-9_-]/g,
    ""
  );

  const patternId =
    `bus-unknown-${uniqueId}`;

  const clipId =
    `bus-clip-${uniqueId}`;

  const traceLayout =
    getWaveformTraceLayout(
      layout,
      trace.id
    );

  const parts =
    createBusWaveformParts(
      trace,
      diagram,
      layout
    );

  const palette =
    BUS_COLORS[trace.color ?? "blue"] ??
    BUS_COLORS.blue;

  // ======================================
  // VALIDATE BUS STATES AND VALUES
  // ======================================

  for (const part of parts) {
    if (
      part.state !== "valid" &&
      part.state !== "unknown" &&
      part.state !== "high-impedance"
    ) {
      throw new Error(
        `Unsupported bus state: ${part.state}`
      );
    }

    if (
      typeof part.value !== "string" ||
      part.value.length > 200
    ) {
      throw new Error(
        "Invalid data bus value."
      );
    }

    if (
      part.state === "valid" &&
      !part.value.trim()
    ) {
      throw new Error(
        "Valid bus segments require a value."
      );
    }
  }

  return (
    <g>
      <title>{trace.label}</title>

      {/* =================================
          SVG DEFINITIONS
      ================================= */}

      <defs>
        <pattern
          id={patternId}
          width="8"
          height="8"
          patternUnits="userSpaceOnUse"
          patternTransform="rotate(45)"
        >
          <rect
            width="8"
            height="8"
            fill="#fee2e2"
          />

          <line
            x1="0"
            y1="0"
            x2="0"
            y2="8"
            stroke="#dc2626"
            strokeWidth="2"
          />
        </pattern>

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
          BUS NAME
      ================================= */}

      <text
        x={16}
        y={traceLayout.center + 5}
        fontSize={15}
        fontWeight={600}
        fill="#172033"
      >
        {trace.label.length > 16
          ? `${trace.label.slice(0, 15)}…`
          : trace.label}

        <title>{trace.label}</title>
      </text>

      {/* =================================
          BUS SIGNAL PLOT
      ================================= */}

      <g clipPath={`url(#${clipId})`}>

        {/* OPTIONAL CENTER REFERENCE */}

        {diagram.showGrid !== false && (
          <line
            x1={layout.plotLeft}
            y1={traceLayout.center}
            x2={layout.plotRight}
            y2={traceLayout.center}
            stroke="#e2e8f0"
            strokeWidth={1}
            strokeDasharray="3 5"
          />
        )}

        {/* ===============================
            INDIVIDUAL BUS SEGMENTS
        =============================== */}

        {parts.map((part, index) => {
          const width =
            part.endX - part.startX;

          const middleX =
            (part.startX + part.endX) / 2;

          const polygon =
            createBusWaveformPolygon(part);

          const displayValue =
            part.state === "unknown"
              ? "X"
              : part.state === "high-impedance"
                ? "Z"
                : part.value;

          const fittedLabel =
            fitBusLabel(
              displayValue,
              width
            );

          const originalSegment =
            trace.segments[index];

          return (
            <g key={index}>
              <title>
                {`${trace.label}: ${displayValue}
State: ${part.state}
Start: ${originalSegment.startTime} ${diagram.timeUnit}
End: ${originalSegment.endTime} ${diagram.timeUnit}
Original value: ${part.value}`}
              </title>

              {/* =========================
                  VALID DATA BUS
              ========================= */}

              {part.state === "valid" && (
                <>
                  <polygon
                    points={polygon}
                    fill={palette.fill}
                    stroke={palette.stroke}
                    strokeWidth={1.8}
                    strokeLinejoin="round"
                  />

                  {fittedLabel && (
                    <text
                      x={middleX}
                      y={part.center + 5}
                      textAnchor="middle"
                      fontSize={13}
                      fontWeight={600}
                      fill="#172033"
                    >
                      {fittedLabel}
                    </text>
                  )}
                </>
              )}

              {/* =========================
                  UNKNOWN BUS STATE
              ========================= */}

              {part.state === "unknown" && (
                <>
                  <polygon
                    points={polygon}
                    fill={`url(#${patternId})`}
                    stroke="#b91c1c"
                    strokeWidth={1.8}
                    strokeLinejoin="round"
                  />

                  {width >= 24 && (
                    <text
                      x={middleX}
                      y={part.center + 5}
                      textAnchor="middle"
                      fontSize={14}
                      fontWeight={700}
                      fill="#991b1b"
                      stroke="#ffffff"
                      strokeWidth={3}
                      paintOrder="stroke"
                    >
                      X
                    </text>
                  )}
                </>
              )}

              {/* =========================
                  HIGH IMPEDANCE BUS
              ========================= */}

              {part.state ===
                "high-impedance" && (
                <>
                  <line
                    x1={part.startX}
                    y1={part.center}
                    x2={part.endX}
                    y2={part.center}
                    stroke="#7e22ce"
                    strokeWidth={2}
                    strokeDasharray="7 4"
                  />

                  {width >= 24 && (
                    <text
                      x={middleX}
                      y={part.center - 10}
                      textAnchor="middle"
                      fontSize={13}
                      fontWeight={600}
                      fill="#7e22ce"
                    >
                      Z
                    </text>
                  )}
                </>
              )}
            </g>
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
