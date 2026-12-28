
import { Component, useId } from "react";

import type { ReactNode } from "react";

import type {
  DiagramColor,
  WaveformDiagram,
} from "../../types/academicDiagram";

import {
  createWaveformLayout,
  createWaveformTicks,
  waveformTimeToX,
  getWaveformTraceLayout,
  createDigitalWaveformParts,
  createAnalogWaveformPoints,
  createBusWaveformParts,
} from "../../services/waveformGeometryService";

import DigitalSignalRenderer from "./DigitalSignalRenderer";
import AnalogSignalRenderer from "./AnalogSignalRenderer";
import BusSignalRenderer from "./BusSignalRenderer";

// ========================================
// WAVEFORM COLOR PALETTE
// ========================================

const COLORS: Record<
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

interface WaveformDiagramRendererProps {
  diagram: WaveformDiagram;

  showSamples?: boolean;

  interpolation?: "linear" | "step";
}

// ========================================
// ERROR BOUNDARY
// ========================================

interface WaveformErrorBoundaryProps {
  children: ReactNode;
}

interface WaveformErrorBoundaryState {
  error: string | null;
}

class WaveformErrorBoundary extends Component<
  WaveformErrorBoundaryProps,
  WaveformErrorBoundaryState
> {
  state: WaveformErrorBoundaryState = {
    error: null,
  };

  static getDerivedStateFromError(
    error: Error
  ): WaveformErrorBoundaryState {
    return {
      error: error.message,
    };
  }

  componentDidUpdate(
    previousProps: WaveformErrorBoundaryProps
  ) {
    if (
      this.state.error &&
      previousProps.children !==
        this.props.children
    ) {
      this.setState({
        error: null,
      });
    }
  }

  render() {
    if (this.state.error) {
      return (
        <div
          role="alert"
          style={{
            padding: 16,
            border: "1px solid #fca5a5",
            borderRadius: 8,
            background: "#fef2f2",
            color: "#991b1b",
          }}
        >
          <strong>
            Unable to display waveform diagram.
          </strong>

          <p>
            {this.state.error}
          </p>
        </div>
      );
    }

    return this.props.children;
  }
}

// ========================================
// COLOR RESOLUTION
// ========================================

function getPalette(
  color?: DiagramColor
) {
  return (
    COLORS[color ?? "blue"] ??
    COLORS.blue
  );
}

// ========================================
// NUMBER FORMATTING
// ========================================

function formatNumber(
  value: number
): string {
  return String(
    Number(value.toPrecision(10))
  );
}

// ========================================
// VALIDATE COMPLETE WAVEFORM
// ========================================

function prepareWaveform(
  diagram: WaveformDiagram
) {
  if (
    diagram.version !== 1 ||
    diagram.type !== "waveform"
  ) {
    throw new Error(
      "Unsupported waveform diagram format."
    );
  }

  if (
    typeof diagram.title !== "string" ||
    !diagram.title.trim()
  ) {
    throw new Error(
      "Waveform title is required."
    );
  }

  if (
    typeof diagram.timeUnit !== "string" ||
    !diagram.timeUnit.trim()
  ) {
    throw new Error(
      "Waveform time unit is required."
    );
  }

  if (
    diagram.markers.length > 50 ||
    diagram.regions.length > 50 ||
    diagram.measurements.length > 50 ||
    diagram.annotations.length > 100
  ) {
    throw new Error(
      "Waveform contains too many decorations."
    );
  }

  const layout =
    createWaveformLayout(diagram);

  const ticks =
    createWaveformTicks(
      diagram,
      layout
    );

  const validateTime = (
    time: number
  ) => {
    waveformTimeToX(
      time,
      diagram,
      layout
    );
  };

  const validateInterval = (
    startTime: number,
    endTime: number
  ) => {
    validateTime(startTime);
    validateTime(endTime);

    if (endTime <= startTime) {
      throw new Error(
        "Invalid waveform time interval."
      );
    }
  };

  // Validate every signal before rendering.

  for (const trace of diagram.traces) {
    switch (trace.type) {
      case "digital":
        createDigitalWaveformParts(
          trace,
          diagram,
          layout
        );
        break;

      case "analog":
        createAnalogWaveformPoints(
          trace,
          diagram,
          layout
        );
        break;

      case "bus":
        createBusWaveformParts(
          trace,
          diagram,
          layout
        );
        break;

      default:
        throw new Error(
          "Unsupported waveform trace."
        );
    }
  }

  // Validate timing markers.

  for (const marker of diagram.markers) {
    validateTime(marker.time);
  }

  // Validate highlighted regions.

  for (const region of diagram.regions) {
    validateInterval(
      region.startTime,
      region.endTime
    );
  }

  // Validate timing measurements.

  for (
    const measurement of diagram.measurements
  ) {
    validateInterval(
      measurement.startTime,
      measurement.endTime
    );

    if (measurement.traceId) {
      getWaveformTraceLayout(
        layout,
        measurement.traceId
      );
    }
  }

  // Validate annotations.

  for (
    const annotation of diagram.annotations
  ) {
    validateTime(annotation.time);

    if (annotation.traceId) {
      getWaveformTraceLayout(
        layout,
        annotation.traceId
      );
    }
  }

  return {
    layout,
    ticks,
  };
}

// ========================================
// COMPLETE WAVEFORM CONTENT
// ========================================

function WaveformDiagramContent({
  diagram,
  showSamples = false,
  interpolation = "linear",
}: WaveformDiagramRendererProps) {
  const uniqueId = useId().replace(
    /[^a-zA-Z0-9_-]/g,
    ""
  );

  const markerPrefix =
    `waveform-arrow-${uniqueId}`;

  const { layout, ticks } =
    prepareWaveform(diagram);

  const toX = (
    time: number
  ) =>
    waveformTimeToX(
      time,
      diagram,
      layout
    );

  // Prevent crowded time-axis labels.

  const tickSpacing =
    ticks.length > 1
      ? ticks[1].x - ticks[0].x
      : layout.plotWidth;

  const labelInterval =
    Math.max(
      1,
      Math.ceil(60 / tickSpacing)
    );

  // Reserve space for measurement labels.

  const measurementAreaHeight =
    diagram.measurements.length > 0
      ? diagram.measurements.length * 38 + 12
      : 0;

  const totalHeight =
    layout.height +
    measurementAreaHeight;

  return (
    <figure
      style={{
        margin: "16px 0",
        maxWidth: "100%",
      }}
    >
      <div
        style={{
          overflowX: "auto",
          maxWidth: "100%",
          padding: 16,
          background: "#ffffff",
          border: "1px solid #cbd5e1",
          borderRadius: 10,
        }}
      >
        <svg
          xmlns="http://www.w3.org/2000/svg"
          viewBox={
            `0 0 ${layout.width} ${totalHeight}`
          }
          role="img"
          aria-label={diagram.title}
          style={{
            display: "block",
            width: "100%",
            minWidth: layout.width,
            height: "auto",
            fontFamily:
              "Arial, Helvetica, sans-serif",
          }}
        >
          <title>{diagram.title}</title>

          {/* ===============================
              MEASUREMENT ARROW DEFINITIONS
          =============================== */}

          <defs>
            {(
              Object.keys(COLORS) as DiagramColor[]
            ).map((color) => (
              <marker
                key={color}
                id={`${markerPrefix}-${color}`}
                markerWidth="7"
                markerHeight="7"
                refX="6"
                refY="3.5"
                orient="auto-start-reverse"
                markerUnits="strokeWidth"
              >
                <path
                  d="M0 0 L7 3.5 L0 7 Z"
                  fill={COLORS[color].stroke}
                />
              </marker>
            ))}
          </defs>

          {/* ===============================
              WHITE ACADEMIC CANVAS
          =============================== */}

          <rect
            width={layout.width}
            height={totalHeight}
            fill="#ffffff"
          />

          {/* ===============================
              DIAGRAM TITLE
          =============================== */}

          <text
            x={layout.width / 2}
            y={26}
            textAnchor="middle"
            fontSize={19}
            fontWeight={700}
            fill="#172033"
          >
            {diagram.title}
          </text>

          {/* ===============================
              HIGHLIGHTED TIME REGIONS
          =============================== */}

          {diagram.regions.map((region) => {
            const startX =
              toX(region.startTime);

            const endX =
              toX(region.endTime);

            const palette =
              getPalette(
                region.color ?? "yellow"
              );

            return (
              <g key={region.id}>
                <title>
                  {region.label ??
                    "Highlighted interval"}
                </title>

                <rect
                  x={startX}
                  y={layout.plotTop}
                  width={endX - startX}
                  height={
                    layout.plotBottom -
                    layout.plotTop
                  }
                  fill={palette.fill}
                  fillOpacity={0.45}
                />

                <rect
                  x={startX}
                  y={layout.plotTop - 25}
                  width={endX - startX}
                  height={22}
                  fill={palette.fill}
                  stroke={palette.stroke}
                  strokeWidth={0.8}
                  rx={3}
                />

                {region.label &&
                  endX - startX >=
                    region.label.length * 7 + 12 && (
                    <text
                      x={(startX + endX) / 2}
                      y={layout.plotTop - 10}
                      textAnchor="middle"
                      fontSize={12}
                      fontWeight={600}
                      fill="#172033"
                    >
                      {region.label}
                    </text>
                  )}
              </g>
            );
          })}

          {/* ===============================
              SHARED VERTICAL TIME GRID
          =============================== */}

          {diagram.showGrid !== false &&
            ticks.map((tick, index) => (
              <line
                key={index}
                x1={tick.x}
                y1={layout.plotTop}
                x2={tick.x}
                y2={layout.plotBottom}
                stroke="#cbd5e1"
                strokeWidth={1}
                strokeDasharray="4 5"
              />
            ))}

          {/* ===============================
              AUTOMATIC SIGNAL RENDERING
          =============================== */}

          {diagram.traces.map((trace) => {
            switch (trace.type) {
              case "digital":
                return (
                  <DigitalSignalRenderer
                    key={trace.id}
                    trace={trace}
                    diagram={diagram}
                    layout={layout}
                  />
                );

              case "analog":
                return (
                  <AnalogSignalRenderer
                    key={trace.id}
                    trace={trace}
                    diagram={diagram}
                    layout={layout}
                    showSamples={
  trace.showSamplePoints ?? showSamples
}
interpolation={
  trace.interpolation ?? interpolation
}
                  />
                );

              case "bus":
                return (
                  <BusSignalRenderer
                    key={trace.id}
                    trace={trace}
                    diagram={diagram}
                    layout={layout}
                  />
                );
            }
          })}

          {/* ===============================
              TIMING REFERENCE MARKERS
          =============================== */}

          {diagram.markers.map((marker) => {
            const x =
              toX(marker.time);

            const palette =
              getPalette(
                marker.color ?? "red"
              );

            return (
              <g key={marker.id}>
                <title>
                  {marker.label ??
                    formatNumber(marker.time)}
                </title>

                <line
                  x1={x}
                  y1={layout.plotTop}
                  x2={x}
                  y2={layout.plotBottom}
                  stroke={palette.stroke}
                  strokeWidth={1.6}
                  strokeDasharray={
                    marker.style === "solid"
                      ? undefined
                      : "6 4"
                  }
                />

                {marker.label && (
                  <text
                    x={x}
                    y={layout.plotTop + 12}
                    textAnchor="middle"
                    fontSize={11}
                    fontWeight={600}
                    fill={palette.stroke}
                    stroke="#ffffff"
                    strokeWidth={3}
                    paintOrder="stroke"
                  >
                    {marker.label}
                  </text>
                )}
              </g>
            );
          })}

          {/* ===============================
              WAVEFORM ANNOTATIONS
          =============================== */}

          {diagram.annotations.map(
            (annotation) => {
              const x =
                toX(annotation.time);

              const traceLayout =
                annotation.traceId
                  ? getWaveformTraceLayout(
                      layout,
                      annotation.traceId
                    )
                  : null;

              const y =
                annotation.position === "below"
                  ? (
                      traceLayout?.bottom ??
                      layout.plotBottom
                    ) + 15
                  : (
                      traceLayout?.top ??
                      layout.plotTop
                    ) - 5;

              const textAnchor =
                x > layout.plotRight - 80
                  ? "end"
                  : x < layout.plotLeft + 80
                    ? "start"
                    : "middle";

              return (
                <text
                  key={annotation.id}
                  x={x}
                  y={y}
                  textAnchor={textAnchor}
                  fontSize={12}
                  fill="#475569"
                  stroke="#ffffff"
                  strokeWidth={3}
                  paintOrder="stroke"
                >
                  {annotation.text}
                </text>
              );
            }
          )}

          {/* ===============================
              SHARED TIME AXIS
          =============================== */}

          {diagram.showTimeAxis !== false && (
            <g>
              <line
                x1={layout.plotLeft}
                y1={layout.plotBottom + 28}
                x2={layout.plotRight}
                y2={layout.plotBottom + 28}
                stroke="#475569"
                strokeWidth={1.5}
                markerEnd={
                  `url(#${markerPrefix}-neutral)`
                }
              />

              {ticks.map((tick, index) => (
                <g key={index}>
                  <line
                    x1={tick.x}
                    y1={layout.plotBottom + 24}
                    x2={tick.x}
                    y2={layout.plotBottom + 33}
                    stroke="#475569"
                    strokeWidth={1}
                  />

                  {index % labelInterval === 0 && (
                    <text
                      x={tick.x}
                      y={layout.plotBottom + 47}
                      textAnchor="middle"
                      fontSize={11}
                      fill="#475569"
                    >
                      {tick.label}
                    </text>
                  )}
                </g>
              ))}

              <text
                x={
                  (
                    layout.plotLeft +
                    layout.plotRight
                  ) / 2
                }
                y={layout.plotBottom + 69}
                textAnchor="middle"
                fontSize={13}
                fontWeight={600}
                fill="#172033"
              >
                {`Time (${diagram.timeUnit})`}
              </text>
            </g>
          )}

          {/* ===============================
              TIMING MEASUREMENTS
          =============================== */}

          {diagram.measurements.map(
            (measurement, index) => {
              const startX =
                toX(measurement.startTime);

              const endX =
                toX(measurement.endTime);

              const color =
                measurement.color ?? "purple";

              const palette =
                getPalette(color);

              const markerColor =
                COLORS[color]
                  ? color
                  : "purple";

              const y =
                layout.height +
                index * 38 + 22;

              const duration =
                measurement.endTime -
                measurement.startTime;

              const traceLabel =
                measurement.traceId
                  ? diagram.traces.find(
                      (trace) =>
                        trace.id ===
                        measurement.traceId
                    )?.label
                  : undefined;

              const label =
                `${traceLabel
                  ? `${traceLabel}: `
                  : ""
                }${measurement.label} = ${
                  formatNumber(duration)
                } ${diagram.timeUnit}`;

              return (
                <g key={measurement.id}>
                  <title>{label}</title>

                  <line
                    x1={startX}
                    y1={y - 6}
                    x2={startX}
                    y2={y + 6}
                    stroke={palette.stroke}
                  />

                  <line
                    x1={endX}
                    y1={y - 6}
                    x2={endX}
                    y2={y + 6}
                    stroke={palette.stroke}
                  />

                  <line
                    x1={startX}
                    y1={y}
                    x2={endX}
                    y2={y}
                    stroke={palette.stroke}
                    strokeWidth={1.5}
                    markerStart={
                      `url(#${markerPrefix}-${markerColor})`
                    }
                    markerEnd={
                      `url(#${markerPrefix}-${markerColor})`
                    }
                  />

                  <text
                    x={(startX + endX) / 2}
                    y={y - 9}
                    textAnchor="middle"
                    fontSize={12}
                    fontWeight={600}
                    fill={palette.stroke}
                  >
                    {label}
                  </text>
                </g>
              );
            }
          )}
        </svg>
      </div>

      <figcaption
        style={{
          marginTop: 8,
          fontSize: 13,
          textAlign: "center",
          color: "inherit",
        }}
      >
        {diagram.title}
      </figcaption>
    </figure>
  );
}

// ========================================
// PUBLIC WAVEFORM RENDERER
// ========================================

export default function WaveformDiagramRenderer(
  props: WaveformDiagramRendererProps
) {
  return (
    <WaveformErrorBoundary>
      <WaveformDiagramContent
        {...props}
      />
    </WaveformErrorBoundary>
  );
}
