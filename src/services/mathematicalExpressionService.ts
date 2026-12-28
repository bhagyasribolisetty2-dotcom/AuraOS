
import type {
  GraphCoordinate,
  GraphFunctionSeries,
  GraphParametricSeries,
} from "../types/academicDiagram";

// ========================================
// EXPRESSION ENGINE LIMITS
// ========================================

export const EXPRESSION_LIMITS = {
  maximumLength: 1000,
  maximumTokens: 256,
  maximumDepth: 32,
  minimumSamples: 2,
  defaultSamples: 400,
  maximumSamples: 5000,
} as const;

// ========================================
// SUPPORTED VARIABLES
// ========================================

export type MathematicalVariable =
  | "x"
  | "t";

// ========================================
// SUPPORTED CONSTANTS
// ========================================

const CONSTANTS = new Map<string, number>([
  ["pi", Math.PI],
  ["e", Math.E],
]);

// ========================================
// ALLOWED MATHEMATICAL FUNCTIONS
// ========================================

const FUNCTIONS = new Map<
  string,
  (value: number) => number
>([
  ["sin", Math.sin],
  ["cos", Math.cos],
  ["tan", Math.tan],

  ["asin", Math.asin],
  ["acos", Math.acos],
  ["atan", Math.atan],

  ["sinh", Math.sinh],
  ["cosh", Math.cosh],
  ["tanh", Math.tanh],

  ["sqrt", Math.sqrt],
  ["cbrt", Math.cbrt],

  ["abs", Math.abs],
  ["exp", Math.exp],

  ["ln", Math.log],
  ["log", Math.log],
  ["log10", Math.log10],
  ["log2", Math.log2],

  ["floor", Math.floor],
  ["ceil", Math.ceil],
  ["round", Math.round],
  ["sign", Math.sign],

  ["sec", (value) => 1 / Math.cos(value)],
  ["csc", (value) => 1 / Math.sin(value)],
  ["cot", (value) => 1 / Math.tan(value)],
]);

// ========================================
// TOKEN TYPES
// ========================================

type Token =
  | {
      type: "number";
      value: number;
    }
  | {
      type: "identifier";
      value: string;
    }
  | {
      type: "operator";
      value: string;
    }
  | {
      type: "end";
    };

// ========================================
// EXPRESSION NODE
// ========================================

type ExpressionNode =
  | {
      type: "number";
      value: number;
    }
  | {
      type: "variable";
    }
  | {
      type: "unary";
      operator: "+" | "-";
      operand: ExpressionNode;
    }
  | {
      type: "binary";
      operator: string;
      left: ExpressionNode;
      right: ExpressionNode;
    }
  | {
      type: "function";
      name: string;
      argument: ExpressionNode;
    };

// ========================================
// NORMALIZE MATHEMATICAL SYMBOLS
// ========================================

function normalizeExpression(
  expression: string
): string {
  if (
    typeof expression !== "string" ||
    expression.length >
      EXPRESSION_LIMITS.maximumLength
  ) {
    throw new Error(
      "Invalid mathematical expression length."
    );
  }

  const normalized = expression
    .replace(/π/g, "pi")
    .replace(/−/g, "-")
    .replace(/[×·]/g, "*")
    .replace(/÷/g, "/")
    .replace(/²/g, "^2")
    .replace(/³/g, "^3")
    .replace(/\*\*/g, "^")
    .trim();

  if (
    !normalized ||
    normalized.length >
      EXPRESSION_LIMITS.maximumLength
  ) {
    throw new Error(
      "Mathematical expression is empty or too long."
    );
  }

  return normalized;
}

// ========================================
// TOKENIZE EXPRESSION
// ========================================

function tokenizeExpression(
  expression: string
): Token[] {
  const source =
    normalizeExpression(expression);

  const tokens: Token[] = [];

  let position = 0;

  while (position < source.length) {
    if (
      tokens.length >=
      EXPRESSION_LIMITS.maximumTokens
    ) {
      throw new Error(
        "Mathematical expression is too complex."
      );
    }

    const remaining =
      source.slice(position);

    const whitespace =
      remaining.match(/^\s+/);

    if (whitespace) {
      position += whitespace[0].length;
      continue;
    }

    const numberMatch = remaining.match(
      /^(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?/
    );

    if (numberMatch) {
      const value =
        Number(numberMatch[0]);

      if (!Number.isFinite(value)) {
        throw new Error(
          "Invalid numerical constant."
        );
      }

      tokens.push({
        type: "number",
        value,
      });

      position += numberMatch[0].length;

      continue;
    }

    const identifierMatch =
      remaining.match(/^[a-zA-Z][a-zA-Z0-9_]*/);

    if (identifierMatch) {
      tokens.push({
        type: "identifier",
        value: identifierMatch[0],
      });

      position += identifierMatch[0].length;

      continue;
    }

    const character =
      source[position];

    if ("+-*/^()".includes(character)) {
      tokens.push({
        type: "operator",
        value: character,
      });

      position++;

      continue;
    }

    throw new Error(
      `Unsupported mathematical symbol: ${character}`
    );
  }

  tokens.push({
    type: "end",
  });

  return tokens;
}

// ========================================
// RESTRICTED MATHEMATICAL PARSER
// ========================================

class MathematicalParser {
  private position = 0;

  private readonly tokens: Token[];

  private readonly variable: MathematicalVariable;

  constructor(
    tokens: Token[],
    variable: MathematicalVariable
  ) {
    this.tokens = tokens;
    this.variable = variable;
  }

  private current(): Token {
    return (
      this.tokens[this.position] ??
      { type: "end" }
    );
  }

  private matchOperator(
    operator: string
  ): boolean {
    const token = this.current();

    if (
      token.type === "operator" &&
      token.value === operator
    ) {
      this.position++;

      return true;
    }

    return false;
  }

  private expectOperator(
    operator: string
  ): void {
    if (!this.matchOperator(operator)) {
      throw new Error(
        `Expected '${operator}'.`
      );
    }
  }

  private checkDepth(
    depth: number
  ): void {
    if (
      depth >
      EXPRESSION_LIMITS.maximumDepth
    ) {
      throw new Error(
        "Mathematical expression nesting is too deep."
      );
    }
  }

  // ======================================
  // PARSE COMPLETE EXPRESSION
  // ======================================

  parse(): ExpressionNode {
    const node =
      this.parseAddition(0);

    if (this.current().type !== "end") {
      throw new Error(
        "Unexpected mathematical expression content."
      );
    }

    return node;
  }

  // ======================================
  // ADDITION AND SUBTRACTION
  // ======================================

  private parseAddition(
    depth: number
  ): ExpressionNode {
    this.checkDepth(depth);

    let left =
      this.parseMultiplication(depth);

    while (true) {
      let operator: string;

      if (this.matchOperator("+")) {
        operator = "+";
      } else if (this.matchOperator("-")) {
        operator = "-";
      } else {
        break;
      }

      const right =
        this.parseMultiplication(depth);

      left = {
        type: "binary",
        operator,
        left,
        right,
      };
    }

    return left;
  }

  // ======================================
  // MULTIPLICATION AND DIVISION
  // ======================================

  private parseMultiplication(
    depth: number
  ): ExpressionNode {
    this.checkDepth(depth);

    let left =
      this.parseUnary(depth);

    while (true) {
      let operator: string;

      if (this.matchOperator("*")) {
        operator = "*";
      } else if (this.matchOperator("/")) {
        operator = "/";
      } else {
        break;
      }

      const right =
        this.parseUnary(depth);

      left = {
        type: "binary",
        operator,
        left,
        right,
      };
    }

    return left;
  }

  // ======================================
  // POSITIVE AND NEGATIVE EXPRESSIONS
  // ======================================

  private parseUnary(
    depth: number
  ): ExpressionNode {
    this.checkDepth(depth);

    if (this.matchOperator("+")) {
      return {
        type: "unary",
        operator: "+",
        operand:
          this.parseUnary(depth + 1),
      };
    }

    if (this.matchOperator("-")) {
      return {
        type: "unary",
        operator: "-",
        operand:
          this.parseUnary(depth + 1),
      };
    }

    return this.parsePower(depth);
  }

  // ======================================
  // EXPONENTIATION
  // ======================================

  private parsePower(
    depth: number
  ): ExpressionNode {
    this.checkDepth(depth);

    const left =
      this.parsePrimary(depth);

    if (this.matchOperator("^")) {
      return {
        type: "binary",
        operator: "^",
        left,
        right:
          this.parseUnary(depth + 1),
      };
    }

    return left;
  }

  // ======================================
  // NUMBERS, VARIABLES AND FUNCTIONS
  // ======================================

  private parsePrimary(
    depth: number
  ): ExpressionNode {
    this.checkDepth(depth);

    const token =
      this.current();

    if (token.type === "number") {
      this.position++;

      return {
        type: "number",
        value: token.value,
      };
    }

    if (token.type === "identifier") {
      this.position++;

      const name =
        token.value;

      if (name === this.variable) {
        return {
          type: "variable",
        };
      }

      const constant =
        CONSTANTS.get(name);

      if (constant !== undefined) {
        return {
          type: "number",
          value: constant,
        };
      }

      if (FUNCTIONS.has(name)) {
        this.expectOperator("(");

        const argument =
          this.parseAddition(depth + 1);

        this.expectOperator(")");

        return {
          type: "function",
          name,
          argument,
        };
      }

      throw new Error(
        `Unsupported mathematical identifier: ${name}`
      );
    }

    if (this.matchOperator("(")) {
      const node =
        this.parseAddition(depth + 1);

      this.expectOperator(")");

      return node;
    }

    throw new Error(
      "Expected a number, variable or mathematical function."
    );
  }
}

// ========================================
// EVALUATE PARSED EXPRESSION
// ========================================

function evaluateNode(
  node: ExpressionNode,
  variableValue: number
): number {
  switch (node.type) {
    case "number":
      return node.value;

    case "variable":
      return variableValue;

    case "unary": {
      const value = evaluateNode(
        node.operand,
        variableValue
      );

      return node.operator === "-"
        ? -value
        : value;
    }

    case "binary": {
      const left = evaluateNode(
        node.left,
        variableValue
      );

      const right = evaluateNode(
        node.right,
        variableValue
      );

      if (
        !Number.isFinite(left) ||
        !Number.isFinite(right)
      ) {
        return NaN;
      }

      switch (node.operator) {
        case "+":
          return left + right;

        case "-":
          return left - right;

        case "*":
          return left * right;

        case "/":
          return right === 0
            ? NaN
            : left / right;

        case "^":
          return Math.pow(left, right);

        default:
          throw new Error(
            "Unsupported mathematical operator."
          );
      }
    }

    case "function": {
      const operation =
        FUNCTIONS.get(node.name);

      if (!operation) {
        throw new Error(
          "Unsupported mathematical function."
        );
      }

      const argument = evaluateNode(
        node.argument,
        variableValue
      );

      if (!Number.isFinite(argument)) {
        return NaN;
      }

      return operation(argument);
    }
  }
}

// ========================================
// COMPILED MATHEMATICAL EXPRESSION
// ========================================

export interface CompiledMathematicalExpression {
  expression: string;

  variable: MathematicalVariable;

  evaluate: (
    value: number
  ) => number | null;
}

// ========================================
// COMPILE EXPRESSION
// ========================================

export function compileMathematicalExpression(
  expression: string,
  variable: MathematicalVariable = "x"
): CompiledMathematicalExpression {
  if (
    variable !== "x" &&
    variable !== "t"
  ) {
    throw new Error(
      "Unsupported mathematical variable."
    );
  }

  const tokens =
    tokenizeExpression(expression);

  const parser =
    new MathematicalParser(
      tokens,
      variable
    );

  const tree =
    parser.parse();

  return {
    expression,

    variable,

    evaluate(value) {
      if (!Number.isFinite(value)) {
        return null;
      }

      const result =
        evaluateNode(tree, value);

      return Number.isFinite(result)
        ? result
        : null;
    },
  };
}

// ========================================
// VALIDATE EXPRESSION
// ========================================

export function validateMathematicalExpression(
  expression: string,
  variable: MathematicalVariable = "x"
): boolean {
  try {
    compileMathematicalExpression(
      expression,
      variable
    );

    return true;
  } catch {
    return false;
  }
}

// ========================================
// VALIDATE SAMPLING PARAMETERS
// ========================================

function validateSamplingRange(
  minimum: number,
  maximum: number,
  sampleCount: number
): void {
  if (
    !Number.isFinite(minimum) ||
    !Number.isFinite(maximum) ||
    maximum <= minimum ||
    !Number.isFinite(maximum - minimum)
  ) {
    throw new Error(
      "Invalid mathematical sampling range."
    );
  }

  if (
    !Number.isInteger(sampleCount) ||
    sampleCount <
      EXPRESSION_LIMITS.minimumSamples ||
    sampleCount >
      EXPRESSION_LIMITS.maximumSamples
  ) {
    throw new Error(
      "Invalid mathematical sample count."
    );
  }
}

// ========================================
// SAMPLE MATHEMATICAL FUNCTION
// ========================================

export function sampleMathematicalFunction(
  series: GraphFunctionSeries
): Array<GraphCoordinate | null> {
  const sampleCount =
    series.sampleCount ??
    EXPRESSION_LIMITS.defaultSamples;

  validateSamplingRange(
    series.domainMinimum,
    series.domainMaximum,
    sampleCount
  );

  const compiled =
    compileMathematicalExpression(
      series.expression,
      "x"
    );

  const discontinuities =
    series.discontinuities ?? [];

  if (
    discontinuities.length > 256 ||
    discontinuities.some(
      (value) => !Number.isFinite(value)
    )
  ) {
    throw new Error(
      "Invalid function discontinuities."
    );
  }

  const points:
    Array<GraphCoordinate | null> = [];

  let previousX:
    number | null = null;

  const range =
    series.domainMaximum -
    series.domainMinimum;

  for (
    let index = 0;
    index < sampleCount;
    index++
  ) {
    const x =
      index === sampleCount - 1
        ? series.domainMaximum
        : series.domainMinimum +
          range *
            (index / (sampleCount - 1));

    const crossesDiscontinuity =
      previousX !== null &&
      discontinuities.some(
        (value) =>
          value > previousX! &&
          value < x
      );

    if (crossesDiscontinuity) {
      points.push(null);
    }

    const isDiscontinuity =
      discontinuities.some(
        (value) => value === x
      );

    const y =
      isDiscontinuity
        ? null
        : compiled.evaluate(x);

    points.push(
      y === null
        ? null
        : { x, y }
    );

    previousX = x;
  }

  return points;
}

// ========================================
// SAMPLE PARAMETRIC CURVE
// ========================================

export function sampleParametricCurve(
  series: GraphParametricSeries
): Array<GraphCoordinate | null> {
  const sampleCount =
    series.sampleCount ??
    EXPRESSION_LIMITS.defaultSamples;

  validateSamplingRange(
    series.parameterMinimum,
    series.parameterMaximum,
    sampleCount
  );

  const compiledX =
    compileMathematicalExpression(
      series.xExpression,
      "t"
    );

  const compiledY =
    compileMathematicalExpression(
      series.yExpression,
      "t"
    );

  const range =
    series.parameterMaximum -
    series.parameterMinimum;

  const points:
    Array<GraphCoordinate | null> = [];

  for (
    let index = 0;
    index < sampleCount;
    index++
  ) {
    const t =
      index === sampleCount - 1
        ? series.parameterMaximum
        : series.parameterMinimum +
          range *
            (index / (sampleCount - 1));

    const x =
      compiledX.evaluate(t);

    const y =
      compiledY.evaluate(t);

    points.push(
      x === null || y === null
        ? null
        : { x, y }
    );
  }

  return points;
}
