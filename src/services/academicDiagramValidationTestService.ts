
import type {
  AcademicDiagramValidationTestCase,
  AcademicDiagramTestCategory,
  InlineAcademicDiagramFixtures,
} from "../academicDiagramValidationTestData";

import type {
  AcademicDiagramValidationResult,
  DiagramValidationCode,
  DiagramValidationIssue,
} from "../types/academicDiagramValidation";

import {
  createAcademicDiagramRegressionTests,
} from "../academicDiagramValidationTestData";

import {
  createAcademicDiagramInvalidTests,
} from "../academicDiagramInvalidTestData";

import {
  validateAcademicDiagram,
  getRegisteredAcademicDiagramTypes,
} from "./academicDiagramValidationService";

// ========================================
// INDIVIDUAL TEST RESULT
// ========================================

export interface AcademicDiagramTestResult {
  id: string;
  name: string;
  description: string;

  category: AcademicDiagramTestCategory;

  passed: boolean;

  expectedValid: boolean;
  actualValid: boolean | null;

  expectedIssueCode: DiagramValidationCode | null;

  expectedIssueFound: boolean;

  errorCount: number;
  warningCount: number;

  issues: DiagramValidationIssue[];

  durationMs: number;

  failureReason: string | null;
}

// ========================================
// CATEGORY TEST SUMMARY
// ========================================

export interface AcademicDiagramCategorySummary {
  category: AcademicDiagramTestCategory;

  total: number;
  passed: number;
  failed: number;

  durationMs: number;
}

// ========================================
// COMPLETE TEST REPORT
// ========================================

export interface AcademicDiagramTestReport {
  executedAt: string;

  totalTests: number;
  passedTests: number;
  failedTests: number;

  expectedValidTests: number;
  expectedInvalidTests: number;

  acceptedTests: number;
  rejectedTests: number;

  totalErrors: number;
  totalWarnings: number;

  passPercentage: number;

  durationMs: number;

  allPassed: boolean;

  registeredDiagramTypes: string[];

  categories: AcademicDiagramCategorySummary[];

  results: AcademicDiagramTestResult[];

  failedResults: AcademicDiagramTestResult[];
}

// ========================================
// EXECUTE INDIVIDUAL TEST
// ========================================

export function runAcademicDiagramValidationTest(
  test: AcademicDiagramValidationTestCase
): AcademicDiagramTestResult {
  const startedAt = performance.now();

  try {
    const validation:
      AcademicDiagramValidationResult =
        validateAcademicDiagram(
          test.input,
          test.options ?? {}
        );

    const validityMatches =
      validation.valid === test.expectedValid;

    const expectedIssueFound =
      test.expectedIssueCode === undefined ||
      validation.issues.some(
        (issue) =>
          issue.code === test.expectedIssueCode
      );

    const resultConsistent =
      validation.valid
        ? validation.diagram !== null &&
          validation.statistics.errorCount === 0
        : validation.diagram === null &&
          validation.statistics.errorCount > 0;

    const unexpectedInternalError =
      validation.issues.some(
        (issue) =>
          issue.code ===
          "INTERNAL_VALIDATION_ERROR"
      );

    const failureReasons: string[] = [];

    if (!validityMatches) {
      failureReasons.push(
        `Expected ${
          test.expectedValid
            ? "accepted"
            : "rejected"
        }, but received ${
          validation.valid
            ? "accepted"
            : "rejected"
        }.`
      );
    }

    if (!expectedIssueFound) {
      failureReasons.push(
        `Expected issue code ${
          test.expectedIssueCode
        } was not found.`
      );
    }

    if (!resultConsistent) {
      failureReasons.push(
        "Validation result is internally inconsistent."
      );
    }

    if (unexpectedInternalError) {
      failureReasons.push(
        "The validator encountered an unexpected internal error."
      );
    }

    const passed =
      validityMatches &&
      expectedIssueFound &&
      resultConsistent &&
      !unexpectedInternalError;

    return {
      id: test.id,
      name: test.name,
      description: test.description,

      category: test.category,

      passed,

      expectedValid: test.expectedValid,

      actualValid: validation.valid,

      expectedIssueCode:
        test.expectedIssueCode ?? null,

      expectedIssueFound,

      errorCount:
        validation.statistics.errorCount,

      warningCount:
        validation.statistics.warningCount,

      issues: [...validation.issues],

      durationMs:
        performance.now() - startedAt,

      failureReason: passed
        ? null
        : failureReasons.join(" "),
    };
  } catch (error) {
    return {
      id: test.id,
      name: test.name,
      description: test.description,

      category: test.category,

      passed: false,

      expectedValid: test.expectedValid,

      actualValid: null,

      expectedIssueCode:
        test.expectedIssueCode ?? null,

      expectedIssueFound: false,

      errorCount: 1,
      warningCount: 0,

      issues: [
        {
          code: "INTERNAL_VALIDATION_ERROR",
          severity: "error",
          path: "$",
          message:
            error instanceof Error
              ? error.message
              : "Unexpected test execution error.",
        },
      ],

      durationMs:
        performance.now() - startedAt,

      failureReason:
        "The test threw an unexpected exception.",
    };
  }
}

// ========================================
// BUILD CATEGORY SUMMARIES
// ========================================

export function summarizeAcademicDiagramTests(
  results: AcademicDiagramTestResult[]
): AcademicDiagramCategorySummary[] {
  const categories = new Map<
    AcademicDiagramTestCategory,
    AcademicDiagramCategorySummary
  >();

  for (const result of results) {
    let summary =
      categories.get(result.category);

    if (!summary) {
      summary = {
        category: result.category,
        total: 0,
        passed: 0,
        failed: 0,
        durationMs: 0,
      };

      categories.set(
        result.category,
        summary
      );
    }

    summary.total += 1;

    summary.durationMs +=
      result.durationMs;

    if (result.passed) {
      summary.passed += 1;
    } else {
      summary.failed += 1;
    }
  }

  return Array.from(
    categories.values()
  );
}

// ========================================
// EXECUTE COMPLETE TEST SUITE
// ========================================

export function runAcademicDiagramValidationTests(
  tests: AcademicDiagramValidationTestCase[]
): AcademicDiagramTestReport {
  const startedAt = performance.now();

  const results = tests.map(
    runAcademicDiagramValidationTest
  );

  const failedResults = results.filter(
    (result) => !result.passed
  );

  const passedTests = results.filter(
    (result) => result.passed
  ).length;

  const failedTests =
    failedResults.length;

  const expectedValidTests = results.filter(
    (result) => result.expectedValid
  ).length;

  const expectedInvalidTests =
    results.length - expectedValidTests;

  const acceptedTests = results.filter(
    (result) => result.actualValid === true
  ).length;

  const rejectedTests = results.filter(
    (result) => result.actualValid === false
  ).length;

  const totalErrors = results.reduce(
    (total, result) =>
      total + result.errorCount,
    0
  );

  const totalWarnings = results.reduce(
    (total, result) =>
      total + result.warningCount,
    0
  );

  const passPercentage =
    results.length > 0
      ? (passedTests / results.length) * 100
      : 0;

  return {
    executedAt:
      new Date().toISOString(),

    totalTests: results.length,

    passedTests,
    failedTests,

    expectedValidTests,
    expectedInvalidTests,

    acceptedTests,
    rejectedTests,

    totalErrors,
    totalWarnings,

    passPercentage,

    durationMs:
      performance.now() - startedAt,

    allPassed:
      results.length > 0 &&
      failedTests === 0,

    registeredDiagramTypes:
      getRegisteredAcademicDiagramTypes(),

    categories:
      summarizeAcademicDiagramTests(
        results
      ),

    results,
    failedResults,
  };
}

// ========================================
// RUN ALL REGRESSION AND SAFETY TESTS
// ========================================

export function runAllAcademicDiagramTests(
  fixtures: InlineAcademicDiagramFixtures
): AcademicDiagramTestReport {
  const regressionTests =
    createAcademicDiagramRegressionTests(
      fixtures
    );

  const invalidTests =
    createAcademicDiagramInvalidTests(
      fixtures
    );

  const allTests = [
    ...regressionTests,
    ...invalidTests,
  ];

  const identifiers = new Set<string>();

  for (const test of allTests) {
    if (identifiers.has(test.id)) {
      throw new Error(
        `Duplicate test identifier: ${test.id}`
      );
    }

    identifiers.add(test.id);
  }

  return runAcademicDiagramValidationTests(
    allTests
  );
}

// ========================================
// FORMAT TEXT REPORT
// ========================================

export function formatAcademicDiagramTestReport(
  report: AcademicDiagramTestReport
): string {
  const lines: string[] = [
    "AuraOS Academic Diagram Validation Report",
    "========================================",
    `Executed: ${report.executedAt}`,
    "",
    `Total tests: ${report.totalTests}`,
    `Passed: ${report.passedTests}`,
    `Failed: ${report.failedTests}`,
    `Pass rate: ${report.passPercentage.toFixed(2)}%`,
    `Duration: ${report.durationMs.toFixed(2)} ms`,
    "",
    `Expected accepted: ${report.expectedValidTests}`,
    `Expected rejected: ${report.expectedInvalidTests}`,
    `Actual accepted: ${report.acceptedTests}`,
    `Actual rejected: ${report.rejectedTests}`,
    "",
    "CATEGORY RESULTS",
    "----------------------------------------",
  ];

  for (const category of report.categories) {
    lines.push(
      `${category.category}: ` +
      `${category.passed}/${category.total} passed`
    );
  }

  if (report.failedResults.length > 0) {
    lines.push(
      "",
      "FAILED TEST DETAILS",
      "----------------------------------------"
    );

    for (const result of report.failedResults) {
      lines.push(
        "",
        `[${result.id}] ${result.name}`,
        `Reason: ${result.failureReason ?? "Unknown"}`,
        `Expected valid: ${result.expectedValid}`,
        `Actual valid: ${result.actualValid}`
      );

      for (const issue of result.issues) {
        lines.push(
          `  ${issue.severity.toUpperCase()} ` +
          `${issue.code} at ${issue.path}: ` +
          issue.message
        );
      }
    }
  }

  lines.push(
    "",
    report.allPassed
      ? "ALL TESTS PASSED"
      : "TEST SUITE REQUIRES ATTENTION"
  );

  return lines.join("\n");
}

// ========================================
// PRINT REPORT TO BROWSER CONSOLE
// ========================================

export function printAcademicDiagramTestReport(
  report: AcademicDiagramTestReport
): void {
  console.group(
    "AuraOS Academic Diagram Validation"
  );

  console.log(
    formatAcademicDiagramTestReport(report)
  );

  console.table(
    report.categories.map((category) => ({
      Category: category.category,
      Total: category.total,
      Passed: category.passed,
      Failed: category.failed,
      "Duration (ms)":
        category.durationMs.toFixed(2),
    }))
  );

  if (report.failedResults.length > 0) {
    console.table(
      report.failedResults.map((result) => ({
        ID: result.id,
        Test: result.name,
        Category: result.category,
        Reason: result.failureReason,
      }))
    );
  }

  console.groupEnd();
}
