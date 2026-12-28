
import { useId } from "react";

import type {
  DataStructureDiagram,
  DataStructureEdge,
  DataStructurePointer,
  DataStructureNode,
  DiagramColor,
} from "../../types/academicDiagram";

import DataStructureNodeRenderer
  from "./DataStructureNodeRenderer";

import {
  createDataStructureNodeMap,
  resolveDataStructureEdge,
  resolveDataStructurePointer,
  getDataStructureEdgeLabelPosition,
  createDataStructureEdgePath,
} from "../../services/dataStructureGeometryService";

// ========================================
// COMPONENT PROPS
// ========================================

interface DataStructureDiagramRendererProps {
  diagram: DataStructureDiagram;
}

// ========================================
// COLOR PALETTE
// ========================================

const COLORS: Record<DiagramColor, string> = {
  neutral: "#e2e8f0",
  blue: "#dbeafe",
  green: "#dcfce7",
  yellow: "#fef3c7",
  purple: "#e9d5ff",
  orange: "#fed7aa",
  red: "#fecdd3",
};

const LINE_COLORS: Record<DiagramColor, string> = {
  neutral: "#475569",
  blue: "#2563eb",
  green: "#15803d",
  yellow: "#a16207",
  purple: "#7e22ce",
  orange: "#c2410c",
  red: "#dc2626",
};

const STROKE = "#475569";
const TEXT = "#172033";
const MUTED_TEXT = "#64748b";

// ========================================
// EDGE RENDERER
// ========================================

interface EdgeRendererProps {
  edge: DataStructureEdge;
  nodes: Map<string, DataStructureNode>;
  markerPrefix: string;
}

function EdgeRenderer({
  edge,
  nodes,
  markerPrefix,
}: EdgeRendererProps) {
  const points =
    resolveDataStructureEdge(edge, nodes);

  const path =
    createDataStructureEdgePath(
      points,
      edge.style === "curved"
    );

  const color =
    edge.color ?? "neutral";

  const strokeColor =
    LINE_COLORS[color];

  const marker =
    `url(#${markerPrefix}-${color})`;

  const labelPosition =
    getDataStructureEdgeLabelPosition(
      points,
      15
    );

  const edgeLabel = [
    edge.label,
    edge.weight,
  ]
    .filter(
      (value) =>
        value !== undefined &&
        value !== ""
    )
    .join(" · ");

  return (
    <g data-edge-id={edge.id}>
      <path
        d={path}
        fill="none"
        stroke={strokeColor}
        strokeWidth={1.8}
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeDasharray={
          edge.style === "dashed"
            ? "6 5"
            : undefined
        }
        markerStart={
          edge.direction === "backward" ||
          edge.direction === "both"
            ? marker
            : undefined
        }
        markerEnd={
          edge.direction === "forward" ||
          edge.direction === "both"
            ? marker
            : undefined
        }
      />

      {edgeLabel && (
        <text
          x={labelPosition.x}
          y={labelPosition.y}
          textAnchor="middle"
          dominantBaseline="central"
          fontSize={12}
          fontWeight={600}
          fill={strokeColor}
          stroke="#ffffff"
          strokeWidth={4}
          strokeLinejoin="round"
          paintOrder="stroke"
        >
          {edgeLabel}
        </text>
      )}
    </g>
  );
}

// ========================================
// EXTERNAL POINTER RENDERER
// ========================================

interface PointerRendererProps {
  pointer: DataStructurePointer;
  nodes: Map<string, DataStructureNode>;
  markerPrefix: string;
}

function PointerRenderer({
  pointer,
  nodes,
  markerPrefix,
}: PointerRendererProps) {
  const points =
    resolveDataStructurePointer(
      pointer,
      nodes
    );

  const path =
    createDataStructureEdgePath(points);

  const color =
    pointer.color ?? "neutral";

  const strokeColor =
    LINE_COLORS[color];

  return (
    <g data-pointer-id={pointer.id}>
      <path
        d={path}
        fill="none"
        stroke={strokeColor}
        strokeWidth={1.8}
        strokeLinecap="round"
        strokeLinejoin="round"
        markerEnd={
          `url(#${markerPrefix}-${color})`
        }
      />

      <text
        x={pointer.x}
        y={pointer.y - 10}
        textAnchor="middle"
        fontSize={13}
        fontWeight={700}
        fill={strokeColor}
        stroke="#ffffff"
        strokeWidth={4}
        paintOrder="stroke"
      >
        {pointer.label}
      </text>
    </g>
  );
}

// ========================================
// BASIC DIAGRAM VALIDATION
// ========================================

function prepareDiagram(
  diagram: DataStructureDiagram
): Map<string, DataStructureNode> {
  if (
    !Number.isFinite(diagram.width) ||
    !Number.isFinite(diagram.height) ||
    diagram.width <= 0 ||
    diagram.height <= 0
  ) {
    throw new Error(
      "Invalid data structure diagram dimensions."
    );
  }

  if (
    diagram.width > 5000 ||
    diagram.height > 5000
  ) {
    throw new Error(
      "Data structure diagram exceeds canvas limits."
    );
  }

  if (
    diagram.nodes.length > 200 ||
    diagram.edges.length > 400 ||
    diagram.pointers.length > 100
  ) {
    throw new Error(
      "Data structure diagram exceeds complexity limits."
    );
  }

  const nodes =
    createDataStructureNodeMap(
      diagram.nodes
    );

  // Validate connections before rendering.

  for (const edge of diagram.edges) {
    resolveDataStructureEdge(
      edge,
      nodes
    );
  }

  for (const pointer of diagram.pointers) {
    resolveDataStructurePointer(
      pointer,
      nodes
    );
  }

  for (const group of diagram.groups) {
    if (
      !Number.isFinite(group.x) ||
      !Number.isFinite(group.y) ||
      !Number.isFinite(group.width) ||
      !Number.isFinite(group.height) ||
      group.width <= 0 ||
      group.height <= 0
    ) {
      throw new Error(
        `Invalid group dimensions: ${group.id}`
      );
    }
  }

  for (const annotation of diagram.annotations) {
    if (
      !Number.isFinite(annotation.x) ||
      !Number.isFinite(annotation.y)
    ) {
      throw new Error(
        `Invalid annotation: ${annotation.id}`
      );
    }
  }

  return nodes;
}

// ========================================
// COMPLETE DATA STRUCTURE RENDERER
// ========================================

export default function DataStructureDiagramRenderer({
  diagram,
}: DataStructureDiagramRendererProps) {
  const uniqueId = useId();

  const markerPrefix =
    `ds-arrow-${uniqueId.replace(
      /[^a-zA-Z0-9_-]/g,
      ""
    )}`;

  let nodes: Map<
    string,
    DataStructureNode
  >;

  try {
    nodes = prepareDiagram(diagram);
  } catch (error) {
    return (
      <figure
        className="iq-academic-data-structure"
        style={{
          margin: "16px 0",
          maxWidth: "100%",
        }}
      >
        <div
          role="alert"
          style={{
            padding: 16,
            border: "1px solid #fecaca",
            borderRadius: 10,
            background: "#fef2f2",
            color: "#991b1b",
          }}
        >
          <strong>
            Unable to display data structure diagram.
          </strong>

          <p>
            {error instanceof Error
              ? error.message
              : "Invalid diagram data."}
          </p>
        </div>
      </figure>
    );
  }

  return (
    <figure
      className="iq-academic-data-structure"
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
          border: "1px solid #e2e8f0",
          borderRadius: 12,
        }}
      >
        <svg
          xmlns="http://www.w3.org/2000/svg"
          viewBox={
            `0 0 ${diagram.width} ${diagram.height}`
          }
          role="img"
          aria-label={diagram.title}
          style={{
            display: "block",
            width: "100%",
            minWidth: diagram.width,
            height: "auto",
            fontFamily: "Arial, sans-serif",
          }}
        >
          <title>{diagram.title}</title>

          {/* ============================= */}
          {/* ARROW MARKER DEFINITIONS      */}
          {/* ============================= */}

          <defs>
            {(
              Object.keys(
                LINE_COLORS
              ) as DiagramColor[]
            ).map((color) => (
              <marker
                key={color}
                id={`${markerPrefix}-${color}`}
                markerWidth={8}
                markerHeight={8}
                refX={8}
                refY={4}
                orient="auto-start-reverse"
                markerUnits="strokeWidth"
              >
                <path
                  d="M 0 0 L 8 4 L 0 8 Z"
                  fill={LINE_COLORS[color]}
                />
              </marker>
            ))}
          </defs>

          {/* ============================= */}
          {/* WHITE DIAGRAM BACKGROUND      */}
          {/* ============================= */}

          <rect
            x={0}
            y={0}
            width={diagram.width}
            height={diagram.height}
            fill="#ffffff"
          />

          {/* ============================= */}
          {/* STRUCTURE GROUPS              */}
          {/* ============================= */}

          {diagram.groups.map((group) => (
            <g key={group.id}>
              <rect
                x={group.x}
                y={group.y}
                width={group.width}
                height={group.height}
                rx={8}
                fill={
                  group.color
                    ? COLORS[group.color]
                    : "#f8fafc"
                }
                fillOpacity={0.25}
                stroke={
                  group.color
                    ? LINE_COLORS[group.color]
                    : "#94a3b8"
                }
                strokeWidth={1.5}
                strokeDasharray="6 4"
              />

              <text
                x={group.x + 12}
                y={group.y + 20}
                fontSize={13}
                fontWeight={600}
                fill={TEXT}
              >
                {group.label}
              </text>
            </g>
          ))}

          {/* ============================= */}
          {/* UNDIRECTED EDGES              */}
          {/* ============================= */}

          {diagram.edges
            .filter(
              (edge) =>
                edge.direction === "none"
            )
            .map((edge) => (
              <EdgeRenderer
                key={edge.id}
                edge={edge}
                nodes={nodes}
                markerPrefix={markerPrefix}
              />
            ))}

          {/* ============================= */}
          {/* DATA STRUCTURE NODES          */}
          {/* ============================= */}

          {diagram.nodes.map((node) => (
            <DataStructureNodeRenderer
              key={node.id}
              node={node}
            />
          ))}

          {/* ============================= */}
          {/* DIRECTIONAL CONNECTIONS       */}
          {/* ============================= */}

          {diagram.edges
            .filter(
              (edge) =>
                edge.direction !== "none"
            )
            .map((edge) => (
              <EdgeRenderer
                key={edge.id}
                edge={edge}
                nodes={nodes}
                markerPrefix={markerPrefix}
              />
            ))}

          {/* ============================= */}
          {/* EXTERNAL POINTERS             */}
          {/* ============================= */}

          {diagram.pointers.map((pointer) => (
            <PointerRenderer
              key={pointer.id}
              pointer={pointer}
              nodes={nodes}
              markerPrefix={markerPrefix}
            />
          ))}

          {/* ============================= */}
          {/* ACADEMIC ANNOTATIONS          */}
          {/* ============================= */}

          {diagram.annotations.map(
            (annotation) => (
              <text
                key={annotation.id}
                x={annotation.x}
                y={annotation.y}
                textAnchor={
                  annotation.align ?? "middle"
                }
                fontSize={13}
                fill={MUTED_TEXT}
              >
                {annotation.text}
              </text>
            )
          )}
        </svg>

        {/* ============================= */}
        {/* DIAGRAM LEGEND                */}
        {/* ============================= */}

        {diagram.legend &&
          diagram.legend.length > 0 && (
            <div
              style={{
                display: "flex",
                flexWrap: "wrap",
                gap: "12px 20px",
                justifyContent: "center",
                padding: "16px 8px 4px",
                borderTop:
                  "1px solid #e2e8f0",
                color: TEXT,
                fontSize: 12,
              }}
            >
              {diagram.legend.map(
                (item, index) => (
                  <div
                    key={`${item.label}-${index}`}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: 7,
                    }}
                  >
                    <span
                      aria-hidden="true"
                      style={{
                        display: "inline-block",
                        width: 15,
                        height: 15,
                        borderRadius: 3,
                        background:
                          COLORS[item.color],
                        border:
                          `1px solid ${STROKE}`,
                      }}
                    />

                    <span>{item.label}</span>
                  </div>
                )
              )}
            </div>
          )}
      </div>

      <figcaption
        style={{
          marginTop: 10,
          textAlign: "center",
          fontSize: 13,
          fontWeight: 600,
        }}
      >
        {diagram.title}
      </figcaption>
    </figure>
  );
}
