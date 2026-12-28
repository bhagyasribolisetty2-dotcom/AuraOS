
import type {
  AcademicDiagramType,
  DiagramColor,
} from "../types/academicDiagram";

import type {
  AcademicDiagramValidationLimits,
} from "../types/academicDiagramValidation";

// ========================================
// SUPPORTED DIAGRAM VERSION
// ========================================

export const ACADEMIC_DIAGRAM_VERSION = 1;

// ========================================
// SUPPORTED DIAGRAM TYPES
// ========================================

export const SUPPORTED_ACADEMIC_DIAGRAM_TYPES:
  readonly AcademicDiagramType[] =
    Object.freeze([
      "architecture",
      "timing",
      "logic",
      "circuit",
      "data-structure",
      "waveform",
      "mathematical-graph",
    ]);

// ========================================
// SUPPORTED DIAGRAM COLORS
// ========================================

export const SUPPORTED_DIAGRAM_COLORS:
  readonly DiagramColor[] =
    Object.freeze([
      "neutral",
      "blue",
      "green",
      "yellow",
      "purple",
      "orange",
      "red",
    ]);

// ========================================
// UNIVERSAL SAFETY LIMITS
// ========================================

export const ACADEMIC_DIAGRAM_VALIDATION_LIMITS:
  Readonly<AcademicDiagramValidationLimits> =
    Object.freeze({
      maximumJsonBytes: 250000,

      maximumDepth: 24,

      maximumObjects: 30000,

      maximumArrays: 5000,

      maximumValues: 200000,

      maximumObjectProperties: 100,

      maximumArrayLength: 10000,

      maximumStringLength: 2000,

      maximumIdentifierLength: 200,

      maximumTitleLength: 300,

      maximumLabelLength: 500,

      maximumIssues: 100,

      maximumAbsoluteCoordinate: 10000000,

      maximumCanvasWidth: 5000,

      maximumCanvasHeight: 5000,
    });

// ========================================
// UNSAFE OBJECT PROPERTY NAMES
// ========================================

export const UNSAFE_DIAGRAM_PROPERTY_NAMES:
  readonly string[] =
    Object.freeze([
      "__proto__",
      "prototype",
      "constructor",
    ]);

// ========================================
// CHECK SUPPORTED DIAGRAM TYPE
// ========================================

export function isSupportedAcademicDiagramType(
  value: unknown
): value is AcademicDiagramType {
  return (
    typeof value === "string" &&
    SUPPORTED_ACADEMIC_DIAGRAM_TYPES.some(
      (type) => type === value
    )
  );
}

// ========================================
// CHECK SUPPORTED DIAGRAM COLOR
// ========================================

export function isSupportedDiagramColor(
  value: unknown
): value is DiagramColor {
  return (
    typeof value === "string" &&
    SUPPORTED_DIAGRAM_COLORS.some(
      (color) => color === value
    )
  );
}

// ========================================
// CHECK UNSAFE PROPERTY
// ========================================

export function isUnsafeDiagramProperty(
  property: string
): boolean {
  return UNSAFE_DIAGRAM_PROPERTY_NAMES.includes(
    property
  );
}
