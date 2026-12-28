
import type {
  AcademicDiagram,
  AcademicDiagramType,
} from "./academicDiagram";

// ========================================
// VALIDATION SEVERITY
// ========================================

export type DiagramValidationSeverity =
  | "error"
  | "warning";

// ========================================
// VALIDATION ISSUE CODES
// ========================================

export type DiagramValidationCode =
  | "INVALID_JSON"
  | "INVALID_OBJECT"
  | "INVALID_VERSION"
  | "UNSUPPORTED_TYPE"
  | "MISSING_PROPERTY"
  | "INVALID_PROPERTY"
  | "INVALID_STRING"
  | "INVALID_NUMBER"
  | "INVALID_BOOLEAN"
  | "INVALID_ARRAY"
  | "INVALID_ENUM"
  | "INVALID_DIMENSIONS"
  | "INVALID_COORDINATE"
  | "INVALID_RANGE"
  | "INVALID_EXPRESSION"
  | "INVALID_SYMBOL"
  | "INVALID_CONNECTION"
  | "INVALID_REFERENCE"
  | "DUPLICATE_ID"
  | "LIMIT_EXCEEDED"
  | "UNSAFE_PROPERTY"
  | "OUTSIDE_CANVAS"
  | "OVERLAPPING_ELEMENTS"
  | "UNSUPPORTED_FEATURE"
  | "EMPTY_DIAGRAM"
  | "ACADEMIC_WARNING"
  | "INTERNAL_VALIDATION_ERROR";

// ========================================
// INDIVIDUAL VALIDATION ISSUE
// ========================================

export interface DiagramValidationIssue {
  code: DiagramValidationCode;

  severity: DiagramValidationSeverity;

  path: string;

  message: string;
}

// ========================================
// VALIDATION OPTIONS
// ========================================

export interface DiagramValidationOptions {
  expectedType?: AcademicDiagramType;

  strict?: boolean;

  maximumIssues?: number;
}

// ========================================
// VALIDATION STATISTICS
// ========================================

export interface DiagramValidationStatistics {
  totalIssues: number;

  errorCount: number;

  warningCount: number;

  inspectedObjects: number;

  inspectedArrays: number;

  inspectedValues: number;

  maximumDepthReached: number;

  validationDurationMs: number;

  truncated: boolean;
}

// ========================================
// SUCCESSFUL VALIDATION
// ========================================

export interface ValidAcademicDiagramResult {
  valid: true;

  diagramType: AcademicDiagramType;

  diagram: AcademicDiagram;

  issues: DiagramValidationIssue[];

  statistics: DiagramValidationStatistics;
}

// ========================================
// FAILED VALIDATION
// ========================================

export interface InvalidAcademicDiagramResult {
  valid: false;

  diagramType: AcademicDiagramType | null;

  diagram: null;

  issues: DiagramValidationIssue[];

  statistics: DiagramValidationStatistics;
}

// ========================================
// UNIFIED VALIDATION RESULT
// ========================================

export type AcademicDiagramValidationResult =
  | ValidAcademicDiagramResult
  | InvalidAcademicDiagramResult;

// ========================================
// VALIDATION LIMITS
// ========================================

export interface AcademicDiagramValidationLimits {
  maximumJsonBytes: number;

  maximumDepth: number;

  maximumObjects: number;

  maximumArrays: number;

  maximumValues: number;

  maximumObjectProperties: number;

  maximumArrayLength: number;

  maximumStringLength: number;

  maximumIdentifierLength: number;

  maximumTitleLength: number;

  maximumLabelLength: number;

  maximumIssues: number;

  maximumAbsoluteCoordinate: number;

  maximumCanvasWidth: number;

  maximumCanvasHeight: number;
}
