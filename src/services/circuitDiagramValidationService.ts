
import {
  addValidationIssue,
  hasValidationErrors,
  validateObject,
  validateIdentifier,
  validateNumber,
  validateEnum,
} from "./academicDiagramValidationUtils";

import type {
  DiagramValidationContext,
} from "./academicDiagramValidationUtils";

import {
  createElectricalValidationHelpers,
  validateElectricalDiagramRoot,
} from "./electricalDiagramValidationUtils";

import {
  getSupportedCircuitComponents,
  getCircuitSymbol,
  getCircuitPinPosition,
  transformCircuitPoint,
} from "./circuitSymbolService";

import type {
  CircuitComponent,
  CircuitRotation,
  DiagramPoint,
} from "../types/academicDiagram";

// ========================================
// CIRCUIT VALIDATION LIMITS
// ========================================

export const CIRCUIT_VALIDATION_LIMITS = {
  maximumCanvasSize: 2400,
  maximumComponents: 100,
  maximumWires: 250,
  maximumTotalWirePoints: 10000,
  minimumScale: 0.1,
  maximumScale: 5,
} as const;

// ========================================
// MAIN CIRCUIT VALIDATOR
// ========================================

// Call after universal structural inspection.

export function validateCircuitDiagram(
  input: unknown,
  context: DiagramValidationContext
): boolean {
  const config = CIRCUIT_VALIDATION_LIMITS;

  const diagram = validateElectricalDiagramRoot(
    input,
    "circuit",
    [
      "components",
      "wires",
      "junctions",
      "terminals",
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

  const components =
    new Map<string, CircuitComponent>();

  const supportedTypes =
    getSupportedCircuitComponents();

  let totalWirePoints = 0;

  // ======================================
  // COMPONENT VALIDATION
  // ======================================

  helpers.visitArray(
    diagram.components,
    "$.components",
    config.maximumComponents,
    1,
    (component, path) => {
      helpers.fields(
        component,
        [
          "id",
          "type",
          "x",
          "y",
          "rotation",
        ],
        [
          "label",
          "value",
          "scale",
        ],
        path
      );

      const validId = helpers.identifier(
        component.id,
        `${path}.id`
      );

      const type = component.type;

      const validType = validateEnum(
        type,
        supportedTypes,
        `${path}.type`,
        context
      );

      const position = helpers.position(
        component,
        path
      );

      helpers.label(
        component.label,
        `${path}.label`,
        true
      );

      helpers.label(
        component.value,
        `${path}.value`,
        true
      );

      // Validate rotation without coercion.

      const rotation = component.rotation;

      const validRotation =
        rotation === 0 ||
        rotation === 90 ||
        rotation === 180 ||
        rotation === 270;

      if (!validRotation) {
        addValidationIssue(
          context,
          "INVALID_ENUM",
          `${path}.rotation`,
          "Rotation must be 0, 90, 180 or 270."
        );
      }

      const scale =
        component.scale === undefined
          ? 1
          : component.scale;

      const validScale = validateNumber(
        scale,
        `${path}.scale`,
        context,
        config.minimumScale,
        config.maximumScale
      );

      if (
        !validId ||
        typeof component.id !== "string" ||
        !validType ||
        !position ||
        !validRotation ||
        !validScale
      ) {
        return;
      }

      // Construct a validated component for
      // symbol and pin geometry calculations.

      const resolved: CircuitComponent = {
        id: component.id,
        type,
        x: position.x,
        y: position.y,
        rotation: rotation as CircuitRotation,
        scale,
      };

      components.set(
        resolved.id,
        resolved
      );

      // ==================================
      // TRANSFORMED SYMBOL BOUNDARIES
      // ==================================

      const symbol = getCircuitSymbol(type);

      const halfWidth = symbol.width / 2;
      const halfHeight = symbol.height / 2;

      const corners = [
        { x: -halfWidth, y: -halfHeight },
        { x: halfWidth, y: -halfHeight },
        { x: halfWidth, y: halfHeight },
        { x: -halfWidth, y: halfHeight },
      ].map((point) =>
        transformCircuitPoint(
          resolved,
          point
        )
      );

      const minimumX = Math.min(
        ...corners.map((point) => point.x)
      );

      const maximumX = Math.max(
        ...corners.map((point) => point.x)
      );

      const minimumY = Math.min(
        ...corners.map((point) => point.y)
      );

      const maximumY = Math.max(
        ...corners.map((point) => point.y)
      );

      helpers.bounds(
        minimumX,
        minimumY,
        maximumX - minimumX,
        maximumY - minimumY,
        path
      );
    }
  );

  // ======================================
  // COMPONENT PIN REFERENCE VALIDATION
  // ======================================

  function resolvePinReference(
    value: unknown,
    path: string
  ): DiagramPoint | null {
    if (!validateObject(
      value, path, context
    )) {
      return null;
    }

    helpers.fields(
      value,
      ["componentId", "pinId"],
      [],
      path
    );

    const componentId = value.componentId;
    const pinId = value.pinId;

    const validComponentId =
      validateIdentifier(
        componentId,
        `${path}.componentId`,
        context
      );

    const validPinId =
      validateIdentifier(
        pinId,
        `${path}.pinId`,
        context
      );

    if (!validComponentId || !validPinId) {
      return null;
    }

    const component =
      components.get(componentId);

    if (!component) {
      addValidationIssue(
        context,
        "INVALID_REFERENCE",
        `${path}.componentId`,
        `Circuit component not found: ${componentId}.`
      );

      return null;
    }

    const symbol =
      getCircuitSymbol(component.type);

    const pinExists = symbol.pins.some(
      (pin) => pin.id === pinId
    );

    if (!pinExists) {
      addValidationIssue(
        context,
        "INVALID_REFERENCE",
        `${path}.pinId`,
        `Pin "${pinId}" does not exist on component "${componentId}".`
      );

      return null;
    }

    const point = getCircuitPinPosition(
      component,
      pinId
    );

    helpers.bounds(
      point.x,
      point.y,
      0,
      0,
      path
    );

    return point;
  }

  // ======================================
  // ELECTRICAL WIRE VALIDATION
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
        ["from", "to", "label"],
        path
      );

      helpers.identifier(
        wire.id,
        `${path}.id`
      );

      helpers.label(
        wire.label,
        `${path}.label`,
        true
      );

      const resolvedPoints: DiagramPoint[] = [];

      // Starting component pin.

      if (wire.from !== undefined) {
        const start = resolvePinReference(
          wire.from,
          `${path}.from`
        );

        if (start) {
          resolvedPoints.push(start);
        }
      }

      // Intermediate routing coordinates.
      // Empty arrays are valid when pins
      // supply both endpoints.

      const intermediatePoints =
        helpers.wirePoints(
          wire.points,
          `${path}.points`,
          0
        );

      resolvedPoints.push(
        ...intermediatePoints
      );

      // Ending component pin.

      if (wire.to !== undefined) {
        const end = resolvePinReference(
          wire.to,
          `${path}.to`
        );

        if (end) {
          resolvedPoints.push(end);
        }
      }

      totalWirePoints +=
        resolvedPoints.length;

      helpers.validateWireGeometry(
        resolvedPoints,
        path
      );
    }
  );

  // ======================================
  // TERMINALS AND JUNCTIONS
  // ======================================

  helpers.terminals(
    diagram.terminals,
    [
      "input",
      "output",
      "power",
      "test-point",
    ]
  );

  helpers.junctions(diagram.junctions);

  helpers.annotations(diagram.annotations);

  // ======================================
  // GLOBAL CATEGORY CHECKS
  // ======================================

  if (
    totalWirePoints >
    config.maximumTotalWirePoints
  ) {
    addValidationIssue(
      context,
      "LIMIT_EXCEEDED",
      "$.wires",
      "Total circuit wire point limit exceeded."
    );
  }

  if (components.size === 0) {
    addValidationIssue(
      context,
      "EMPTY_DIAGRAM",
      "$.components",
      "Circuit requires at least one valid component."
    );
  }

  return !hasValidationErrors(context);
}
