
import type {
  AcademicDiagram,
  AcademicDiagramType,
  ArchitectureDiagram,
  TimingDiagram,
  LogicDiagram,
} from "./types/academicDiagram";

import type {
  DiagramValidationCode,
  DiagramValidationOptions,
} from "./types/academicDiagramValidation";

import {
  rectifierDiagram,
  rcFilterDiagram,
  voltageDividerDiagram,
  opAmpDiagram,
  allCircuitSymbolsDiagram,
} from "./circuitDiagramTestData";

import {
  dataStructureTestDiagrams,
} from "./dataStructureDiagramTestData";

import {
  waveformTestDiagrams,
} from "./waveformDiagramTestData";

import {
  mathematicalGraphTestDiagrams,
} from "./mathematicalGraphTestData";

// ========================================
// VALIDATION TEST CATEGORIES
// ========================================

export type AcademicDiagramTestCategory =
  | AcademicDiagramType
  | "malformed-input"
  | "structural-validation"
  | "safety"
  | "complexity"
  | "strict-mode"
  | "input-consistency";

// ========================================
// VALIDATION TEST CASE
// ========================================

export interface AcademicDiagramValidationTestCase {
  id: string;

  name: string;

  description: string;

  category: AcademicDiagramTestCategory;

  input: unknown;

  expectedValid: boolean;

  expectedIssueCode?: DiagramValidationCode;

  options?: DiagramValidationOptions;
}

// ========================================
// INLINE PREVIEW FIXTURES
// ========================================

export interface InlineAcademicDiagramFixtures {
  architecture: ArchitectureDiagram;

  pipeline: TimingDiagram;

  scheduling: TimingDiagram;

  memory: TimingDiagram;

  halfAdder: LogicDiagram;

  booleanExpression: LogicDiagram;

  allLogicGates: LogicDiagram;
}

// ========================================
// CREATE REGRESSION TEST CASE
// ========================================

function createRegressionTest(
  diagram: AcademicDiagram,
  index: number,
  expectedValid = true,
  expectedIssueCode?: DiagramValidationCode
): AcademicDiagramValidationTestCase {
  return {
    id: `regression-${index}`,

    name: diagram.title,

    description: expectedValid
      ? "Existing academic diagram should pass validation."
      : "Intentionally invalid diagram should be rejected.",

    category: diagram.type,

    input: diagram,

    expectedValid,

    ...(expectedIssueCode !== undefined
      ? { expectedIssueCode }
      : {}),

    options: {
      expectedType: diagram.type,
      strict: false,
    },
  };
}

// ========================================
// IDENTIFY INTENTIONALLY INVALID GRAPH
// ========================================

function isIntentionalInvalidGraph(
  diagram: AcademicDiagram
): boolean {
  if (
    diagram.type !== "mathematical-graph"
  ) {
    return false;
  }

  return diagram.series.some((series) => {
    if (series.type === "function") {
      return series.expression
        .includes("unknownFunction(");
    }

    if (series.type === "parametric") {
      return (
        series.xExpression.includes(
          "unknownFunction("
        ) ||
        series.yExpression.includes(
          "unknownFunction("
        )
      );
    }

    return false;
  });
}

// ========================================
// COLLECT ALL EXISTING DIAGRAM FIXTURES
// ========================================

export function createAcademicDiagramRegressionTests(
  inlineFixtures: InlineAcademicDiagramFixtures
): AcademicDiagramValidationTestCase[] {
  const diagrams: AcademicDiagram[] = [
    inlineFixtures.architecture,

    inlineFixtures.pipeline,
    inlineFixtures.scheduling,
    inlineFixtures.memory,

    inlineFixtures.halfAdder,
    inlineFixtures.booleanExpression,
    inlineFixtures.allLogicGates,

    rectifierDiagram,
    rcFilterDiagram,
    voltageDividerDiagram,
    opAmpDiagram,
    allCircuitSymbolsDiagram,

    ...dataStructureTestDiagrams,

    ...waveformTestDiagrams,

    ...mathematicalGraphTestDiagrams,
  ];

  return diagrams.map((diagram, index) => {
    const intentionallyInvalid =
      isIntentionalInvalidGraph(diagram);

    return createRegressionTest(
      diagram,
      index + 1,
      !intentionallyInvalid,
      intentionallyInvalid
        ? "INVALID_EXPRESSION"
        : undefined
    );
  });
}

// ========================================
// REGRESSION TEST INVENTORY
// ========================================

export function getRegressionTestInventory(
  tests: AcademicDiagramValidationTestCase[]
) {
  const categories: Record<string, number> = {};

  let expectedValid = 0;
  let expectedInvalid = 0;

  for (const test of tests) {
    categories[test.category] =
      (categories[test.category] ?? 0) + 1;

    if (test.expectedValid) {
      expectedValid += 1;
    } else {
      expectedInvalid += 1;
    }
  }

  return {
    totalTests: tests.length,

    expectedValid,

    expectedInvalid,

    categories,
  };
}
