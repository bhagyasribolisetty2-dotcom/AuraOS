
import { useId } from "react";

import type {
  DataStructureNode,
  DataStructureCell,
  DiagramColor,
} from "../../types/academicDiagram";

import {
  getDataStructureNodeBounds,
  getDataStructureCellGeometries,
} from "../../services/dataStructureGeometryService";

// ========================================
// COMPONENT PROPS
// ========================================

interface DataStructureNodeRendererProps {
  node: DataStructureNode;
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

const STROKE = "#475569";
const TEXT = "#172033";
const MUTED_TEXT = "#64748b";
const HIGHLIGHT = "#d97706";

// ========================================
// RESOLVE NODE COLOR
// ========================================

function getNodeColor(
  node: DataStructureNode
): string {
  if (node.highlighted) {
    return COLORS.yellow;
  }

  return COLORS[node.color ?? "blue"];
}

// ========================================
// RESOLVE CELL COLOR
// ========================================

function getCellColor(
  cell: DataStructureCell,
  node: DataStructureNode
): string {
  if (cell.color) {
    return COLORS[cell.color];
  }

  if (node.highlighted) {
    return COLORS.yellow;
  }

  switch (cell.role) {
    case "pointer":
      return COLORS.green;

    case "key":
      return COLORS.purple;

    case "index":
      return COLORS.neutral;

    case "empty":
      return "#ffffff";

    case "null":
      return COLORS.neutral;

    default:
      return getNodeColor(node);
  }
}

// ========================================
// FIT TEXT INSIDE A CELL
// ========================================

function getCellFontSize(
  value: string,
  width: number,
  height: number
): number {
  const availableWidth =
    Math.max(1, width - 12);

  const characterCount =
    Math.max(1, Array.from(value).length);

  const estimatedSize =
    availableWidth /
    (characterCount * 0.65);

  return Math.max(
    8,
    Math.min(
      16,
      estimatedSize,
      height * 0.55
    )
  );
}

// ========================================
// CELL CONTENT
// ========================================

interface CellContentProps {
  cell: DataStructureCell;

  x: number;
  y: number;
  width: number;
  height: number;
}

function CellContent({
  cell,
  x,
  y,
  width,
  height,
}: CellContentProps) {
  const centerX = x + width / 2;
  const centerY = y + height / 2;

  const value = cell.value;

  const fontSize = getCellFontSize(
    value,
    width,
    height
  );

  // Empty array or memory cell.

  if (cell.role === "empty" && !value) {
    return null;
  }

  // Null pointer representation.

  if (cell.role === "null") {
    const inset = Math.min(
      width * 0.25,
      height * 0.25
    );

    return (
      <g>
        <line
          x1={x + inset}
          y1={y + inset}
          x2={x + width - inset}
          y2={y + height - inset}
          stroke={STROKE}
          strokeWidth={1.5}
        />

        <line
          x1={x + width - inset}
          y1={y + inset}
          x2={x + inset}
          y2={y + height - inset}
          stroke={STROKE}
          strokeWidth={1.5}
        />

        <title>NULL pointer</title>
      </g>
    );
  }

  // Pointer field with an origin dot.

  if (cell.role === "pointer" && !value) {
    return (
      <circle
        cx={centerX}
        cy={centerY}
        r={Math.min(
          3.5,
          width / 5,
          height / 5
        )}
        fill={STROKE}
      />
    );
  }

  // Standard value, key or address.

  return (
    <text
      x={centerX}
      y={centerY}
      textAnchor="middle"
      dominantBaseline="central"
      fontSize={fontSize}
      fontWeight={600}
      fill={TEXT}
    >
      {value}
    </text>
  );
}

// ========================================
// MAIN NODE RENDERER
// ========================================

export default function DataStructureNodeRenderer({
  node,
}: DataStructureNodeRendererProps) {
  const uniqueId = useId();

  const clipId =
    `ds-node-${uniqueId.replace(/[^a-zA-Z0-9_-]/g, "")}`;

  const bounds =
    getDataStructureNodeBounds(node);

  const cells =
    getDataStructureCellGeometries(node);

  const {
    x,
    y,
    width,
    height,
  } = bounds;

  const centerX = x + width / 2;
  const centerY = y + height / 2;

  const strokeColor =
    node.highlighted
      ? HIGHLIGHT
      : STROKE;

  const strokeWidth =
    node.highlighted ? 2.5 : 1.5;

  const isCircle =
    node.shape === "circle";

  const cornerRadius =
    node.shape === "rounded"
      ? Math.min(8, height / 4)
      : 0;

  const hasTopCellLabels =
    cells.some(
      ({ cell }) =>
        cell.index !== undefined ||
        cell.label !== undefined
    );

  return (
    <g
      data-node-id={node.id}
      aria-label={node.label ?? node.id}
    >
      <title>
        {node.label ??
          node.cells
            .map((cell) => cell.value)
            .join(", ") ??
          node.id}
      </title>

      {/* ============================= */}
      {/* NODE CLIPPING REGION          */}
      {/* ============================= */}

      <defs>
        <clipPath id={clipId}>
          {isCircle ? (
            <circle
              cx={centerX}
              cy={centerY}
              r={Math.min(width, height) / 2}
            />
          ) : (
            <rect
              x={x}
              y={y}
              width={width}
              height={height}
              rx={cornerRadius}
            />
          )}
        </clipPath>
      </defs>

      {/* ============================= */}
      {/* NODE BACKGROUND               */}
      {/* ============================= */}

      {isCircle ? (
        <circle
          cx={centerX}
          cy={centerY}
          r={Math.min(width, height) / 2}
          fill={getNodeColor(node)}
        />
      ) : (
        <rect
          x={x}
          y={y}
          width={width}
          height={height}
          rx={cornerRadius}
          fill={getNodeColor(node)}
        />
      )}

      {/* ============================= */}
      {/* CELL BACKGROUNDS AND VALUES   */}
      {/* ============================= */}

      <g clipPath={`url(#${clipId})`}>
        {cells.map((geometry) => {
          const { cell } = geometry;

          return (
            <g key={cell.id}>
              <rect
                x={geometry.x}
                y={geometry.y}
                width={geometry.width}
                height={geometry.height}
                fill={getCellColor(cell, node)}
              />

              <CellContent
                cell={cell}
                x={geometry.x}
                y={geometry.y}
                width={geometry.width}
                height={geometry.height}
              />
            </g>
          );
        })}

        {/* Internal cell dividers */}

        {cells.slice(1).map((geometry) => (
          <line
            key={`divider-${geometry.cell.id}`}
            x1={geometry.x}
            y1={geometry.y}
            x2={geometry.x}
            y2={geometry.y + geometry.height}
            stroke={STROKE}
            strokeWidth={1.2}
          />
        ))}
      </g>

      {/* ============================= */}
      {/* OUTER NODE BORDER             */}
      {/* ============================= */}

      {isCircle ? (
        <circle
          cx={centerX}
          cy={centerY}
          r={Math.min(width, height) / 2}
          fill="none"
          stroke={strokeColor}
          strokeWidth={strokeWidth}
        />
      ) : (
        <rect
          x={x}
          y={y}
          width={width}
          height={height}
          rx={cornerRadius}
          fill="none"
          stroke={strokeColor}
          strokeWidth={strokeWidth}
        />
      )}

      {/* ============================= */}
      {/* CELL METADATA                 */}
      {/* ============================= */}

      {cells.map((geometry) => {
        const { cell } = geometry;

        return (
          <g key={`metadata-${cell.id}`}>
            {cell.index !== undefined && (
              <text
                x={geometry.center.x}
                y={geometry.y - 10}
                textAnchor="middle"
                fontSize={11}
                fill={MUTED_TEXT}
              >
                {cell.index}
              </text>
            )}

            {cell.label !== undefined && (
              <text
                x={geometry.center.x}
                y={
                  geometry.y -
                  (cell.index !== undefined
                    ? 25
                    : 10)
                }
                textAnchor="middle"
                fontSize={11}
                fontWeight={500}
                fill={MUTED_TEXT}
              >
                {cell.label}
              </text>
            )}

            {cell.address !== undefined && (
              <text
                x={geometry.center.x}
                y={
                  geometry.y +
                  geometry.height +
                  16
                }
                textAnchor="middle"
                fontSize={11}
                fill={MUTED_TEXT}
              >
                {cell.address}
              </text>
            )}
          </g>
        );
      })}

      {/* ============================= */}
      {/* NODE LABEL                    */}
      {/* ============================= */}

      {node.label && (
        <text
          x={centerX}
          y={y - (hasTopCellLabels ? 42 : 12)}
          textAnchor="middle"
          fontSize={13}
          fontWeight={600}
          fill={TEXT}
        >
          {node.label}
        </text>
      )}
    </g>
  );
}
