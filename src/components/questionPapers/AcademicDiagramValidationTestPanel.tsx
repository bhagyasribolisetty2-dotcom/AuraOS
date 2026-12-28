
import {
  useState,
} from "react";

import type {
  InlineAcademicDiagramFixtures,
} from "../../academicDiagramValidationTestData";

import {
  type AcademicDiagramTestReport,
  runAllAcademicDiagramTests,
  formatAcademicDiagramTestReport,
  printAcademicDiagramTestReport,
} from "../../services/academicDiagramValidationTestService";

// ========================================
// COMPONENT PROPERTIES
// ========================================

interface AcademicDiagramValidationTestPanelProps {
  fixtures: InlineAcademicDiagramFixtures;
}

type ResultFilter =
  | "all"
  | "passed"
  | "failed"
  | "warnings";

// ========================================
// SHARED STYLES
// ========================================

const cardStyle = {
  padding: 18,
  border: "1px solid #e2e8f0",
  borderRadius: 12,
  background: "#ffffff",
};

const buttonStyle = {
  padding: "10px 16px",
  border: "1px solid #cbd5e1",
  borderRadius: 8,
  background: "#ffffff",
  color: "#334155",
  cursor: "pointer",
  fontWeight: 600,
};

const categoryLabels: Record<string, string> = {
  architecture: "Architecture",
  timing: "Timing and Scheduling",
  logic: "Digital Logic",
  circuit: "Electronic Circuits",
  "data-structure": "Data Structures",
  waveform: "Waveforms",
  "mathematical-graph": "Mathematical Graphs",
  "malformed-input": "Malformed Input",
  "structural-validation": "Structural Validation",
  safety: "Structural Safety",
  complexity: "Complexity Limits",
  "strict-mode": "Strict Validation Mode",
  "input-consistency": "Input Consistency",
};

// ========================================
// CATEGORY DISPLAY NAME
// ========================================

function getCategoryLabel(
  category: string
): string {
  return categoryLabels[category] ?? category;
}

// ========================================
// STATISTIC CARD
// ========================================

function StatisticCard({
  label,
  value,
  color = "#172033",
}: {
  label: string;
  value: string | number;
  color?: string;
}) {
  return (
    <div style={cardStyle}>
      <div
        style={{
          fontSize: 13,
          color: "#64748b",
          marginBottom: 8,
        }}
      >
        {label}
      </div>

      <div
        style={{
          fontSize: 28,
          fontWeight: 700,
          color,
        }}
      >
        {value}
      </div>
    </div>
  );
}

// ========================================
// MAIN VALIDATION TEST PANEL
// ========================================

export default function
AcademicDiagramValidationTestPanel({
  fixtures,
}: AcademicDiagramValidationTestPanelProps) {
  const [report, setReport] =
    useState<AcademicDiagramTestReport | null>(
      null
    );

  const [running, setRunning] =
    useState(false);

  const [error, setError] =
    useState("");

  const [filter, setFilter] =
    useState<ResultFilter>("all");

  const [selectedCategory, setSelectedCategory] =
    useState("all");

  const [expandedIds, setExpandedIds] =
    useState<Set<string>>(new Set());

  const [message, setMessage] =
    useState("");

  // ======================================
  // EXECUTE VALIDATION TESTS
  // ======================================

  async function handleRunTests() {
    if (running) {
      return;
    }

    setRunning(true);
    setError("");
    setMessage("");

    try {
      // Allow the loading state to appear
      // before executing synchronous tests.

      await new Promise<void>((resolve) => {
        window.setTimeout(resolve, 50);
      });

      const nextReport =
        runAllAcademicDiagramTests(fixtures);

      setReport(nextReport);

      setFilter(
        nextReport.allPassed
          ? "all"
          : "failed"
      );

      setSelectedCategory("all");

      setExpandedIds(
        new Set(
          nextReport.failedResults.map(
            (result) => result.id
          )
        )
      );

      printAcademicDiagramTestReport(
        nextReport
      );

      setMessage(
        nextReport.allPassed
          ? "All validation tests passed."
          : "Testing completed. Review the failed cases."
      );
    } catch (caughtError) {
      setError(
        caughtError instanceof Error
          ? caughtError.message
          : "Unable to execute validation tests."
      );
    } finally {
      setRunning(false);
    }
  }

  // ======================================
  // TOGGLE TEST DETAILS
  // ======================================

  function toggleDetails(id: string) {
    setExpandedIds((previous) => {
      const next = new Set(previous);

      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }

      return next;
    });
  }

  // ======================================
  // COPY TEST REPORT
  // ======================================

  async function handleCopyReport() {
    if (!report) {
      return;
    }

    try {
      await navigator.clipboard.writeText(
        formatAcademicDiagramTestReport(
          report
        )
      );

      setMessage(
        "Validation report copied."
      );
    } catch {
      setMessage(
        "Unable to copy. Use Download Report instead."
      );
    }
  }

  // ======================================
  // DOWNLOAD TEST REPORT
  // ======================================

  function handleDownloadReport() {
    if (!report) {
      return;
    }

    const content =
      formatAcademicDiagramTestReport(
        report
      );

    const blob = new Blob(
      [content],
      {
        type: "text/plain;charset=utf-8",
      }
    );

    const url =
      URL.createObjectURL(blob);

    const link =
      document.createElement("a");

    link.href = url;

    link.download =
      "AuraOS-Academic-Diagram-Validation-" +
      report.executedAt.replace(
        /[:.]/g,
        "-"
      ) +
      ".txt";

    try {
      document.body.appendChild(link);
      link.click();

      setMessage(
        "Validation report download requested."
      );
    } finally {
      link.remove();

      window.setTimeout(() => {
        URL.revokeObjectURL(url);
      }, 1000);
    }
  }

  // ======================================
  // FILTER TEST RESULTS
  // ======================================

  const filteredResults =
    report?.results.filter((result) => {
      if (
        selectedCategory !== "all" &&
        result.category !== selectedCategory
      ) {
        return false;
      }

      switch (filter) {
        case "passed":
          return result.passed;

        case "failed":
          return !result.passed;

        case "warnings":
          return result.warningCount > 0;

        default:
          return true;
      }
    }) ?? [];

  // ======================================
  // RENDER DASHBOARD
  // ======================================

  return (
    <section
      style={{
        padding: 24,
        marginBottom: 32,
        background: "#f8fafc",
        border: "1px solid #cbd5e1",
        borderRadius: 16,
        color: "#172033",
      }}
    >
      <header
        style={{
          marginBottom: 20,
        }}
      >
        <h2
          style={{
            margin: "0 0 8px",
          }}
        >
          Academic Diagram Validation Tests
        </h2>

        <p
          style={{
            color: "#64748b",
            lineHeight: 1.6,
          }}
        >
          Execute regression, structural,
          safety and diagram-family
          validation tests.
        </p>

        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            gap: 10,
          }}
        >
          <button
            type="button"
            onClick={handleRunTests}
            disabled={running}
            style={{
              ...buttonStyle,
              background: "#4f46e5",
              borderColor: "#4f46e5",
              color: "#ffffff",
              opacity: running ? 0.6 : 1,
            }}
          >
            {running
              ? "Running Tests..."
              : report
                ? "Run All Tests Again"
                : "Run All Validation Tests"}
          </button>

          {report && (
            <>
              <button
                type="button"
                onClick={handleCopyReport}
                disabled={running}
                style={buttonStyle}
              >
                Copy Report
              </button>

              <button
                type="button"
                onClick={handleDownloadReport}
                disabled={running}
                style={buttonStyle}
              >
                Download Report
              </button>
            </>
          )}
        </div>
      </header>

      {error && (
        <div
          role="alert"
          style={{
            padding: 14,
            marginBottom: 16,
            borderRadius: 8,
            background: "#fee2e2",
            color: "#991b1b",
          }}
        >
          {error}
        </div>
      )}

      {message && (
        <p
          role="status"
          style={{
            color: "#475569",
          }}
        >
          {message}
        </p>
      )}

      {!report && (
        <div
          style={{
            ...cardStyle,
            textAlign: "center",
            padding: 32,
          }}
        >
          <h3>
            {running
              ? "Executing validation tests"
              : "Ready for testing"}
          </h3>

          <p
            style={{
              color: "#64748b",
            }}
          >
            {running
              ? "Please wait for the results."
              : "Click Run All Validation Tests to begin."}
          </p>
        </div>
      )}

      {report && (
        <>
          {/* OVERALL STATISTICS */}

          <div
            style={{
              display: "grid",
              gridTemplateColumns:
                "repeat(auto-fit, minmax(150px, 1fr))",
              gap: 12,
              marginBottom: 20,
            }}
          >
            <StatisticCard
              label="Total Tests"
              value={report.totalTests}
            />

            <StatisticCard
              label="Passed"
              value={report.passedTests}
              color="#15803d"
            />

            <StatisticCard
              label="Failed"
              value={report.failedTests}
              color="#dc2626"
            />

            <StatisticCard
              label="Pass Rate"
              value={
                report.passPercentage
                  .toFixed(2) + "%"
              }
            />

            <StatisticCard
              label="Execution Time"
              value={
                report.durationMs
                  .toFixed(2) + " ms"
              }
            />

            <StatisticCard
              label="Diagram Families"
              value={
                report.registeredDiagramTypes
                  .length
              }
            />
          </div>

          {/* TEST PROGRESS */}

          <div
            style={{
              ...cardStyle,
              marginBottom: 20,
            }}
          >
            <strong>
              {report.allPassed
                ? "All Tests Passed"
                : "Validation Requires Attention"}
            </strong>

            <div
              role="progressbar"
              aria-label="Validation test pass rate"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={
                report.passPercentage
              }
              style={{
                height: 14,
                background: "#fee2e2",
                borderRadius: 8,
                overflow: "hidden",
                marginTop: 14,
              }}
            >
              <div
                style={{
                  width:
                    report.passPercentage + "%",
                  height: "100%",
                  background: "#16a34a",
                }}
              />
            </div>

            <p
              style={{
                fontSize: 13,
                color: "#64748b",
              }}
            >
              {report.passedTests} of{" "}
              {report.totalTests} tests passed.
            </p>
          </div>

          {/* ACCEPTANCE AND REJECTION */}

          <div
            style={{
              display: "grid",
              gridTemplateColumns:
                "repeat(auto-fit, minmax(150px, 1fr))",
              gap: 12,
              marginBottom: 20,
            }}
          >
            <StatisticCard
              label="Expected Accepted"
              value={
                report.expectedValidTests
              }
            />

            <StatisticCard
              label="Actual Accepted"
              value={
                report.acceptedTests
              }
            />

            <StatisticCard
              label="Expected Rejected"
              value={
                report.expectedInvalidTests
              }
            />

            <StatisticCard
              label="Actual Rejected"
              value={
                report.rejectedTests
              }
            />
          </div>

          {/* CATEGORY RESULTS */}

          <div
            style={{
              ...cardStyle,
              marginBottom: 20,
            }}
          >
            <h3>Category Results</h3>

            <div
              style={{
                overflowX: "auto",
              }}
            >
              <table
                style={{
                  width: "100%",
                  borderCollapse: "collapse",
                  minWidth: 560,
                  textAlign: "left",
                }}
              >
                <thead>
                  <tr>
                    {[
                      "Category",
                      "Total",
                      "Passed",
                      "Failed",
                      "Duration",
                    ].map((heading) => (
                      <th
                        key={heading}
                        style={{
                          padding: 10,
                          background: "#f1f5f9",
                        }}
                      >
                        {heading}
                      </th>
                    ))}
                  </tr>
                </thead>

                <tbody>
                  {report.categories.map(
                    (category) => (
                      <tr
                        key={category.category}
                        style={{
                          borderBottom:
                            "1px solid #e2e8f0",
                        }}
                      >
                        <td style={{ padding: 10 }}>
                          {getCategoryLabel(
                            category.category
                          )}
                        </td>

                        <td style={{ padding: 10 }}>
                          {category.total}
                        </td>

                        <td
                          style={{
                            padding: 10,
                            color: "#15803d",
                          }}
                        >
                          {category.passed}
                        </td>

                        <td
                          style={{
                            padding: 10,
                            color: "#dc2626",
                          }}
                        >
                          {category.failed}
                        </td>

                        <td style={{ padding: 10 }}>
                          {category.durationMs
                            .toFixed(2)} ms
                        </td>
                      </tr>
                    )
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* FILTER CONTROLS */}

          <div
            style={{
              ...cardStyle,
              marginBottom: 20,
            }}
          >
            <h3>Individual Test Results</h3>

            <div
              style={{
                display: "flex",
                flexWrap: "wrap",
                gap: 10,
                marginBottom: 16,
              }}
            >
              {(
                [
                  "all",
                  "passed",
                  "failed",
                  "warnings",
                ] as const
              ).map((item) => (
                <button
                  key={item}
                  type="button"
                  aria-pressed={filter === item}
                  onClick={() => setFilter(item)}
                  style={{
                    ...buttonStyle,
                    background:
                      filter === item
                        ? "#4f46e5"
                        : "#ffffff",
                    color:
                      filter === item
                        ? "#ffffff"
                        : "#334155",
                  }}
                >
                  {item.charAt(0).toUpperCase() +
                    item.slice(1)}
                </button>
              ))}

              <select
                aria-label="Filter by diagram category"
                value={selectedCategory}
                onChange={(event) =>
                  setSelectedCategory(
                    event.target.value
                  )
                }
                style={{
                  padding: 10,
                  borderRadius: 8,
                  border: "1px solid #cbd5e1",
                  background: "#ffffff",
                  color: "#334155",
                }}
              >
                <option value="all">
                  All Categories
                </option>

                {report.categories.map(
                  (category) => (
                    <option
                      key={category.category}
                      value={category.category}
                    >
                      {getCategoryLabel(
                        category.category
                      )}
                    </option>
                  )
                )}
              </select>
            </div>

            <p
              style={{
                fontSize: 13,
                color: "#64748b",
              }}
            >
              Showing {filteredResults.length} of{" "}
              {report.totalTests} results.
            </p>

            {filteredResults.length === 0 && (
              <p>
                No tests match this filter.
              </p>
            )}

            {/* INDIVIDUAL TEST CARDS */}

            <div
              style={{
                display: "grid",
                gap: 10,
              }}
            >
              {filteredResults.map((result) => {
                const expanded =
                  expandedIds.has(result.id);

                return (
                  <article
                    key={result.id}
                    style={{
                      border:
                        "1px solid #e2e8f0",
                      borderLeft:
                        "4px solid " +
                        (
                          result.passed
                            ? "#16a34a"
                            : "#dc2626"
                        ),
                      borderRadius: 8,
                      padding: 12,
                    }}
                  >
                    <button
                      type="button"
                      aria-expanded={expanded}
                      onClick={() =>
                        toggleDetails(result.id)
                      }
                      style={{
                        display: "flex",
                        justifyContent:
                          "space-between",
                        alignItems: "center",
                        gap: 12,
                        width: "100%",
                        background: "transparent",
                        border: 0,
                        padding: 0,
                        textAlign: "left",
                        cursor: "pointer",
                        color: "#172033",
                      }}
                    >
                      <span>
                        <strong>
                          {result.name}
                        </strong>

                        <span
                          style={{
                            display: "block",
                            fontSize: 12,
                            color: "#64748b",
                            marginTop: 5,
                          }}
                        >
                          {result.id} ·{" "}
                          {getCategoryLabel(
                            result.category
                          )}
                        </span>
                      </span>

                      <strong
                        style={{
                          color: result.passed
                            ? "#15803d"
                            : "#dc2626",
                        }}
                      >
                        {result.passed
                          ? "PASS"
                          : "FAIL"}{" "}
                        {expanded ? "−" : "+"}
                      </strong>
                    </button>

                    {expanded && (
                      <div
                        style={{
                          marginTop: 14,
                          fontSize: 14,
                          lineHeight: 1.6,
                        }}
                      >
                        <p>
                          {result.description}
                        </p>

                        <div>
                          Expected:{" "}
                          {result.expectedValid
                            ? "Accepted"
                            : "Rejected"}
                        </div>

                        <div>
                          Actual:{" "}
                          {result.actualValid === null
                            ? "Execution error"
                            : result.actualValid
                              ? "Accepted"
                              : "Rejected"}
                        </div>

                        <div>
                          Errors: {result.errorCount}
                          {" · "}
                          Warnings: {result.warningCount}
                        </div>

                        <div>
                          Duration:{" "}
                          {result.durationMs
                            .toFixed(2)} ms
                        </div>

                        {result.expectedIssueCode && (
                          <div>
                            Expected issue:{" "}
                            {result.expectedIssueCode}
                            {" — "}
                            {result.expectedIssueFound
                              ? "Found"
                              : "Not found"}
                          </div>
                        )}

                        {result.failureReason && (
                          <p
                            style={{
                              color: "#991b1b",
                              background: "#fee2e2",
                              padding: 10,
                              borderRadius: 6,
                            }}
                          >
                            {result.failureReason}
                          </p>
                        )}

                        {result.issues.map(
                          (issue, index) => (
                            <div
                              key={
                                `${issue.code}-${index}`
                              }
                              style={{
                                marginTop: 8,
                                padding: 10,
                                borderRadius: 6,
                                overflowWrap:
                                  "anywhere",
                                background:
                                  issue.severity ===
                                  "error"
                                    ? "#fef2f2"
                                    : "#fffbeb",
                                color:
                                  issue.severity ===
                                  "error"
                                    ? "#991b1b"
                                    : "#92400e",
                              }}
                            >
                              <strong>
                                {issue.severity
                                  .toUpperCase()}
                                {" — "}
                                {issue.code}
                              </strong>

                              <div>
                                Path: {issue.path}
                              </div>

                              <div>
                                {issue.message}
                              </div>
                            </div>
                          )
                        )}
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          </div>

          <footer
            style={{
              color: "#64748b",
              fontSize: 12,
              lineHeight: 1.6,
            }}
          >
            Executed at:{" "}
            {new Date(report.executedAt)
              .toLocaleString()}
            <br />

            Validation errors reported:{" "}
            {report.totalErrors}
            {" · "}
            Warnings reported:{" "}
            {report.totalWarnings}
            <br />

            Expected rejection errors do not
            indicate failed tests.
          </footer>
        </>
      )}
    </section>
  );
}
