
import {
  ACADEMIC_DIAGRAM_VALIDATION_LIMITS as LIMITS,
} from "./academicDiagramValidationConfig";

import {
  addValidationIssue,
  hasValidationErrors,
  validateObject,
  validateString,
  validateNumber,
  validateArray,
  validateEnum,
  validateOptionalColor,
  validateRequiredProperties,
  validateAllowedProperties,
} from "./academicDiagramValidationUtils";

import type {
  DiagramRecord,
  DiagramValidationContext,
} from "./academicDiagramValidationUtils";

// ========================================
// TIMING VALIDATION LIMITS
// ========================================

export const TIMING_VALIDATION_LIMITS = {
  maximumCycles: 70,
  maximumSections: 12,
  maximumRowsPerSection: 60,
  maximumStagesPerRow: 70,
  maximumTotalRows: 100,
  maximumTotalStages: 3000,
  maximumGridCells: 7000,
} as const;

// ========================================
// RENDERER GEOMETRY
// ========================================

const TIMING_GEOMETRY = {
  labelWidth: 160,
  cellWidth: 68,
  rowHeight: 42,
  sectionHeader: 58,
  sectionGap: 28,
  padding: 24,
  bottomSpace: 45,
} as const;

// ========================================
// INTERNAL STAGE RANGE
// ========================================

interface StageRange {
  start: number;
  end: number;
  path: string;
}

// ========================================
// MAIN TIMING DIAGRAM VALIDATOR
// ========================================

// Call only after universal structural inspection succeeds.

export function validateTimingDiagram(
  input: unknown,
  context: DiagramValidationContext
): boolean {
  const config = TIMING_VALIDATION_LIMITS;

  if (!validateObject(input, "$", context)) {
    return false;
  }

  // ======================================
  // ROOT PROPERTIES
  // ======================================

  const rootFields = [
    "version",
    "type",
    "title",
    "totalCycles",
    "axisLabel",
    "sections",
  ];

  validateRequiredProperties(
    input,
    rootFields,
    "$",
    context
  );

  validateAllowedProperties(
    input,
    rootFields,
    "$",
    context
  );

  if (input.version !== 1) {
    addValidationIssue(
      context,
      "INVALID_VERSION",
      "$.version",
      "Timing diagram version must be 1."
    );
  }

  validateEnum(
    input.type,
    ["timing"],
    "$.type",
    context
  );

  validateString(
    input.title,
    "$.title",
    context,
    LIMITS.maximumTitleLength
  );

  validateString(
    input.axisLabel,
    "$.axisLabel",
    context,
    LIMITS.maximumLabelLength
  );

  const totalCycles = input.totalCycles;

  if (!validateNumber(
    totalCycles,
    "$.totalCycles",
    context,
    1,
    config.maximumCycles,
    true
  )) {
    return false;
  }

  let totalRows = 0;
  let totalStages = 0;
  let totalSections = 0;

  // ======================================
  // LOCAL VALIDATION HELPERS
  // ======================================

  function fields(
    object: DiagramRecord,
    required: string[],
    optional: string[],
    path: string
  ): void {
    validateRequiredProperties(
      object,
      required,
      path,
      context
    );

    validateAllowedProperties(
      object,
      [...required, ...optional],
      path,
      context
    );
  }

  function label(
    value: unknown,
    path: string
  ): void {
    validateString(
      value,
      path,
      context,
      LIMITS.maximumLabelLength
    );
  }

  // ======================================
  // STAGE OVERLAP VALIDATION
  // ======================================

  function validateStageOverlaps(
    ranges: StageRange[]
  ): void {
    const sorted = [...ranges].sort(
      (first, second) =>
        first.start - second.start ||
        first.end - second.end
    );

    let maximumEnd = -Infinity;

    for (const range of sorted) {
      if (range.start < maximumEnd) {
        addValidationIssue(
          context,
          "OVERLAPPING_ELEMENTS",
          range.path,
          "Execution stages overlap within the same timing row."
        );
      }

      maximumEnd = Math.max(
        maximumEnd,
        range.end
      );
    }
  }

  // ======================================
  // SECTION VALIDATION
  // ======================================

  const sections = input.sections;

  if (!validateArray(
    sections,
    "$.sections",
    context,
    config.maximumSections,
    1
  )) {
    return false;
  }

  totalSections = sections.length;

  sections.forEach((section, sectionIndex) => {
    const sectionPath =
      `$.sections[${sectionIndex}]`;

    if (!validateObject(
      section,
      sectionPath,
      context
    )) {
      return;
    }

    fields(
      section,
      ["title", "rows"],
      [],
      sectionPath
    );

    label(
      section.title,
      `${sectionPath}.title`
    );

    const rows = section.rows;

    if (!validateArray(
      rows,
      `${sectionPath}.rows`,
      context,
      config.maximumRowsPerSection,
      1
    )) {
      return;
    }

    totalRows += rows.length;

    // ====================================
    // ROW VALIDATION
    // ====================================

    rows.forEach((row, rowIndex) => {
      const rowPath =
        `${sectionPath}.rows[${rowIndex}]`;

      if (!validateObject(
        row,
        rowPath,
        context
      )) {
        return;
      }

      fields(
        row,
        ["label", "stages"],
        [],
        rowPath
      );

      label(
        row.label,
        `${rowPath}.label`
      );

      const stages = row.stages;

      if (!validateArray(
        stages,
        `${rowPath}.stages`,
        context,
        config.maximumStagesPerRow,
        0
      )) {
        return;
      }

      totalStages += stages.length;

      const ranges: StageRange[] = [];

      // ==================================
      // INDIVIDUAL STAGE VALIDATION
      // ==================================

      stages.forEach((stage, stageIndex) => {
        const stagePath =
          `${rowPath}.stages[${stageIndex}]`;

        if (!validateObject(
          stage,
          stagePath,
          context
        )) {
          return;
        }

        fields(
          stage,
          ["label", "startCycle", "duration"],
          ["color"],
          stagePath
        );

        label(
          stage.label,
          `${stagePath}.label`
        );

        validateOptionalColor(
          stage.color,
          `${stagePath}.color`,
          context
        );

        const startCycle = stage.startCycle;
        const duration = stage.duration;

        const validStart = validateNumber(
          startCycle,
          `${stagePath}.startCycle`,
          context,
          1,
          totalCycles,
          true
        );

        const validDuration = validateNumber(
          duration,
          `${stagePath}.duration`,
          context,
          1,
          totalCycles,
          true
        );

        if (!validStart || !validDuration) {
          return;
        }

        const endCycle =
          startCycle + duration - 1;

        if (endCycle > totalCycles) {
          addValidationIssue(
            context,
            "INVALID_RANGE",
            stagePath,
            "Execution stage extends beyond the available clock cycles."
          );

          return;
        }

        // Exclusive end allows adjacent stages.
        ranges.push({
          start: startCycle,
          end: startCycle + duration,
          path: stagePath,
        });
      });

      // Check overlaps only inside this row.
      // Parallel stages across rows are valid.
      validateStageOverlaps(ranges);
    });
  });

  // ======================================
  // TOTAL COMPLEXITY VALIDATION
  // ======================================

  if (totalRows > config.maximumTotalRows) {
    addValidationIssue(
      context,
      "LIMIT_EXCEEDED",
      "$.sections",
      "Timing diagram contains too many rows."
    );
  }

  if (
    totalStages > config.maximumTotalStages
  ) {
    addValidationIssue(
      context,
      "LIMIT_EXCEEDED",
      "$.sections",
      "Timing diagram contains too many stages."
    );
  }

  const totalGridCells =
    totalCycles * (totalRows + totalSections);

  if (
    totalGridCells > config.maximumGridCells
  ) {
    addValidationIssue(
      context,
      "LIMIT_EXCEEDED",
      "$.sections",
      "Timing diagram grid is too large."
    );
  }

  // ======================================
  // COMPUTED CANVAS DIMENSIONS
  // ======================================

  const geometry = TIMING_GEOMETRY;

  const computedWidth =
    geometry.labelWidth +
    totalCycles * geometry.cellWidth +
    geometry.padding * 2;

  const computedHeight =
    geometry.padding +
    totalSections * (
      geometry.sectionHeader +
      geometry.sectionGap
    ) +
    totalRows * geometry.rowHeight +
    geometry.bottomSpace;

  if (
    computedWidth > LIMITS.maximumCanvasWidth ||
    computedHeight > LIMITS.maximumCanvasHeight
  ) {
    addValidationIssue(
      context,
      "INVALID_DIMENSIONS",
      "$",
      "Computed timing diagram dimensions exceed the permitted canvas size."
    );
  }

  // ======================================
  // EMPTY DIAGRAM CHECK
  // ======================================

  if (totalStages === 0) {
    addValidationIssue(
      context,
      "EMPTY_DIAGRAM",
      "$.sections",
      "Timing diagram must contain at least one execution stage."
    );
  }

  return !hasValidationErrors(context);
}
