
import { useId } from "react";

import type {
  DiagramColor,
  DigitalSignalTrace,
  WaveformDiagram,
} from "../../types/academicDiagram";

import {
  createDigitalWaveformParts,
  createDigitalWaveformPath,
  getWaveformTraceLayout,
  getDigitalLevelY,
} from "../../services/waveformGeometryService";

import type {
  WaveformLayout,
} from "../../services/waveformGeometryService";

// ========================================
// DIGITAL SIGNAL COLOR PALETTE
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

interface DigitalSignalRendererProps {
  trace: DigitalSignalTrace;

  diagram: WaveformDiagram;

  layout: WaveformLayout;
}

// ========================================
// DIGITAL SIGNAL RENDERER
// ========================================

export default function DigitalSignalRenderer({
  trace,
  diagram,
  layout,
}: DigitalSignalRendererProps) {
  const uniqueId = useId();

  const patternId =
    `waveform-unknown-${uniqueId}`;

  const clipId =
    `waveform-clip-${uniqueId}`;

  const traceLayout =
    getWaveformTraceLayout(
      layout,
      trace.id
    );

  const parts =
    createDigitalWaveformParts(
      trace,
      diagram,
      layout
    );

  const signalPath =
    createDigitalWaveformPath(parts);

  const signalColor =
    SIGNAL_COLORS[trace.color ?? "blue"] ??
    SIGNAL_COLORS.blue;

  const highY =
    getDigitalLevelY("1", traceLayout);

  const lowY =
    getDigitalLevelY("0", traceLayout);

  const centerY =
    traceLayout.center;

  return (
    <g>
      <title>
        {trace.label}
      </title>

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
          SIGNAL NAME
      ================================= */}

      <text
        x={16}
        y={centerY + 5}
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
          LOGIC LEVEL LABELS
      ================================= */}

      <text
        x={layout.plotLeft - 12}
        y={highY + 4}
        fontSize={11}
        textAnchor="end"
        fill="#64748b"
      >
        1
      </text>

      <text
        x={layout.plotLeft - 12}
        y={lowY + 4}
        fontSize={11}
        textAnchor="end"
        fill="#64748b"
      >
        0
      </text>

      {/* =================================
          SIGNAL PLOT
      ================================= */}

      <g clipPath={`url(#${clipId})`}>

        {/* HIGH AND LOW REFERENCE LINES */}

        {diagram.showGrid !== false && (
          <>
            <line
              x1={layout.plotLeft}
              y1={highY}
              x2={layout.plotRight}
              y2={highY}
              stroke="#e2e8f0"
              strokeWidth={1}
              strokeDasharray="4 4"
            />

            <line
              x1={layout.plotLeft}
              y1={lowY}
              x2={layout.plotRight}
              y2={lowY}
              stroke="#e2e8f0"
              strokeWidth={1}
              strokeDasharray="4 4"
            />
          </>
        )}

        {/* ===============================
            NORMAL DIGITAL SIGNAL PATH
        =============================== */}

        {signalPath && (
          <path
            d={signalPath}
            fill="none"
            stroke={signalColor}
            strokeWidth={2.5}
            strokeLinejoin="miter"
            strokeLinecap="butt"
          />
        )}

        {/* ===============================
            SPECIAL DIGITAL STATES
        =============================== */}

        {parts.map((part, index) => {
          const width =
            part.endX - part.startX;

          const middleX =
            (part.startX + part.endX) / 2;

          const availableLabel =
            part.label?.trim();

          return (
            <g key={index}>
              <title>
                {`Logic state: ${part.level}${
                  availableLabel
                    ? ` — ${availableLabel}`
                    : ""
                }`}
              </title>

              {/* UNKNOWN STATE: X */}

              {part.level === "X" && (
                <>
                  <rect
                    x={part.startX}
                    y={highY}
                    width={width}
                    height={lowY - highY}
                    fill={`url(#${patternId})`}
                    stroke="#b91c1c"
                    strokeWidth={1.5}
                  />

                  {width >= 24 && (
                    <text
                      x={middleX}
                      y={centerY + 5}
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

              {/* HIGH IMPEDANCE STATE: Z */}

              {part.level === "Z" && (
                <>
                  <line
                    x1={part.startX}
                    y1={centerY}
                    x2={part.endX}
                    y2={centerY}
                    stroke="#7e22ce"
                    strokeWidth={2}
                    strokeDasharray="7 4"
                  />

                  {width >= 24 && (
                    <text
                      x={middleX}
                      y={centerY - 9}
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

              {/* OPTIONAL SEGMENT LABEL */}

              {availableLabel &&
                width >=
                  Math.max(
                    30,
                    availableLabel.length * 7 + 10
                  ) && (
                  <text
                    x={middleX}
                    y={
                      part.level === "0"
                        ? lowY - 10
                        : highY - 7
                    }
                    textAnchor="middle"
                    fontSize={11}
                    fill="#334155"
                  >
                    {availableLabel}
                  </text>
                )}
            </g>
          );
        })}

        {/* ===============================
            TRANSITIONS TO HIGH IMPEDANCE
        =============================== */}

        {parts.map((part, index) => {
          if (index === 0) {
            return null;
          }

          const previous =
            parts[index - 1];

          const connected =
            Math.abs(
              previous.endX -
              part.startX
            ) < 0.000001;

          if (!connected) {
            return null;
          }

          const involvesHighImpedance =
            previous.level === "Z" ||
            part.level === "Z";

          const involvesUnknown =
            previous.level === "X" ||
            part.level === "X";

          if (
            !involvesHighImpedance ||
            involvesUnknown ||
            previous.level === part.level
          ) {
            return null;
          }

          return (
            <line
              key={`transition-${index}`}
              x1={part.startX}
              y1={previous.y}
              x2={part.startX}
              y2={part.y}
              stroke="#7e22ce"
              strokeWidth={1.8}
              strokeDasharray="4 3"
            />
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
