import type {
  DataStructureDiagram,
  DataStructureNode,
  DataStructureEdge,
  DataStructurePointer,
} from "../types/academicDiagram";

import {
  isSupportedDiagramColor,
} from "./academicDiagramValidationConfig";

import {
  type DiagramRecord,
  type DiagramValidationContext,
  addValidationIssue,
  hasValidationErrors,
  validateObject,
  validateString,
  validateIdentifier,
  validateNumber,
  validateBoolean,
  validateArray,
  validateEnum,
  validateOptionalColor,
  validateCoordinate,
  validateCanvasDimensions,
  collectUniqueIds,
  validateRequiredProperties,
  validateAllowedProperties,
} from "./academicDiagramValidationUtils";

import {
  createDataStructureNodeMap,
  resolveDataStructureEdge,
  resolveDataStructurePointer,
} from "./dataStructureGeometryService";

// ========================================
// SUPPORTED DATA STRUCTURE CATEGORIES
// ========================================

const DATA_STRUCTURE_KINDS = [
  "array",
  "matrix",
  "singly-linked-list",
  "doubly-linked-list",
  "circular-linked-list",
  "stack",
  "queue",
  "circular-queue",
  "deque",
  "priority-queue",
  "binary-tree",
  "binary-search-tree",
  "avl-tree",
  "b-tree",
  "b-plus-tree",
  "min-heap",
  "max-heap",
  "graph",
  "hash-table",
  "memory-layout",
  "custom",
] as const;

const NODE_SHAPES = [
  "rectangle",
  "rounded",
  "circle",
  "record",
] as const;

const CELL_ROLES = [
  "value",
  "pointer",
  "key",
  "index",
  "empty",
  "null",
] as const;

const PORT_SIDES = [
  "top",
  "bottom",
  "left",
  "right",
  "center",
] as const;

const EDGE_DIRECTIONS = [
  "none",
  "forward",
  "backward",
  "both",
] as const;

const EDGE_STYLES = [
  "solid",
  "dashed",
  "curved",
] as const;

const ANNOTATION_ALIGNMENTS = [
  "start",
  "middle",
  "end",
] as const;

// ========================================
// COMPLEXITY LIMITS
// ========================================

const LIMITS = {
  nodes: 200,
  edges: 400,
  pointers: 100,
  groups: 100,
  annotations: 200,
  legendItems: 30,
  cellsPerNode: 100,
  totalCells: 3000,
  pointsPerConnection: 100,
  labelLength: 500,
  cellValueLength: 500,
} as const;

// ========================================
// VALIDATION ENVIRONMENT
// ========================================

interface DataStructureValidationEnvironment {
  context: DiagramValidationContext;
  width: number;
  height: number;
  nodeCells: Map<string, Set<string>>;
  totalCells: number;
}

// ========================================
// COMMON OBJECT VALIDATION
// ========================================

function validateFields(
  value: unknown,
  required: readonly string[],
  optional: readonly string[],
  path: string,
  context: DiagramValidationContext
): value is DiagramRecord {
  if (!validateObject(value, path, context)) {
    return false;
  }

  validateRequiredProperties(
    value,
    required,
    path,
    context
  );

  validateAllowedProperties(
    value,
    [...required, ...optional],
    path,
    context
  );

  return true;
}

// ========================================
// OPTIONAL TEXT VALIDATION
// ========================================

function validateOptionalText(
  value: unknown,
  path: string,
  context: DiagramValidationContext
): void {
  if (value !== undefined) {
    validateString(
      value,
      path,
      context,
      LIMITS.labelLength,
      true
    );
  }
}

// ========================================
// POSITION AND CANVAS VALIDATION
// ========================================

function validatePosition(
  object: DiagramRecord,
  path: string,
  environment: DataStructureValidationEnvironment
): void {
  const { context, width, height } =
    environment;

  const validX = validateCoordinate(
    object.x,
    `${path}.x`,
    context
  );

  const validY = validateCoordinate(
    object.y,
    `${path}.y`,
    context
  );

  if (
    validX &&
    validY &&
    typeof object.x === "number" &&
    typeof object.y === "number" &&
    (
      object.x < 0 ||
      object.x > width ||
      object.y < 0 ||
      object.y > height
    )
  ) {
    addValidationIssue(
      context,
      "OUTSIDE_CANVAS",
      path,
      "The position is outside the diagram canvas.",
      "warning"
    );
  }
}

// ========================================
// RECTANGULAR BOUNDARIES
// ========================================

function validateBounds(
  object: DiagramRecord,
  path: string,
  environment: DataStructureValidationEnvironment
): void {
  const { context, width, height } =
    environment;

  validatePosition(
    object,
    path,
    environment
  );

  validateNumber(
    object.width,
    `${path}.width`,
    context,
    1,
    5000
  );

  validateNumber(
    object.height,
    `${path}.height`,
    context,
    1,
    5000
  );

  if (
    typeof object.x === "number" &&
    typeof object.y === "number" &&
    typeof object.width === "number" &&
    typeof object.height === "number" &&
    (
      object.x + object.width > width ||
      object.y + object.height > height
    )
  ) {
    addValidationIssue(
      context,
      "OUTSIDE_CANVAS",
      path,
      "The element extends outside the canvas.",
      "warning"
    );
  }
}

// ========================================
// DATA STRUCTURE CELL VALIDATION
// ========================================

function validateCell(
  value: unknown,
  path: string,
  context: DiagramValidationContext
): void {
  if (
    !validateFields(
      value,
      ["id", "value"],
      [
        "label",
        "index",
        "address",
        "color",
        "role",
      ],
      path,
      context
    )
  ) {
    return;
  }

  validateIdentifier(
    value.id,
    `${path}.id`,
    context
  );

  // Empty strings are valid for empty cells,
  // pointer cells and NULL references.

  validateString(
    value.value,
    `${path}.value`,
    context,
    LIMITS.cellValueLength,
    true
  );

  validateOptionalText(
    value.label,
    `${path}.label`,
    context
  );

  validateOptionalText(
    value.index,
    `${path}.index`,
    context
  );

  validateOptionalText(
    value.address,
    `${path}.address`,
    context
  );

  validateOptionalColor(
    value.color,
    `${path}.color`,
    context
  );

  if (value.role !== undefined) {
    validateEnum(
      value.role,
      CELL_ROLES,
      `${path}.role`,
      context
    );
  }
}

// ========================================
// NODE VALIDATION
// ========================================

function validateNode(
  value: unknown,
  path: string,
  environment: DataStructureValidationEnvironment
): void {
  const { context } = environment;

  if (
    !validateFields(
      value,
      [
        "id",
        "x",
        "y",
        "width",
        "height",
        "shape",
        "cells",
      ],
      [
        "label",
        "color",
        "highlighted",
      ],
      path,
      context
    )
  ) {
    return;
  }

  validateIdentifier(
    value.id,
    `${path}.id`,
    context
  );

  validateBounds(
    value,
    path,
    environment
  );

  validateEnum(
    value.shape,
    NODE_SHAPES,
    `${path}.shape`,
    context
  );

  validateOptionalText(
    value.label,
    `${path}.label`,
    context
  );

  validateOptionalColor(
    value.color,
    `${path}.color`,
    context
  );

  if (value.highlighted !== undefined) {
    validateBoolean(
      value.highlighted,
      `${path}.highlighted`,
      context
    );
  }

  if (
    !validateArray(
      value.cells,
      `${path}.cells`,
      context,
      LIMITS.cellsPerNode
    )
  ) {
    return;
  }

  environment.totalCells +=
    value.cells.length;

  // Cell IDs are unique within each node.

  const cellIds = collectUniqueIds(
    value.cells,
    `${path}.cells`,
    context
  );

  value.cells.forEach(
    (cell, index) => {
      validateCell(
        cell,
        `${path}.cells[${index}]`,
        context
      );
    }
  );

  if (typeof value.id === "string") {
    environment.nodeCells.set(
      value.id,
      cellIds
    );
  }

  // Match existing circular-node geometry.

  if (value.shape === "circle") {
    if (value.width !== value.height) {
      addValidationIssue(
        context,
        "INVALID_DIMENSIONS",
        path,
        "Circular nodes require equal width and height."
      );
    }

    if (value.cells.length > 1) {
      addValidationIssue(
        context,
        "INVALID_PROPERTY",
        `${path}.cells`,
        "Circular nodes support at most one cell."
      );
    }
  }
}

// ========================================
// NODE AND CELL PORT VALIDATION
// ========================================

function validatePort(
  value: unknown,
  path: string,
  environment: DataStructureValidationEnvironment
): void {
  const { context, nodeCells } =
    environment;

  if (
    !validateFields(
      value,
      ["nodeId", "side"],
      ["cellId"],
      path,
      context
    )
  ) {
    return;
  }

  validateEnum(
    value.side,
    PORT_SIDES,
    `${path}.side`,
    context
  );

  if (
    !validateIdentifier(
      value.nodeId,
      `${path}.nodeId`,
      context
    )
  ) {
    return;
  }

  const cells = nodeCells.get(
    value.nodeId
  );

  if (!cells) {
    addValidationIssue(
      context,
      "INVALID_REFERENCE",
      `${path}.nodeId`,
      `Node "${value.nodeId}" does not exist.`
    );

    return;
  }

  if (value.cellId !== undefined) {
    if (
      validateIdentifier(
        value.cellId,
        `${path}.cellId`,
        context
      ) &&
      !cells.has(value.cellId)
    ) {
      addValidationIssue(
        context,
        "INVALID_REFERENCE",
        `${path}.cellId`,
        `Cell "${value.cellId}" does not exist in node "${value.nodeId}".`
      );
    }
  }
}

// ========================================
// CONNECTION ROUTING POINTS
// ========================================

function validateRoutingPoints(
  value: unknown,
  path: string,
  environment: DataStructureValidationEnvironment
): void {
  const { context } = environment;

  if (value === undefined) {
    return;
  }

  if (
    !validateArray(
      value,
      path,
      context,
      LIMITS.pointsPerConnection
    )
  ) {
    return;
  }

  value.forEach((point, index) => {
    const pointPath =
      `${path}[${index}]`;

    if (
      validateFields(
        point,
        ["x", "y"],
        [],
        pointPath,
        context
      )
    ) {
      validatePosition(
        point,
        pointPath,
        environment
      );
    }
  });
}

// ========================================
// EDGE VALIDATION
// ========================================

function validateEdge(
  value: unknown,
  path: string,
  environment: DataStructureValidationEnvironment
): void {
  const { context } = environment;

  if (
    !validateFields(
      value,
      [
        "id",
        "from",
        "to",
        "direction",
      ],
      [
        "points",
        "label",
        "weight",
        "style",
        "color",
      ],
      path,
      context
    )
  ) {
    return;
  }

  validateIdentifier(
    value.id,
    `${path}.id`,
    context
  );

  validatePort(
    value.from,
    `${path}.from`,
    environment
  );

  validatePort(
    value.to,
    `${path}.to`,
    environment
  );

  validateEnum(
    value.direction,
    EDGE_DIRECTIONS,
    `${path}.direction`,
    context
  );

  if (value.style !== undefined) {
    validateEnum(
      value.style,
      EDGE_STYLES,
      `${path}.style`,
      context
    );
  }

  validateOptionalText(
    value.label,
    `${path}.label`,
    context
  );

  validateOptionalText(
    value.weight,
    `${path}.weight`,
    context
  );

  validateOptionalColor(
    value.color,
    `${path}.color`,
    context
  );

  validateRoutingPoints(
    value.points,
    `${path}.points`,
    environment
  );
}

// ========================================
// EXTERNAL POINTER VALIDATION
// ========================================

function validatePointer(
  value: unknown,
  path: string,
  environment: DataStructureValidationEnvironment
): void {
  const { context } = environment;

  if (
    !validateFields(
      value,
      [
        "id",
        "label",
        "x",
        "y",
        "target",
      ],
      ["points", "color"],
      path,
      context
    )
  ) {
    return;
  }

  validateIdentifier(
    value.id,
    `${path}.id`,
    context
  );

  validateString(
    value.label,
    `${path}.label`,
    context,
    LIMITS.labelLength
  );

  validatePosition(
    value,
    path,
    environment
  );

  validatePort(
    value.target,
    `${path}.target`,
    environment
  );

  validateRoutingPoints(
    value.points,
    `${path}.points`,
    environment
  );

  validateOptionalColor(
    value.color,
    `${path}.color`,
    context
  );
}

// ========================================
// GROUP VALIDATION
// ========================================

function validateGroup(
  value: unknown,
  path: string,
  environment: DataStructureValidationEnvironment
): void {
  const { context } = environment;

  if (
    !validateFields(
      value,
      [
        "id",
        "label",
        "x",
        "y",
        "width",
        "height",
      ],
      ["color"],
      path,
      context
    )
  ) {
    return;
  }

  validateIdentifier(
    value.id,
    `${path}.id`,
    context
  );

  validateString(
    value.label,
    `${path}.label`,
    context,
    LIMITS.labelLength
  );

  validateBounds(
    value,
    path,
    environment
  );

  validateOptionalColor(
    value.color,
    `${path}.color`,
    context
  );
}

// ========================================
// ANNOTATION VALIDATION
// ========================================

function validateAnnotation(
  value: unknown,
  path: string,
  environment: DataStructureValidationEnvironment
): void {
  const { context } = environment;

  if (
    !validateFields(
      value,
      ["id", "text", "x", "y"],
      ["align"],
      path,
      context
    )
  ) {
    return;
  }

  validateIdentifier(
    value.id,
    `${path}.id`,
    context
  );

  validateString(
    value.text,
    `${path}.text`,
    context,
    LIMITS.labelLength
  );

  validatePosition(
    value,
    path,
    environment
  );

  if (value.align !== undefined) {
    validateEnum(
      value.align,
      ANNOTATION_ALIGNMENTS,
      `${path}.align`,
      context
    );
  }
}

// ========================================
// LEGEND VALIDATION
// ========================================

function validateLegend(
  value: unknown,
  path: string,
  context: DiagramValidationContext
): void {
  if (value === undefined) {
    return;
  }

  if (
    !validateArray(
      value,
      path,
      context,
      LIMITS.legendItems
    )
  ) {
    return;
  }

  value.forEach((item, index) => {
    const itemPath =
      `${path}[${index}]`;

    if (
      !validateFields(
        item,
        ["label", "color"],
        [],
        itemPath,
        context
      )
    ) {
      return;
    }

    validateString(
      item.label,
      `${itemPath}.label`,
      context,
      LIMITS.labelLength
    );

    if (
      !isSupportedDiagramColor(
        item.color
      )
    ) {
      addValidationIssue(
        context,
        "INVALID_ENUM",
        `${itemPath}.color`,
        "Unsupported legend color."
      );
    }
  });
}

// ========================================
// COLLECTION VALIDATION
// ========================================

function validateCollection(
  value: unknown,
  path: string,
  maximumLength: number,
  environment: DataStructureValidationEnvironment,
  validator: (
    item: unknown,
    itemPath: string,
    environment: DataStructureValidationEnvironment
  ) => void
): void {
  const { context } = environment;

  if (
    !validateArray(
      value,
      path,
      context,
      maximumLength
    )
  ) {
    return;
  }

  collectUniqueIds(
    value,
    path,
    context
  );

  value.forEach((item, index) => {
    validator(
      item,
      `${path}[${index}]`,
      environment
    );
  });
}

// ========================================
// RENDERER GEOMETRY COMPATIBILITY
// ========================================

function validateResolvedGeometry(
  diagram: DataStructureDiagram,
  path: string,
  context: DiagramValidationContext
): void {
  let nodes: Map<
    string,
    DataStructureNode
  >;

  try {
    nodes = createDataStructureNodeMap(
      diagram.nodes
    );
  } catch (error) {
    addValidationIssue(
      context,
      "INVALID_PROPERTY",
      `${path}.nodes`,
      error instanceof Error
        ? error.message
        : "Invalid node geometry."
    );

    return;
  }

  diagram.edges.forEach(
    (
      edge: DataStructureEdge,
      index
    ) => {
      try {
        resolveDataStructureEdge(
          edge,
          nodes
        );
      } catch (error) {
        addValidationIssue(
          context,
          "INVALID_CONNECTION",
          `${path}.edges[${index}]`,
          error instanceof Error
            ? error.message
            : "Invalid edge geometry."
        );
      }
    }
  );

  diagram.pointers.forEach(
    (
      pointer: DataStructurePointer,
      index
    ) => {
      try {
        resolveDataStructurePointer(
          pointer,
          nodes
        );
      } catch (error) {
        addValidationIssue(
          context,
          "INVALID_CONNECTION",
          `${path}.pointers[${index}]`,
          error instanceof Error
            ? error.message
            : "Invalid pointer geometry."
        );
      }
    }
  );
}

// ========================================
// COMPLETE DATA STRUCTURE VALIDATOR
// ========================================

export function validateDataStructureDiagram(
  input: unknown,
  context: DiagramValidationContext,
  path = "$"
): input is DataStructureDiagram {
  if (
    !validateFields(
      input,
      [
        "version",
        "type",
        "kind",
        "title",
        "width",
        "height",
        "nodes",
        "edges",
        "pointers",
        "groups",
        "annotations",
      ],
      ["legend"],
      path,
      context
    )
  ) {
    return false;
  }

  if (input.version !== 1) {
    addValidationIssue(
      context,
      "INVALID_VERSION",
      `${path}.version`,
      "Only diagram version 1 is supported."
    );
  }

  if (input.type !== "data-structure") {
    addValidationIssue(
      context,
      "UNSUPPORTED_TYPE",
      `${path}.type`,
      "Expected a data structure diagram."
    );
  }

  validateEnum(
    input.kind,
    DATA_STRUCTURE_KINDS,
    `${path}.kind`,
    context
  );

  validateString(
    input.title,
    `${path}.title`,
    context,
    300
  );

  validateCanvasDimensions(
    input.width,
    input.height,
    path,
    context,
    1,
    1,
    5000,
    5000
  );

  const environment:
    DataStructureValidationEnvironment = {
      context,

      width:
        typeof input.width === "number"
          ? input.width
          : 0,

      height:
        typeof input.height === "number"
          ? input.height
          : 0,

      nodeCells: new Map(),

      totalCells: 0,
    };

  // Nodes must be validated before
  // connections and external pointers.

  validateCollection(
    input.nodes,
    `${path}.nodes`,
    LIMITS.nodes,
    environment,
    validateNode
  );

  if (
    environment.totalCells >
    LIMITS.totalCells
  ) {
    addValidationIssue(
      context,
      "LIMIT_EXCEEDED",
      `${path}.nodes`,
      `A diagram supports at most ${LIMITS.totalCells} cells.`
    );
  }

  validateCollection(
    input.edges,
    `${path}.edges`,
    LIMITS.edges,
    environment,
    validateEdge
  );

  validateCollection(
    input.pointers,
    `${path}.pointers`,
    LIMITS.pointers,
    environment,
    validatePointer
  );

  validateCollection(
    input.groups,
    `${path}.groups`,
    LIMITS.groups,
    environment,
    validateGroup
  );

  validateCollection(
    input.annotations,
    `${path}.annotations`,
    LIMITS.annotations,
    environment,
    validateAnnotation
  );

  validateLegend(
    input.legend,
    `${path}.legend`,
    context
  );

  if (
    Array.isArray(input.nodes) &&
    input.nodes.length === 0
  ) {
    addValidationIssue(
      context,
      "EMPTY_DIAGRAM",
      `${path}.nodes`,
      "The data structure diagram contains no nodes.",
      "warning"
    );
  }

  // Only resolve geometry after all
  // structural checks have succeeded.

  if (!hasValidationErrors(context)) {
    validateResolvedGeometry(
      input as unknown as DataStructureDiagram,
      path,
      context
    );
  }

  return !hasValidationErrors(context);
}