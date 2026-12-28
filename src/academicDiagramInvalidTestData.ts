
import type {
  AcademicDiagramValidationTestCase,
  InlineAcademicDiagramFixtures,
} from "./academicDiagramValidationTestData";

import {
  ACADEMIC_DIAGRAM_VALIDATION_LIMITS,
} from "./services/academicDiagramValidationConfig";

import {
  rectifierDiagram,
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
// CREATE INDEPENDENT TEST DATA
// ========================================

function cloneFixture<T>(value: T): T {
  return JSON.parse(
    JSON.stringify(value)
  ) as T;
}

// ========================================
// CREATE INVALID AND SAFETY TEST CASES
// ========================================

export function createAcademicDiagramInvalidTests(
  fixtures: InlineAcademicDiagramFixtures
): AcademicDiagramValidationTestCase[] {
  const tests:
    AcademicDiagramValidationTestCase[] = [];

  const architecture =
    cloneFixture(fixtures.architecture);

  const timing =
    cloneFixture(fixtures.pipeline);

  const logic =
    cloneFixture(fixtures.halfAdder);

  const circuit =
    cloneFixture(rectifierDiagram);

  const dataStructure =
    cloneFixture(dataStructureTestDiagrams[0]);

  const waveform =
    cloneFixture(waveformTestDiagrams[0]);

  const graph =
    cloneFixture(mathematicalGraphTestDiagrams[0]);

  // ======================================
  // 1. MALFORMED INPUT TESTS
  // ======================================

  tests.push(
    {
      id: "invalid-json-01",
      name: "Malformed JSON",
      description:
        "Incomplete JSON must be rejected.",
      category: "malformed-input",
      input: '{"version":1,"type":',
      expectedValid: false,
      expectedIssueCode: "INVALID_JSON",
    },
    {
      id: "invalid-json-02",
      name: "Empty JSON string",
      description:
        "An empty string is not a diagram.",
      category: "malformed-input",
      input: "",
      expectedValid: false,
      expectedIssueCode: "INVALID_JSON",
    },
    {
      id: "invalid-json-03",
      name: "Null input",
      description:
        "Null must not be accepted as a diagram.",
      category: "malformed-input",
      input: null,
      expectedValid: false,
    },
    {
      id: "invalid-json-04",
      name: "Array root",
      description:
        "The diagram root must be an object.",
      category: "malformed-input",
      input: [],
      expectedValid: false,
    },
    {
      id: "invalid-json-05",
      name: "Numeric root",
      description:
        "A number is not an academic diagram.",
      category: "malformed-input",
      input: 123,
      expectedValid: false,
    },
    {
      id: "invalid-json-06",
      name: "Boolean root",
      description:
        "A boolean is not an academic diagram.",
      category: "malformed-input",
      input: true,
      expectedValid: false,
    }
  );

  // ======================================
  // 2. ROOT STRUCTURAL VALIDATION
  // ======================================

  tests.push(
    {
      id: "structure-01",
      name: "Unsupported diagram type",
      description:
        "Unknown diagram families must be rejected.",
      category: "structural-validation",
      input: {
        ...architecture,
        type: "unknown-diagram",
      },
      expectedValid: false,
      expectedIssueCode: "UNSUPPORTED_TYPE",
    },
    {
      id: "structure-02",
      name: "Unsupported diagram version",
      description:
        "Only version 1 is currently supported.",
      category: "structural-validation",
      input: {
        ...architecture,
        version: 99,
      },
      expectedValid: false,
      expectedIssueCode: "INVALID_VERSION",
    },
    {
      id: "structure-03",
      name: "Missing title",
      description:
        "Required diagram properties cannot be omitted.",
      category: "structural-validation",
      input: Object.fromEntries(
        Object.entries(architecture).filter(
          ([key]) => key !== "title"
        )
      ),
      expectedValid: false,
      expectedIssueCode: "MISSING_PROPERTY",
    },
    {
      id: "structure-04",
      name: "Unexpected property",
      description:
        "Unsupported root properties must be rejected.",
      category: "structural-validation",
      input: {
        ...architecture,
        unexpectedProperty: "unsupported",
      },
      expectedValid: false,
    },
    {
      id: "structure-05",
      name: "Incorrect expected type",
      description:
        "The expected diagram type must match the input.",
      category: "structural-validation",
      input: architecture,
      options: {
        expectedType: "timing",
      },
      expectedValid: false,
      expectedIssueCode: "UNSUPPORTED_TYPE",
    },
    {
      id: "structure-06",
      name: "Invalid title type",
      description:
        "Diagram titles must be strings.",
      category: "structural-validation",
      input: {
        ...architecture,
        title: 100,
      },
      expectedValid: false,
    }
  );

  // ======================================
  // 3. ARCHITECTURE VALIDATION
  // ======================================

  tests.push(
    {
      id: "architecture-invalid-01",
      name: "Negative canvas width",
      description:
        "Architecture dimensions must be positive.",
      category: "architecture",
      input: {
        ...architecture,
        width: -500,
      },
      expectedValid: false,
    },
    {
      id: "architecture-invalid-02",
      name: "Duplicate block identifier",
      description:
        "Architecture block IDs must be unique.",
      category: "architecture",
      input: {
        ...architecture,
        blocks: [
          { ...architecture.blocks[0] },
          { ...architecture.blocks[0] },
        ],
      },
      expectedValid: false,
      expectedIssueCode: "DUPLICATE_ID",
    },
    {
      id: "architecture-invalid-03",
      name: "Unsupported block shape",
      description:
        "Only supported technical block shapes are allowed.",
      category: "architecture",
      input: {
        ...architecture,
        blocks: [
          {
            ...architecture.blocks[0],
            shape: "unsupported-shape",
          },
        ],
      },
      expectedValid: false,
    },
    {
      id: "architecture-invalid-04",
      name: "Incomplete connection",
      description:
        "A connection requires distinct routing points.",
      category: "architecture",
      input: {
        ...architecture,
        connections: [
          {
            id: "broken-connection",
            points: [{ x: 100, y: 100 }],
            direction: "forward",
            style: "solid",
          },
        ],
      },
      expectedValid: false,
    },
    {
      id: "architecture-invalid-05",
      name: "Unsupported block color",
      description:
        "Only registered diagram colors are supported.",
      category: "architecture",
      input: {
        ...architecture,
        blocks: [
          {
            ...architecture.blocks[0],
            color: "invalid-color",
          },
        ],
      },
      expectedValid: false,
    }
  );

  // ======================================
  // 4. TIMING VALIDATION
  // ======================================

  tests.push(
    {
      id: "timing-invalid-01",
      name: "Zero timing cycles",
      description:
        "Timing diagrams require positive cycle counts.",
      category: "timing",
      input: {
        ...timing,
        totalCycles: 0,
      },
      expectedValid: false,
    },
    {
      id: "timing-invalid-02",
      name: "Stage outside timeline",
      description:
        "Stages must remain inside the available cycles.",
      category: "timing",
      input: {
        ...timing,
        sections: [
          {
            title: "Invalid timing",
            rows: [
              {
                label: "Instruction",
                stages: [
                  {
                    label: "Execution",
                    startCycle: timing.totalCycles + 1,
                    duration: 2,
                  },
                ],
              },
            ],
          },
        ],
      },
      expectedValid: false,
    },
    {
      id: "timing-invalid-03",
      name: "Overlapping stages",
      description:
        "Stages in the same row must not overlap.",
      category: "timing",
      input: {
        ...timing,
        sections: [
          {
            title: "Overlapping timing",
            rows: [
              {
                label: "Instruction",
                stages: [
                  {
                    label: "A",
                    startCycle: 1,
                    duration: 3,
                  },
                  {
                    label: "B",
                    startCycle: 2,
                    duration: 2,
                  },
                ],
              },
            ],
          },
        ],
      },
      expectedValid: false,
    },
    {
      id: "timing-invalid-04",
      name: "Negative stage duration",
      description:
        "Stage duration must be positive.",
      category: "timing",
      input: {
        ...timing,
        sections: [
          {
            title: "Invalid duration",
            rows: [
              {
                label: "Instruction",
                stages: [
                  {
                    label: "A",
                    startCycle: 1,
                    duration: -2,
                  },
                ],
              },
            ],
          },
        ],
      },
      expectedValid: false,
    }
  );

  // ======================================
  // 5. DIGITAL LOGIC VALIDATION
  // ======================================

  tests.push(
    {
      id: "logic-invalid-01",
      name: "Unknown logic gate",
      description:
        "Unsupported gate symbols must be rejected.",
      category: "logic",
      input: {
        ...logic,
        gates: [
          {
            ...logic.gates[0],
            type: "UNKNOWN",
          },
        ],
      },
      expectedValid: false,
    },
    {
      id: "logic-invalid-02",
      name: "Invalid NOT gate input count",
      description:
        "A NOT gate requires one input.",
      category: "logic",
      input: {
        ...logic,
        gates: [
          {
            ...logic.gates[0],
            type: "NOT",
            inputCount: 3,
          },
        ],
      },
      expectedValid: false,
    },
    {
      id: "logic-invalid-03",
      name: "Duplicate logic gate IDs",
      description:
        "Gate identifiers must be unique.",
      category: "logic",
      input: {
        ...logic,
        gates: [
          { ...logic.gates[0] },
          { ...logic.gates[0] },
        ],
      },
      expectedValid: false,
    }
  );

  // ======================================
  // 6. ELECTRONIC CIRCUIT VALIDATION
  // ======================================

  tests.push(
    {
      id: "circuit-invalid-01",
      name: "Unknown circuit symbol",
      description:
        "Unregistered component symbols are invalid.",
      category: "circuit",
      input: {
        ...circuit,
        components: [
          {
            ...circuit.components[0],
            type: "unknown-component",
          },
        ],
      },
      expectedValid: false,
    },
    {
      id: "circuit-invalid-02",
      name: "Unsupported component rotation",
      description:
        "Circuit rotations must use supported angles.",
      category: "circuit",
      input: {
        ...circuit,
        components: [
          {
            ...circuit.components[0],
            rotation: 45,
          },
        ],
      },
      expectedValid: false,
    },
    {
      id: "circuit-invalid-03",
      name: "Missing component reference",
      description:
        "Circuit wires cannot reference nonexistent components.",
      category: "circuit",
      input: {
        ...circuit,
        wires: [
          {
            id: "invalid-wire",
            points: [
              { x: 100, y: 100 },
              { x: 200, y: 100 },
            ],
            from: {
              componentId: "missing-component",
              pinId: "missing-pin",
            },
          },
        ],
      },
      expectedValid: false,
    }
  );

  // ======================================
  // 7. DATA STRUCTURE VALIDATION
  // ======================================

  tests.push(
    {
      id: "data-structure-invalid-01",
      name: "Unsupported data structure",
      description:
        "Unknown structure kinds must be rejected.",
      category: "data-structure",
      input: {
        ...dataStructure,
        kind: "unknown-structure",
      },
      expectedValid: false,
    },
    {
      id: "data-structure-invalid-02",
      name: "Missing edge target",
      description:
        "Edges must reference existing nodes.",
      category: "data-structure",
      input: {
        ...dataStructure,
        edges: [
          {
            id: "invalid-edge",
            from: {
              nodeId: "missing-node-a",
              side: "right",
            },
            to: {
              nodeId: "missing-node-b",
              side: "left",
            },
            direction: "forward",
          },
        ],
      },
      expectedValid: false,
    },
    {
      id: "data-structure-invalid-03",
      name: "Invalid node shape",
      description:
        "Data structure nodes require supported shapes.",
      category: "data-structure",
      input: {
        ...dataStructure,
        nodes: [
          {
            ...dataStructure.nodes[0],
            shape: "unsupported-shape",
          },
        ],
      },
      expectedValid: false,
    }
  );

  // ======================================
  // 8. WAVEFORM VALIDATION
  // ======================================

  tests.push(
    {
      id: "waveform-invalid-01",
      name: "Reversed waveform time range",
      description:
        "End time must exceed start time.",
      category: "waveform",
      input: {
        ...waveform,
        startTime: 10,
        endTime: 0,
      },
      expectedValid: false,
    },
    {
      id: "waveform-invalid-02",
      name: "Zero waveform tick interval",
      description:
        "Time intervals must be positive.",
      category: "waveform",
      input: {
        ...waveform,
        tickInterval: 0,
      },
      expectedValid: false,
    },
    {
      id: "waveform-invalid-03",
      name: "Unsupported digital level",
      description:
        "Digital signals support 0, 1, X and Z.",
      category: "waveform",
      input: {
        ...waveform,
        traces: [
          {
            id: "invalid-trace",
            type: "digital",
            label: "Invalid signal",
            segments: [
              {
                startTime: waveform.startTime,
                endTime: waveform.endTime,
                level: "7",
              },
            ],
          },
        ],
      },
      expectedValid: false,
    },
    {
      id: "waveform-invalid-04",
      name: "Missing measurement trace",
      description:
        "Measurements must reference existing traces.",
      category: "waveform",
      input: {
        ...waveform,
        measurements: [
          {
            id: "invalid-measurement",
            label: "Invalid measurement",
            startTime: waveform.startTime,
            endTime: waveform.endTime,
            traceId: "missing-trace",
          },
        ],
      },
      expectedValid: false,
    }
  );

  // ======================================
  // 9. MATHEMATICAL GRAPH VALIDATION
  // ======================================

  tests.push(
    {
      id: "graph-invalid-01",
      name: "Reversed graph axis",
      description:
        "Axis maximum must exceed minimum.",
      category: "mathematical-graph",
      input: {
        ...graph,
        xAxis: {
          ...graph.xAxis,
          minimum: 10,
          maximum: -10,
        },
      },
      expectedValid: false,
    },
    {
      id: "graph-invalid-02",
      name: "Invalid logarithmic axis",
      description:
        "Logarithmic axes require positive ranges.",
      category: "mathematical-graph",
      input: {
        ...graph,
        xAxis: {
          ...graph.xAxis,
          scale: "logarithmic",
          minimum: -5,
          maximum: 10,
        },
      },
      expectedValid: false,
    },
    {
      id: "graph-invalid-03",
      name: "Unsupported mathematical expression",
      description:
        "Unknown functions must be rejected.",
      category: "mathematical-graph",
      input: {
        ...graph,
        series: [
          {
            id: "invalid-function",
            type: "function",
            label: "Invalid function",
            expression: "unknownFunction(x)",
            domainMinimum: -5,
            domainMaximum: 5,
          },
        ],
      },
      expectedValid: false,
      expectedIssueCode: "INVALID_EXPRESSION",
    },
    {
      id: "graph-invalid-04",
      name: "Missing shaded-region curve",
      description:
        "Shaded regions require existing curves.",
      category: "mathematical-graph",
      input: {
        ...graph,
        regions: [
          {
            id: "invalid-region",
            type: "between-curves",
            upperSeriesId: "missing-curve",
            baseline: 0,
            xMinimum: 0,
            xMaximum: 1,
          },
        ],
      },
      expectedValid: false,
      expectedIssueCode: "INVALID_REFERENCE",
    },
    {
      id: "graph-invalid-05",
      name: "Excessive function samples",
      description:
        "Function sampling must obey complexity limits.",
      category: "mathematical-graph",
      input: {
        ...graph,
        series: [
          {
            id: "oversampled-function",
            type: "function",
            label: "Oversampled function",
            expression: "x^2",
            domainMinimum: -5,
            domainMaximum: 5,
            sampleCount: 50001,
          },
        ],
      },
      expectedValid: false,
    },
    {
      id: "graph-invalid-06",
      name: "Reversed bar boundaries",
      description:
        "Bar end positions must exceed start positions.",
      category: "mathematical-graph",
      input: {
        ...graph,
        series: [
          {
            id: "invalid-bar-series",
            type: "bar",
            label: "Invalid bar",
            bars: [
              {
                id: "bar-1",
                xStart: 3,
                xEnd: 1,
                value: 5,
              },
            ],
          },
        ],
      },
      expectedValid: false,
    }
  );

  // ======================================
  // 10. STRUCTURAL SAFETY TESTS
  // ======================================

  const circularObject:
    Record<string, unknown> = {
      version: 1,
      type: "architecture",
    };

  circularObject.self = circularObject;

  let deeplyNested: unknown = "end";

  for (
    let index = 0;
    index <
      ACADEMIC_DIAGRAM_VALIDATION_LIMITS
        .maximumDepth + 5;
    index++
  ) {
    deeplyNested = {
      child: deeplyNested,
    };
  }

  let getterInvocations = 0;

  const accessorObject = {
    ...architecture,
  };

  Object.defineProperty(
    accessorObject,
    "unexpectedAccessor",
    {
      enumerable: true,
      get() {
        getterInvocations += 1;
        return "unexpected";
      },
    }
  );

  tests.push(
    {
      id: "safety-01",
      name: "Circular object reference",
      description:
        "Circular structures must be rejected.",
      category: "safety",
      input: circularObject,
      expectedValid: false,
    },
    {
      id: "safety-02",
      name: "Unsafe prototype property",
      description:
        "Unsafe prototype-related keys must be rejected.",
      category: "safety",
      input:
        '{"version":1,"type":"architecture","__proto__":{"polluted":true}}',
      expectedValid: false,
      expectedIssueCode: "UNSAFE_PROPERTY",
    },
    {
      id: "safety-03",
      name: "Unsafe constructor property",
      description:
        "Constructor properties are prohibited.",
      category: "safety",
      input:
        '{"version":1,"type":"architecture","constructor":{}}',
      expectedValid: false,
      expectedIssueCode: "UNSAFE_PROPERTY",
    },
    {
      id: "safety-04",
      name: "Non-finite number",
      description:
        "Infinity must not be accepted.",
      category: "safety",
      input: {
        ...architecture,
        width: Infinity,
      },
      expectedValid: false,
    },
    {
      id: "safety-05",
      name: "NaN coordinate",
      description:
        "NaN must not be accepted.",
      category: "safety",
      input: {
        ...architecture,
        blocks: [
          {
            ...architecture.blocks[0],
            x: NaN,
          },
        ],
      },
      expectedValid: false,
    },
    {
      id: "safety-06",
      name: "Object accessor property",
      description:
        "Accessor properties must be rejected.",
      category: "safety",
      input: accessorObject,
      expectedValid: false,
    },
    {
      id: "safety-07",
      name: "Function property",
      description:
        "Diagram objects must contain JSON-compatible data.",
      category: "safety",
      input: {
        ...architecture,
        unexpectedFunction: () => true,
      },
      expectedValid: false,
    }
  );

  // This variable is reserved for a future
  // getter-execution assertion in the test runner.
  void getterInvocations;

  // ======================================
  // 11. COMPLEXITY LIMIT TESTS
  // ======================================

  tests.push(
    {
      id: "complexity-01",
      name: "Excessive JSON size",
      description:
        "Oversized JSON input must be rejected.",
      category: "complexity",
      input: " ".repeat(
        ACADEMIC_DIAGRAM_VALIDATION_LIMITS
          .maximumJsonBytes + 1
      ),
      expectedValid: false,
      expectedIssueCode: "LIMIT_EXCEEDED",
    },
    {
      id: "complexity-02",
      name: "Excessive object depth",
      description:
        "Deeply nested objects must be rejected.",
      category: "complexity",
      input: deeplyNested,
      expectedValid: false,
      expectedIssueCode: "LIMIT_EXCEEDED",
    },
    {
      id: "complexity-03",
      name: "Excessive string length",
      description:
        "Strings must obey the universal length limit.",
      category: "complexity",
      input: {
        ...architecture,
        title: "A".repeat(
          ACADEMIC_DIAGRAM_VALIDATION_LIMITS
            .maximumStringLength + 1
        ),
      },
      expectedValid: false,
    },
    {
      id: "complexity-04",
      name: "Excessive array length",
      description:
        "Arrays must obey universal size limits.",
      category: "complexity",
      input: {
        ...architecture,
        blocks: Array.from(
          {
            length:
              ACADEMIC_DIAGRAM_VALIDATION_LIMITS
                .maximumArrayLength + 1,
          },
          () => null
        ),
      },
      expectedValid: false,
    },
    {
      id: "complexity-05",
      name: "Excessive canvas dimensions",
      description:
        "Canvas dimensions must remain within limits.",
      category: "complexity",
      input: {
        ...architecture,
        width: 100000,
        height: 100000,
      },
      expectedValid: false,
    }
  );

  // ======================================
  // 12. STRICT VALIDATION MODE
  // ======================================

  function createOutsideCanvasDiagram() {
    return {
      ...cloneFixture(architecture),
      blocks: [
        {
          ...architecture.blocks[0],
          x: architecture.width + 100,
        },
      ],
    };
  }

  tests.push(
    {
      id: "strict-mode-01",
      name: "Outside canvas in normal mode",
      description:
        "An outside-canvas warning is permitted in normal mode.",
      category: "strict-mode",
      input: createOutsideCanvasDiagram(),
      expectedValid: true,
      expectedIssueCode: "OUTSIDE_CANVAS",
      options: {
        strict: false,
      },
    },
    {
      id: "strict-mode-02",
      name: "Outside canvas in strict mode",
      description:
        "The same warning becomes an error in strict mode.",
      category: "strict-mode",
      input: createOutsideCanvasDiagram(),
      expectedValid: false,
      expectedIssueCode: "OUTSIDE_CANVAS",
      options: {
        strict: true,
      },
    }
  );

  // ======================================
  // 13. INPUT CONSISTENCY TESTS
  // ======================================

  tests.push(
    {
      id: "consistency-01",
      name: "Valid architecture object",
      description:
        "A valid diagram object should be accepted.",
      category: "input-consistency",
      input: cloneFixture(architecture),
      expectedValid: true,
    },
    {
      id: "consistency-02",
      name: "Valid architecture JSON",
      description:
        "The equivalent JSON should also be accepted.",
      category: "input-consistency",
      input: JSON.stringify(architecture),
      expectedValid: true,
    },
    {
      id: "consistency-03",
      name: "Invalid architecture object",
      description:
        "Invalid object data must be rejected.",
      category: "input-consistency",
      input: {
        ...architecture,
        version: 999,
      },
      expectedValid: false,
      expectedIssueCode: "INVALID_VERSION",
    },
    {
      id: "consistency-04",
      name: "Invalid architecture JSON",
      description:
        "Equivalent invalid JSON must be rejected.",
      category: "input-consistency",
      input: JSON.stringify({
        ...architecture,
        version: 999,
      }),
      expectedValid: false,
      expectedIssueCode: "INVALID_VERSION",
    }
  );

  return tests;
}
