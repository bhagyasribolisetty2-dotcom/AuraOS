
import {
  ACADEMIC_DIAGRAM_VALIDATION_LIMITS as LIMITS,
} from "./academicDiagramValidationConfig";

import {
  addValidationIssue,
  hasValidationErrors,
  validateObject,
  validateString,
  validateIdentifier,
  validateNumber,
  validateArray,
  validateEnum,
  validateOptionalColor,
  validateCoordinate,
  validateCanvasDimensions,
  validateAllowedProperties,
  validateRequiredProperties,
} from "./academicDiagramValidationUtils";

import type {
  DiagramRecord,
  DiagramValidationContext,
} from "./academicDiagramValidationUtils";

// ========================================
// CATEGORY LIMITS
// ========================================

export const ARCHITECTURE_VALIDATION_LIMITS = {
  groups: 50,
  blocks: 200,
  registerBanks: 50,
  rowsPerBank: 100,
  cellsPerRow: 32,
  connections: 400,
  pointsPerConnection: 100,
  annotations: 100,
  totalRegisterCells: 3000,
} as const;

// ========================================
// MAIN ARCHITECTURE VALIDATOR
// ========================================

// Call only after universal structural inspection succeeds.

export function validateArchitectureDiagram(
  input: unknown,
  context: DiagramValidationContext
): boolean {
  const path = "$";
  const config = ARCHITECTURE_VALIDATION_LIMITS;

  if (!validateObject(input, path, context)) {
    return false;
  }

  const rootFields = [
    "version",
    "type",
    "title",
    "width",
    "height",
    "groups",
    "blocks",
    "registerBanks",
    "connections",
    "annotations",
  ];

  validateRequiredProperties(
    input, rootFields, path, context
  );

  validateAllowedProperties(
    input, rootFields, path, context
  );

  if (input.version !== 1) {
    addValidationIssue(
      context,
      "INVALID_VERSION",
      "$.version",
      "Architecture diagram version must be 1."
    );
  }

  validateEnum(
    input.type,
    ["architecture"],
    "$.type",
    context
  );

  validateString(
    input.title,
    "$.title",
    context,
    LIMITS.maximumTitleLength
  );

  if (!validateCanvasDimensions(
    input.width,
    input.height,
    path,
    context
  )) {
    return false;
  }

  const canvasWidth = input.width as number;
  const canvasHeight = input.height as number;

  const ids = new Set<string>();

  let totalCells = 0;
  let componentCount = 0;

  // ======================================
  // LOCAL VALIDATION HELPERS
  // ======================================

  function label(
    value: unknown,
    fieldPath: string,
    allowEmpty = false
  ): void {
    validateString(
      value,
      fieldPath,
      context,
      LIMITS.maximumLabelLength,
      allowEmpty
    );
  }

  function optionalLabel(
    value: unknown,
    fieldPath: string
  ): void {
    if (value !== undefined) {
      label(value, fieldPath, true);
    }
  }

  function fields(
    object: DiagramRecord,
    required: string[],
    optional: string[],
    fieldPath: string
  ): void {
    validateRequiredProperties(
      object, required, fieldPath, context
    );

    validateAllowedProperties(
      object,
      [...required, ...optional],
      fieldPath,
      context
    );
  }

  function identifier(
    value: unknown,
    fieldPath: string
  ): void {
    if (!validateIdentifier(
      value, fieldPath, context
    )) {
      return;
    }

    if (ids.has(value)) {
      addValidationIssue(
        context,
        "DUPLICATE_ID",
        fieldPath,
        `Duplicate architecture identifier: ${value}.`
      );
    } else {
      ids.add(value);
    }
  }

  function checkBounds(
    x: number,
    y: number,
    width: number,
    height: number,
    fieldPath: string
  ): void {
    if (
      x < 0 ||
      y < 0 ||
      x + width > canvasWidth ||
      y + height > canvasHeight
    ) {
      addValidationIssue(
        context,
        "OUTSIDE_CANVAS",
        fieldPath,
        "Element extends outside the diagram canvas.",
        "warning"
      );
    }
  }

  function rectangle(
    object: DiagramRecord,
    fieldPath: string
  ): void {
    const x = object.x;
    const y = object.y;
    const width = object.width;
    const height = object.height;

    const validX = validateCoordinate(
      x, `${fieldPath}.x`, context
    );

    const validY = validateCoordinate(
      y, `${fieldPath}.y`, context
    );

    const validWidth = validateNumber(
      width,
      `${fieldPath}.width`,
      context,
      1,
      LIMITS.maximumCanvasWidth
    );

    const validHeight = validateNumber(
      height,
      `${fieldPath}.height`,
      context,
      1,
      LIMITS.maximumCanvasHeight
    );

    if (
      validX && validY &&
      validWidth && validHeight
    ) {
      checkBounds(
        x, y, width, height, fieldPath
      );
    }
  }

  function visitArray(
    value: unknown,
    fieldPath: string,
    maximum: number,
    minimum: number,
    visitor: (
      object: DiagramRecord,
      itemPath: string
    ) => void
  ): void {
    if (!validateArray(
      value,
      fieldPath,
      context,
      maximum,
      minimum
    )) {
      return;
    }

    value.forEach((item, index) => {
      const itemPath = `${fieldPath}[${index}]`;

      if (validateObject(
        item, itemPath, context
      )) {
        visitor(item, itemPath);
      }
    });
  }

  // ======================================
  // FUNCTIONAL GROUPS
  // ======================================

  visitArray(
    input.groups,
    "$.groups",
    config.groups,
    0,
    (group, p) => {
      fields(
        group,
        ["id", "label", "x", "y", "width", "height"],
        [],
        p
      );

      identifier(group.id, `${p}.id`);
      label(group.label, `${p}.label`);
      rectangle(group, p);
    }
  );

  // ======================================
  // TECHNICAL BLOCKS
  // ======================================

  visitArray(
    input.blocks,
    "$.blocks",
    config.blocks,
    0,
    (block, p) => {
      componentCount++;

      fields(
        block,
        [
          "id", "label", "x", "y",
          "width", "height", "shape",
        ],
        ["color"],
        p
      );

      identifier(block.id, `${p}.id`);
      label(block.label, `${p}.label`);
      rectangle(block, p);

      validateEnum(
        block.shape,
        ["rectangle", "rounded", "alu", "adder"],
        `${p}.shape`,
        context
      );

      validateOptionalColor(
        block.color, `${p}.color`, context
      );
    }
  );

  // ======================================
  // REGISTER BANKS AND QUEUES
  // ======================================

  visitArray(
    input.registerBanks,
    "$.registerBanks",
    config.registerBanks,
    0,
    (bank, p) => {
      componentCount++;

      fields(
        bank,
        [
          "id", "label", "x", "y",
          "width", "rowHeight", "rows",
        ],
        [],
        p
      );

      identifier(bank.id, `${p}.id`);
      label(bank.label, `${p}.label`);

      const x = bank.x;
      const y = bank.y;
      const width = bank.width;
      const rowHeight = bank.rowHeight;

      const validX = validateCoordinate(
        x, `${p}.x`, context
      );

      const validY = validateCoordinate(
        y, `${p}.y`, context
      );

      const validWidth = validateNumber(
        width,
        `${p}.width`,
        context,
        1,
        LIMITS.maximumCanvasWidth
      );

      const validRowHeight = validateNumber(
        rowHeight,
        `${p}.rowHeight`,
        context,
        1,
        LIMITS.maximumCanvasHeight
      );

      const rows = bank.rows;

      if (
        validX && validY &&
        validWidth && validRowHeight &&
        Array.isArray(rows)
      ) {
        checkBounds(
          x,
          y,
          width,
          rowHeight * rows.length,
          p
        );

        if (y < 14) {
          addValidationIssue(
            context,
            "OUTSIDE_CANVAS",
            `${p}.label`,
            "Register bank title may be clipped.",
            "warning"
          );
        }
      }

      visitArray(
        rows,
        `${p}.rows`,
        config.rowsPerBank,
        1,
        (row, rowPath) => {
          fields(
            row,
            ["cells"],
            ["label"],
            rowPath
          );

          optionalLabel(
            row.label, `${rowPath}.label`
          );

          visitArray(
            row.cells,
            `${rowPath}.cells`,
            config.cellsPerRow,
            1,
            (cell, cellPath) => {
              totalCells++;

              fields(
                cell,
                ["label"],
                ["color"],
                cellPath
              );

              // Empty register cells are permitted.
              label(
                cell.label,
                `${cellPath}.label`,
                true
              );

              validateOptionalColor(
                cell.color,
                `${cellPath}.color`,
                context
              );
            }
          );
        }
      );
    }
  );

  // ======================================
  // CONNECTIONS AND BUSES
  // ======================================

  visitArray(
    input.connections,
    "$.connections",
    config.connections,
    0,
    (connection, p) => {
      fields(
        connection,
        ["id", "points", "direction", "style"],
        ["label"],
        p
      );

      identifier(connection.id, `${p}.id`);

      optionalLabel(
        connection.label, `${p}.label`
      );

      validateEnum(
        connection.direction,
        ["none", "forward", "backward", "both"],
        `${p}.direction`,
        context
      );

      validateEnum(
        connection.style,
        ["solid", "dashed", "bus"],
        `${p}.style`,
        context
      );

      const distinctPoints = new Set<string>();

      visitArray(
        connection.points,
        `${p}.points`,
        config.pointsPerConnection,
        2,
        (point, pointPath) => {
          fields(
            point,
            ["x", "y"],
            [],
            pointPath
          );

          const x = point.x;
          const y = point.y;

          const validX = validateCoordinate(
            x, `${pointPath}.x`, context
          );

          const validY = validateCoordinate(
            y, `${pointPath}.y`, context
          );

          if (validX && validY) {
            distinctPoints.add(`${x},${y}`);

            checkBounds(
              x, y, 0, 0, pointPath
            );
          }
        }
      );

      if (distinctPoints.size < 2) {
        addValidationIssue(
          context,
          "INVALID_CONNECTION",
          `${p}.points`,
          "Connection requires two distinct points."
        );
      }
    }
  );

  // ======================================
  // ANNOTATIONS
  // ======================================

  visitArray(
    input.annotations,
    "$.annotations",
    config.annotations,
    0,
    (annotation, p) => {
      fields(
        annotation,
        ["id", "text", "x", "y"],
        ["align"],
        p
      );

      identifier(annotation.id, `${p}.id`);

      label(annotation.text, `${p}.text`);

      const x = annotation.x;
      const y = annotation.y;

      const validX = validateCoordinate(
        x, `${p}.x`, context
      );

      const validY = validateCoordinate(
        y, `${p}.y`, context
      );

      if (validX && validY) {
        checkBounds(x, y, 0, 0, p);
      }

      if (annotation.align !== undefined) {
        validateEnum(
          annotation.align,
          ["start", "middle", "end"],
          `${p}.align`,
          context
        );
      }
    }
  );

  // ======================================
  // GLOBAL CATEGORY CHECKS
  // ======================================

  if (totalCells > config.totalRegisterCells) {
    addValidationIssue(
      context,
      "LIMIT_EXCEEDED",
      "$.registerBanks",
      "Total register cell limit exceeded."
    );
  }

  if (componentCount === 0) {
    addValidationIssue(
      context,
      "EMPTY_DIAGRAM",
      "$",
      "Architecture requires at least one block or register bank."
    );
  }

  return !hasValidationErrors(context);
}
