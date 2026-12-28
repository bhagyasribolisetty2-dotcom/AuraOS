
import type {
  DataStructureNode,
  DataStructureCell,
  DataStructurePort,
  DataStructureEdge,
  DataStructurePointer,
  DiagramPoint,
} from "../types/academicDiagram";

// ========================================
// GEOMETRY INTERFACES
// ========================================

export interface DataStructureBounds {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface DataStructureCellGeometry
  extends DataStructureBounds {
  cell: DataStructureCell;
  center: DiagramPoint;
}

// ========================================
// VALIDATE COORDINATES
// ========================================

export function validateDataStructurePoint(
  point: DiagramPoint
): DiagramPoint {
  if (
    !Number.isFinite(point.x) ||
    !Number.isFinite(point.y)
  ) {
    throw new Error(
      "Invalid data structure coordinates."
    );
  }

  return point;
}

// ========================================
// NODE BOUNDARIES
// ========================================

export function getDataStructureNodeBounds(
  node: DataStructureNode
): DataStructureBounds {
  validateDataStructurePoint(node);

  if (
    !Number.isFinite(node.width) ||
    !Number.isFinite(node.height) ||
    node.width <= 0 ||
    node.height <= 0
  ) {
    throw new Error(
      `Invalid dimensions for node "${node.id}".`
    );
  }

  return {
    x: node.x,
    y: node.y,
    width: node.width,
    height: node.height,
  };
}

// ========================================
// NODE CENTER
// ========================================

export function getDataStructureNodeCenter(
  node: DataStructureNode
): DiagramPoint {
  const bounds =
    getDataStructureNodeBounds(node);

  return {
    x: bounds.x + bounds.width / 2,
    y: bounds.y + bounds.height / 2,
  };
}

// ========================================
// INDIVIDUAL CELL GEOMETRY
// ========================================

export function getDataStructureCellGeometries(
  node: DataStructureNode
): DataStructureCellGeometry[] {
  const bounds =
    getDataStructureNodeBounds(node);

  if (node.cells.length === 0) {
    return [];
  }

  const cellWidth =
    bounds.width / node.cells.length;

  return node.cells.map((cell, index) => {
    const x =
      bounds.x + index * cellWidth;

    return {
      cell,
      x,
      y: bounds.y,
      width: cellWidth,
      height: bounds.height,

      center: {
        x: x + cellWidth / 2,
        y: bounds.y + bounds.height / 2,
      },
    };
  });
}

// ========================================
// FIND INDIVIDUAL CELL
// ========================================

export function getDataStructureCellGeometry(
  node: DataStructureNode,
  cellId: string
): DataStructureCellGeometry {
  const geometry =
    getDataStructureCellGeometries(node)
      .find(
        (item) => item.cell.id === cellId
      );

  if (!geometry) {
    throw new Error(
      `Cell "${cellId}" not found ` +
      `in node "${node.id}".`
    );
  }

  return geometry;
}

// ========================================
// BUILD NODE LOOKUP TABLE
// ========================================

export function createDataStructureNodeMap(
  nodes: DataStructureNode[]
): Map<string, DataStructureNode> {
  const nodeMap =
    new Map<string, DataStructureNode>();

  for (const node of nodes) {
    if (!node.id.trim()) {
      throw new Error(
        "Data structure node ID is required."
      );
    }

    if (nodeMap.has(node.id)) {
      throw new Error(
        `Duplicate node ID: ${node.id}`
      );
    }

    getDataStructureNodeBounds(node);

    const cellIds = new Set<string>();

    for (const cell of node.cells) {
      if (
        !cell.id.trim() ||
        cellIds.has(cell.id)
      ) {
        throw new Error(
          `Invalid or duplicate cell ID ` +
          `in node "${node.id}".`
        );
      }

      cellIds.add(cell.id);
    }

    if (
      node.shape === "circle" &&
      (
        node.width !== node.height ||
        node.cells.length > 1
      )
    ) {
      throw new Error(
        `Circular node "${node.id}" must ` +
        `have equal width and height ` +
        `and at most one cell.`
      );
    }

    nodeMap.set(node.id, node);
  }

  return nodeMap;
}

// ========================================
// RESOLVE CONNECTION PORT
// ========================================

export function resolveDataStructurePort(
  port: DataStructurePort,
  nodes: Map<string, DataStructureNode>
): DiagramPoint {
  const node = nodes.get(port.nodeId);

  if (!node) {
    throw new Error(
      `Data structure node not found: ` +
      port.nodeId
    );
  }

  const bounds = port.cellId
    ? getDataStructureCellGeometry(
        node,
        port.cellId
      )
    : getDataStructureNodeBounds(node);

  const centerX =
    bounds.x + bounds.width / 2;

  const centerY =
    bounds.y + bounds.height / 2;

  switch (port.side) {
    case "top":
      return {
        x: centerX,
        y: bounds.y,
      };

    case "bottom":
      return {
        x: centerX,
        y: bounds.y + bounds.height,
      };

    case "left":
      return {
        x: bounds.x,
        y: centerY,
      };

    case "right":
      return {
        x: bounds.x + bounds.width,
        y: centerY,
      };

    case "center":
      return {
        x: centerX,
        y: centerY,
      };

    default:
      throw new Error(
        "Invalid data structure port side."
      );
  }
}

// ========================================
// REMOVE DUPLICATE ROUTING POINTS
// ========================================

export function normalizeDataStructurePoints(
  points: DiagramPoint[]
): DiagramPoint[] {
  const validated = points.map(
    validateDataStructurePoint
  );

  return validated.filter(
    (point, index) => {
      if (index === 0) return true;

      const previous =
        validated[index - 1];

      return (
        point.x !== previous.x ||
        point.y !== previous.y
      );
    }
  );
}

// ========================================
// RESOLVE EDGE CONNECTIONS
// ========================================

export function resolveDataStructureEdge(
  edge: DataStructureEdge,
  nodes: Map<string, DataStructureNode>
): DiagramPoint[] {
  const start = resolveDataStructurePort(
    edge.from,
    nodes
  );

  const end = resolveDataStructurePort(
    edge.to,
    nodes
  );

  const points =
    normalizeDataStructurePoints([
      start,
      ...(edge.points ?? []),
      end,
    ]);

  if (points.length < 2) {
    throw new Error(
      `Edge "${edge.id}" requires ` +
      `at least two distinct points.`
    );
  }

  return points;
}

// ========================================
// RESOLVE EXTERNAL POINTER
// ========================================

export function resolveDataStructurePointer(
  pointer: DataStructurePointer,
  nodes: Map<string, DataStructureNode>
): DiagramPoint[] {
  const target =
    resolveDataStructurePort(
      pointer.target,
      nodes
    );

  const points =
    normalizeDataStructurePoints([
      {
        x: pointer.x,
        y: pointer.y,
      },
      ...(pointer.points ?? []),
      target,
    ]);

  if (points.length < 2) {
    throw new Error(
      `Pointer "${pointer.id}" requires ` +
      `at least two distinct points.`
    );
  }

  return points;
}

// ========================================
// EDGE LABEL POSITION
// ========================================

export function getDataStructureEdgeLabelPosition(
  points: DiagramPoint[],
  offset = 12
): DiagramPoint {
  const normalized =
    normalizeDataStructurePoints(points);

  if (normalized.length < 2) {
    throw new Error(
      "An edge label requires a valid path."
    );
  }

  if (!Number.isFinite(offset)) {
    throw new Error(
      "Invalid edge label offset."
    );
  }

  let longestLength = 0;

  let position: DiagramPoint = {
    x: normalized[0].x,
    y: normalized[0].y,
  };

  for (
    let index = 1;
    index < normalized.length;
    index++
  ) {
    const start = normalized[index - 1];
    const end = normalized[index];

    const dx = end.x - start.x;
    const dy = end.y - start.y;

    const length = Math.hypot(dx, dy);

    if (length > longestLength) {
      longestLength = length;

      const midpointX =
        (start.x + end.x) / 2;

      const midpointY =
        (start.y + end.y) / 2;

      let normalX = dy / length;
      let normalY = -dx / length;

      // Prefer labels above horizontal edges
      // and to the right of vertical edges.

      if (
        normalY > 0 ||
        (normalY === 0 && normalX < 0)
      ) {
        normalX = -normalX;
        normalY = -normalY;
      }

      position = {
        x: midpointX + normalX * offset,
        y: midpointY + normalY * offset,
      };
    }
  }

  return position;
}

// ========================================
// SVG POLYLINE PATH
// ========================================

export function createDataStructurePolyline(
  points: DiagramPoint[]
): string {
  return normalizeDataStructurePoints(
    points
  )
    .map(
      (point) => `${point.x},${point.y}`
    )
    .join(" ");
}

// ========================================
// SVG EDGE PATH
// ========================================

export function createDataStructureEdgePath(
  points: DiagramPoint[],
  curved = false
): string {
  const normalized =
    normalizeDataStructurePoints(points);

  if (normalized.length < 2) {
    throw new Error(
      "An edge path requires at least " +
      "two distinct points."
    );
  }

  const start = normalized[0];

  let path = `M ${start.x} ${start.y}`;

  if (
    !curved ||
    normalized.length === 2
  ) {
    for (
      let index = 1;
      index < normalized.length;
      index++
    ) {
      const point = normalized[index];

      path += ` L ${point.x} ${point.y}`;
    }

    return path;
  }

  // Smooth intermediate routing points
  // using quadratic Bezier curves.

  for (
    let index = 1;
    index < normalized.length - 1;
    index++
  ) {
    const current = normalized[index];
    const next = normalized[index + 1];

    const midpointX =
      (current.x + next.x) / 2;

    const midpointY =
      (current.y + next.y) / 2;

    path +=
      ` Q ${current.x} ${current.y}` +
      ` ${midpointX} ${midpointY}`;
  }

  const end =
    normalized[normalized.length - 1];

  path += ` L ${end.x} ${end.y}`;

  return path;
}
