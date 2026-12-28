
import {
  addValidationIssue,
  hasValidationErrors,
  validateEnum,
  validateNumber,
} from "./academicDiagramValidationUtils";

import type {
  DiagramValidationContext,
} from "./academicDiagramValidationUtils";

import {
  createElectricalValidationHelpers,
  validateElectricalDiagramRoot,
} from "./electricalDiagramValidationUtils";

import type {
  LogicGateType,
} from "../types/academicDiagram";

// ========================================
// SUPPORTED LOGIC GATES
// ========================================

export const SUPPORTED_LOGIC_GATES:
  readonly LogicGateType[] = [
    "AND",
    "OR",
    "NOT",
    "NAND",
    "NOR",
    "XOR",
    "XNOR",
    "BUFFER",
  ];

// ========================================
// CATEGORY LIMITS
// ========================================

export const LOGIC_VALIDATION_LIMITS = {
  maximumCanvasSize: 5000,
  maximumGates: 150,
  maximumWires: 300,
  maximumTotalWirePoints: 10000,
  maximumGateInputs: 8,
} as const;

// ========================================
// MAIN LOGIC VALIDATOR
// ========================================

// Call after universal structural inspection.

export function validateLogicDiagram(
  input: unknown,
  context: DiagramValidationContext
): boolean {
  const config = LOGIC_VALIDATION_LIMITS;

  const diagram = validateElectricalDiagramRoot(
    input,
    "logic",
    [
      "gates",
      "terminals",
      "wires",
      "junctions",
      "annotations",
    ],
    context,
    config.maximumCanvasSize
  );

  if (!diagram) {
    return false;
  }

  const helpers =
    createElectricalValidationHelpers(
      context,
      diagram.width as number,
      diagram.height as number
    );

  let gateCount = 0;
  let totalWirePoints = 0;

  // ======================================
  // LOGIC GATES
  // ======================================

  helpers.visitArray(
    diagram.gates,
    "$.gates",
    config.maximumGates,
    1,
    (gate, path) => {
      gateCount++;

      helpers.fields(
        gate,
        [
          "id",
          "type",
          "x",
          "y",
          "width",
          "height",
          "inputCount",
        ],
        ["label"],
        path
      );

      helpers.identifier(
        gate.id,
        `${path}.id`
      );

      helpers.label(
        gate.label,
        `${path}.label`,
        true
      );

      helpers.rectangle(gate, path);

      const validType = validateEnum(
        gate.type,
        SUPPORTED_LOGIC_GATES,
        `${path}.type`,
        context
      );

      if (!validType) {
        return;
      }

      const unary =
        gate.type === "NOT" ||
        gate.type === "BUFFER";

      validateNumber(
        gate.inputCount,
        `${path}.inputCount`,
        context,
        unary ? 1 : 2,
        unary ? 1 : config.maximumGateInputs,
        true
      );

      if (
        typeof gate.y === "number" &&
        typeof gate.height === "number" &&
        gate.y + gate.height + 17 >
          (diagram.height as number)
      ) {
        addValidationIssue(
          context,
          "OUTSIDE_CANVAS",
          `${path}.label`,
          "Logic gate label may be clipped.",
          "warning"
        );
      }
    }
  );

  // ======================================
  // LOGIC WIRES
  // ======================================

  helpers.visitArray(
    diagram.wires,
    "$.wires",
    config.maximumWires,
    0,
    (wire, path) => {
      helpers.fields(
        wire,
        ["id", "points"],
        ["label"],
        path
      );

      helpers.identifier(
        wire.id, `${path}.id`
      );

      helpers.label(
        wire.label,
        `${path}.label`,
        true
      );

      const points = helpers.wirePoints(
        wire.points,
        `${path}.points`,
        2
      );

      totalWirePoints += points.length;

      helpers.validateWireGeometry(
        points,
        `${path}.points`
      );
    }
  );

  // ======================================
  // TERMINALS AND ANNOTATIONS
  // ======================================

  helpers.terminals(
    diagram.terminals,
    ["input", "output"]
  );

  helpers.junctions(diagram.junctions);

  helpers.annotations(diagram.annotations);

  // ======================================
  // GLOBAL LIMITS
  // ======================================

  if (
    totalWirePoints >
    config.maximumTotalWirePoints
  ) {
    addValidationIssue(
      context,
      "LIMIT_EXCEEDED",
      "$.wires",
      "Total logic wire point limit exceeded."
    );
  }

  if (gateCount === 0) {
    addValidationIssue(
      context,
      "EMPTY_DIAGRAM",
      "$.gates",
      "Logic diagram requires at least one gate."
    );
  }

  return !hasValidationErrors(context);
}
