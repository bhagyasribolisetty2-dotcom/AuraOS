
import type {
  MathematicalGraphDiagram,
} from "./types/academicDiagram";

// ========================================
// COMMON GRAPH CONFIGURATION
// ========================================

function createGraph(
  configuration: Partial<MathematicalGraphDiagram>
): MathematicalGraphDiagram {
  return {
    version: 1,
    type: "mathematical-graph",
    kind: "cartesian",
    title: "Mathematical Graph",
    width: 800,
    height: 480,

    xAxis: {
      label: "x",
      minimum: -5,
      maximum: 5,
      showGrid: true,
    },

    yAxis: {
      label: "y",
      minimum: -5,
      maximum: 5,
      showGrid: true,
    },

    series: [],
    markedPoints: [],
    referenceLines: [],
    regions: [],
    annotations: [],
    vectors: [],

    showLegend: true,
    showOrigin: true,

    ...configuration,
  };
}

// ========================================
// TEST 34: POLYNOMIAL FUNCTIONS
// ========================================

const polynomialGraph = createGraph({
  kind: "polynomial",
  title: "Polynomial Functions",

  yAxis: {
    label: "f(x)",
    minimum: -10,
    maximum: 25,
  },

  series: [
    {
      id: "quadratic",
      type: "function",
      label: "y = x^2",
      expression: "x^2",
      domainMinimum: -5,
      domainMaximum: 5,
      color: "blue",
    },
    {
      id: "cubic",
      type: "function",
      label: "y = x^3 - 3x",
      expression: "x^3 - 3*x",
      domainMinimum: -5,
      domainMaximum: 5,
      color: "green",
    },
  ],

  markedPoints: [
    {
      id: "vertex",
      x: 0,
      y: 0,
      label: "Vertex",
      showCoordinates: true,
      labelPosition: "right",
    },
  ],
});

// ========================================
// TEST 35: TRIGONOMETRIC FUNCTIONS
// ========================================

const trigonometricGraph = createGraph({
  kind: "trigonometric",
  title: "Sine and Cosine Functions",

  xAxis: {
    label: "Angle",
    unit: "rad",
    minimum: -2 * Math.PI,
    maximum: 2 * Math.PI,
    tickInterval: Math.PI / 2,
    tickFormat: "pi",
  },

  yAxis: {
    label: "Amplitude",
    minimum: -1.5,
    maximum: 1.5,
    tickInterval: 0.5,
  },

  series: [
    {
      id: "sine",
      type: "function",
      label: "sin(x)",
      expression: "sin(x)",
      domainMinimum: -2 * Math.PI,
      domainMaximum: 2 * Math.PI,
      color: "blue",
    },
    {
      id: "cosine",
      type: "function",
      label: "cos(x)",
      expression: "cos(x)",
      domainMinimum: -2 * Math.PI,
      domainMaximum: 2 * Math.PI,
      color: "green",
      lineStyle: "dashed",
    },
  ],
});

// ========================================
// TEST 36: EXPONENTIAL FUNCTIONS
// ========================================

const exponentialGraph = createGraph({
  kind: "exponential",
  title: "Exponential Growth and Decay",

  xAxis: {
    label: "Time",
    minimum: 0,
    maximum: 5,
  },

  yAxis: {
    label: "Value",
    minimum: 0,
    maximum: 15,
  },

  series: [
    {
      id: "growth",
      type: "function",
      label: "Growth: e^(0.5x)",
      expression: "exp(0.5*x)",
      domainMinimum: 0,
      domainMaximum: 5,
      color: "green",
    },
    {
      id: "decay",
      type: "function",
      label: "Decay: 10e^(-0.5x)",
      expression: "10*exp(-0.5*x)",
      domainMinimum: 0,
      domainMaximum: 5,
      color: "red",
    },
  ],
});

// ========================================
// TEST 37: LOGARITHMIC FUNCTIONS
// ========================================

const logarithmicGraph = createGraph({
  kind: "logarithmic",
  title: "Natural and Common Logarithms",

  xAxis: {
    label: "x",
    minimum: 0,
    maximum: 10,
  },

  yAxis: {
    label: "Logarithm",
    minimum: -5,
    maximum: 3,
  },

  series: [
    {
      id: "natural-log",
      type: "function",
      label: "ln(x)",
      expression: "ln(x)",
      domainMinimum: 0.01,
      domainMaximum: 10,
      color: "blue",
      sampleCount: 1000,
    },
    {
      id: "common-log",
      type: "function",
      label: "log10(x)",
      expression: "log10(x)",
      domainMinimum: 0.01,
      domainMaximum: 10,
      color: "purple",
      sampleCount: 1000,
    },
  ],

  markedPoints: [
    {
      id: "common-root",
      x: 1,
      y: 0,
      label: "Common root",
      showCoordinates: true,
    },
  ],
});

// ========================================
// TEST 38: RATIONAL FUNCTIONS
// ========================================

const rationalGraph = createGraph({
  kind: "rational",
  title: "Reciprocal Function and Asymptotes",

  series: [
    {
      id: "reciprocal",
      type: "function",
      label: "y = 1/x",
      expression: "1/x",
      domainMinimum: -5,
      domainMaximum: 5,
      sampleCount: 1000,
      discontinuities: [0],
      color: "blue",
    },
  ],

  referenceLines: [
    {
      id: "vertical-asymptote",
      orientation: "vertical",
      value: 0,
      label: "x = 0",
      color: "red",
      lineStyle: "dashed",
    },
    {
      id: "horizontal-asymptote",
      orientation: "horizontal",
      value: 0,
      label: "y = 0",
      color: "red",
      lineStyle: "dashed",
    },
  ],
});

// ========================================
// TEST 39: PARAMETRIC CURVES
// ========================================

const parametricGraph = createGraph({
  kind: "parametric",
  title: "Circle and Ellipse",

  equalAspectRatio: true,

  series: [
    {
      id: "circle",
      type: "parametric",
      label: "Circle: radius 3",
      xExpression: "3*cos(t)",
      yExpression: "3*sin(t)",
      parameterMinimum: 0,
      parameterMaximum: 2 * Math.PI,
      color: "blue",
    },
    {
      id: "ellipse",
      type: "parametric",
      label: "Ellipse: a = 4, b = 2",
      xExpression: "4*cos(t)",
      yExpression: "2*sin(t)",
      parameterMinimum: 0,
      parameterMaximum: 2 * Math.PI,
      color: "green",
    },
  ],
});

// ========================================
// TEST 40: AREA UNDER A CURVE
// ========================================

const integrationGraph = createGraph({
  kind: "calculus",
  title: "Definite Integral of x^2 from 0 to 2",

  xAxis: {
    label: "x",
    minimum: -1,
    maximum: 3,
  },

  yAxis: {
    label: "y",
    minimum: -1,
    maximum: 10,
  },

  series: [
    {
      id: "integral-curve",
      type: "function",
      label: "y = x^2",
      expression: "x^2",
      domainMinimum: -1,
      domainMaximum: 3,
      color: "blue",
    },
  ],

  regions: [
    {
      id: "integral-area",
      type: "between-curves",
      upperSeriesId: "integral-curve",
      baseline: 0,
      xMinimum: 0,
      xMaximum: 2,
      color: "blue",
      opacity: 0.25,
      label: "Area = 8/3",
    },
  ],

  referenceLines: [
    {
      id: "upper-bound",
      orientation: "vertical",
      value: 2,
      label: "x = 2",
    },
  ],

  annotations: [
    {
      id: "area-label",
      text: "Area = 8/3",
      x: 1.6,
      y: 0.65,
      color: "blue",
    },
  ],
});

// ========================================
// TEST 41: AREA BETWEEN CURVES
// ========================================

const betweenCurvesGraph = createGraph({
  kind: "calculus",
  title: "Area Between y = x and y = x^2",

  xAxis: {
    label: "x",
    minimum: -0.5,
    maximum: 1.5,
    tickInterval: 0.25,
  },

  yAxis: {
    label: "y",
    minimum: -0.5,
    maximum: 2.5,
    tickInterval: 0.5,
  },

  series: [
    {
      id: "linear",
      type: "function",
      label: "y = x",
      expression: "x",
      domainMinimum: -0.5,
      domainMaximum: 1.5,
      color: "green",
    },
    {
      id: "quadratic",
      type: "function",
      label: "y = x^2",
      expression: "x^2",
      domainMinimum: -0.5,
      domainMaximum: 1.5,
      color: "blue",
    },
  ],

  regions: [
    {
      id: "bounded-area",
      type: "between-curves",
      upperSeriesId: "linear",
      lowerSeriesId: "quadratic",
      xMinimum: 0,
      xMaximum: 1,
      color: "green",
      opacity: 0.3,
    },
  ],

  markedPoints: [
    {
      id: "intersection-1",
      x: 0,
      y: 0,
      showCoordinates: true,
      labelPosition: "below",
    },
    {
      id: "intersection-2",
      x: 1,
      y: 1,
      showCoordinates: true,
      labelPosition: "right",
    },
  ],

  annotations: [
    {
      id: "bounded-area-label",
      text: "Area = 1/6",
      x: 0.5,
      y: 1.5,
      target: {
        x: 0.5,
        y: 0.375,
      },
    },
  ],
});

// ========================================
// TEST 42: SCATTER AND REGRESSION
// ========================================

const scatterGraph = createGraph({
  kind: "regression",
  title: "Scatter Plot with Illustrative Trend Line",

  xAxis: {
    label: "Study hours",
    minimum: 0,
    maximum: 10,
  },

  yAxis: {
    label: "Exam score",
    minimum: 0,
    maximum: 100,
  },

  series: [
    {
      id: "observations",
      type: "scatter",
      label: "Sample observations",
      color: "blue",
      pointSize: 5,
      points: [
        { x: 1, y: 32 },
        { x: 2, y: 43 },
        { x: 3, y: 39 },
        { x: 4, y: 57 },
        { x: 5, y: 60 },
        { x: 6, y: 72 },
        { x: 7, y: 75 },
        { x: 8, y: 83 },
        { x: 9, y: 91 },
      ],
    },
    {
      id: "trend",
      type: "function",
      label: "Illustrative trend: y = 7.5x + 25",
      expression: "7.5*x+25",
      domainMinimum: 0,
      domainMaximum: 10,
      color: "red",
      lineStyle: "dashed",
    },
  ],
});

// ========================================
// TEST 43: BAR CHART
// ========================================

const barGraph = createGraph({
  kind: "statistics",
  title: "Positive and Negative Numerical Values",

  xAxis: {
    label: "Observation",
    minimum: 0,
    maximum: 6,
    tickInterval: 1,
  },

  yAxis: {
    label: "Value",
    minimum: -30,
    maximum: 50,
    tickInterval: 10,
  },

  series: [
    {
      id: "values",
      type: "bar",
      label: "Observed values",

      bars: [30, -20, 45, -10, 25].map(
        (value, index) => ({
          id: `bar-${index}`,
          xStart: index + 0.65,
          xEnd: index + 1.35,
          value,
          baseline: 0,
          label: String(value),
          color: value < 0
            ? "red"
            : "green",
        })
      ),
    },
  ],
});

// ========================================
// TEST 44: HISTOGRAM
// ========================================

const histogramGraph = createGraph({
  kind: "histogram",
  title: "Frequency Distribution Histogram",

  xAxis: {
    label: "Marks",
    minimum: 0,
    maximum: 100,
    tickInterval: 10,
  },

  yAxis: {
    label: "Frequency",
    minimum: 0,
    maximum: 30,
    tickInterval: 5,
  },

  series: [
    {
      id: "frequency",
      type: "bar",
      label: "Frequency",
      color: "blue",

      bars: [2, 4, 8, 15, 22, 27, 19, 12, 6, 3].map(
        (value, index) => ({
          id: `bin-${index}`,
          xStart: index * 10,
          xEnd: (index + 1) * 10,
          value,
          baseline: 0,
          label: String(value),
        })
      ),
    },
  ],
});

// ========================================
// TEST 45: VECTOR ADDITION
// ========================================

const vectorGraph = createGraph({
  kind: "coordinate-geometry",
  title: "Vector Addition and Parallelogram Law",

  equalAspectRatio: true,

  xAxis: {
    label: "x",
    minimum: -1,
    maximum: 7,
  },

  yAxis: {
    label: "y",
    minimum: -1,
    maximum: 6,
  },

  regions: [
    {
      id: "parallelogram",
      type: "polygon",
      color: "purple",
      opacity: 0.12,

      points: [
        { x: 0, y: 0 },
        { x: 4, y: 1 },
        { x: 6, y: 4 },
        { x: 2, y: 3 },
      ],
    },
  ],

  vectors: [
    {
      id: "vector-a",
      start: { x: 0, y: 0 },
      end: { x: 4, y: 1 },
      label: "A",
      color: "blue",
    },
    {
      id: "vector-b",
      start: { x: 0, y: 0 },
      end: { x: 2, y: 3 },
      label: "B",
      color: "green",
    },
    {
      id: "resultant",
      start: { x: 0, y: 0 },
      end: { x: 6, y: 4 },
      label: "A + B",
      color: "red",
    },
  ],

  markedPoints: [
    {
      id: "resultant-point",
      x: 6,
      y: 4,
      showCoordinates: true,
      labelPosition: "above",
    },
  ],
});

// ========================================
// TEST 46: ALGORITHM COMPLEXITY
// ========================================

const complexityGraph = createGraph({
  kind: "algorithm-complexity",
  title: "Algorithm Time Complexity Comparison",

  xAxis: {
    label: "Input size (n)",
    minimum: 1,
    maximum: 10,
  },

  yAxis: {
    label: "Relative operations",
    minimum: 0,
    maximum: 100,
  },

  series: [
    {
      id: "constant",
      type: "function",
      label: "O(1)",
      expression: "1",
      domainMinimum: 1,
      domainMaximum: 10,
      color: "neutral",
    },
    {
      id: "logarithmic",
      type: "function",
      label: "O(log n)",
      expression: "log2(x)",
      domainMinimum: 1,
      domainMaximum: 10,
      color: "green",
    },
    {
      id: "linear",
      type: "function",
      label: "O(n)",
      expression: "x",
      domainMinimum: 1,
      domainMaximum: 10,
      color: "blue",
    },
    {
      id: "linearithmic",
      type: "function",
      label: "O(n log n)",
      expression: "x*log2(x)",
      domainMinimum: 1,
      domainMaximum: 10,
      color: "purple",
    },
    {
      id: "quadratic",
      type: "function",
      label: "O(n^2)",
      expression: "x^2",
      domainMinimum: 1,
      domainMaximum: 10,
      color: "orange",
    },
    {
      id: "exponential",
      type: "function",
      label: "O(2^n)",
      expression: "2^x",
      domainMinimum: 1,
      domainMaximum: 10,
      color: "red",
    },
  ],
});

// ========================================
// TEST 47: LOGARITHMIC AXIS
// ========================================

const frequencyGraph = createGraph({
  kind: "frequency-response",
  title: "RC Low-Pass Filter Frequency Response",

  xAxis: {
    label: "Frequency",
    unit: "Hz",
    minimum: 10,
    maximum: 100000,
    scale: "logarithmic",
  },

  yAxis: {
    label: "Gain",
    unit: "dB",
    minimum: -45,
    maximum: 5,
    tickInterval: 5,
  },

  series: [
    {
      id: "frequency-response",
      type: "data",
      label: "Cutoff frequency = 1000 Hz",
      color: "blue",

      points: Array.from(
        { length: 401 },
        (_, index) => {
          const frequency =
            10 ** (1 + index / 100);

          return {
            x: frequency,
            y: -10 * Math.log10(
              1 + (frequency / 1000) ** 2
            ),
          };
        }
      ),
    },
  ],

  referenceLines: [
    {
      id: "cutoff",
      orientation: "vertical",
      value: 1000,
      label: "Cutoff",
      color: "red",
    },
  ],

  markedPoints: [
    {
      id: "cutoff-point",
      x: 1000,
      y: -10 * Math.log10(2),
      label: "-3 dB",
      labelPosition: "below",
    },
  ],
});

// ========================================
// TEST 48: PIECEWISE FUNCTION
// ========================================

const piecewiseGraph = createGraph({
  kind: "cartesian",
  title: "Piecewise Function with Open and Closed Points",

  series: [
    {
      id: "left-piece",
      type: "function",
      label: "y = x + 1, x < 0",
      expression: "x+1",
      domainMinimum: -5,
      domainMaximum: 0,
      color: "blue",
    },
    {
      id: "right-piece",
      type: "function",
      label: "y = 2, x >= 0",
      expression: "2",
      domainMinimum: 0,
      domainMaximum: 5,
      color: "green",
    },
  ],

  markedPoints: [
    {
      id: "open-point",
      x: 0,
      y: 1,
      marker: "open",
      color: "blue",
      label: "Excluded",
      labelPosition: "left",
    },
    {
      id: "closed-point",
      x: 0,
      y: 2,
      marker: "filled",
      color: "green",
      label: "Included",
      labelPosition: "right",
    },
  ],
});

// ========================================
// TEST 49: INVALID EXPRESSION
// EXPECTED RESULT: ERROR FALLBACK
// ========================================

const invalidExpressionGraph = createGraph({
  title: "Intentional Invalid Expression Test",

  series: [
    {
      id: "invalid-expression",
      type: "function",
      label: "Unsupported expression",
      expression: "unknownFunction(x)",
      domainMinimum: -5,
      domainMaximum: 5,
    },
  ],
});

// ========================================
// EXPORT ALL MATHEMATICAL GRAPH TESTS
// ========================================

export const mathematicalGraphTestDiagrams:
  MathematicalGraphDiagram[] = [
    polynomialGraph,
    trigonometricGraph,
    exponentialGraph,
    logarithmicGraph,
    rationalGraph,
    parametricGraph,
    integrationGraph,
    betweenCurvesGraph,
    scatterGraph,
    barGraph,
    histogramGraph,
    vectorGraph,
    complexityGraph,
    frequencyGraph,
    piecewiseGraph,
    invalidExpressionGraph,
  ];
