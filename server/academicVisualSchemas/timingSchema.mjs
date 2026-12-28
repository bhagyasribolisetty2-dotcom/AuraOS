
/**
 * AuraOS Universal Academic Visual Engine
 *
 * Timing Diagram Generation Schema.
 *
 * Compatible with the existing TimingDiagram
 * TypeScript contract.
 */

import {
  freezeSchema,
  cloneSchema,
  stringSchema,
  numberSchema,
  arraySchema,
  objectSchema,

  LABEL_SCHEMA,
  COLOR_SCHEMA,

  createBaseDiagramProperties,
  createAcademicRootSchema,
} from "./sharedSchema.mjs";

// ========================================
// SCHEMA IDENTIFICATION
// ========================================

export const TIMING_SCHEMA_ID =
  "academic-timing-v1";

export const TIMING_SCHEMA_VERSION = 1;

// ========================================
// GENERATION BUDGETS
// ========================================

// Conservative generation budgets.
// Runtime validation remains authoritative.

export const TIMING_GENERATION_LIMITS =
  Object.freeze({
    maximumCycles: 60,

    maximumSections: 6,

    maximumRowsPerSection: 20,

    maximumStagesPerRow: 30,

    maximumStageLabelLength: 100,

    maximumAxisLabelLength: 100,
  });

// ========================================
// CYCLE NUMBER SCHEMA
// ========================================

// The existing timing renderer uses
// one-based execution cycles.

export const TIMING_CYCLE_SCHEMA =
  freezeSchema(
    numberSchema({
      integer: true,

      minimum: 1,

      maximum:
        TIMING_GENERATION_LIMITS
          .maximumCycles,

      description:
        "A one-based execution cycle number.",
    })
  );

// ========================================
// STAGE DURATION SCHEMA
// ========================================

export const TIMING_DURATION_SCHEMA =
  freezeSchema(
    numberSchema({
      integer: true,

      minimum: 1,

      maximum:
        TIMING_GENERATION_LIMITS
          .maximumCycles,

      description:
        "The number of consecutive cycles occupied by an operation.",
    })
  );

// ========================================
// TIMING STAGE SCHEMA
// ========================================

export const TIMING_STAGE_SCHEMA =
  freezeSchema(
    objectSchema(
      {
        label: stringSchema({
          maxLength:
            TIMING_GENERATION_LIMITS
              .maximumStageLabelLength,

          description:
            "A concise operation or execution stage label.",
        }),

        startCycle:
          TIMING_CYCLE_SCHEMA,

        duration:
          TIMING_DURATION_SCHEMA,

        color:
          COLOR_SCHEMA,
      },

      [
        "label",
        "startCycle",
        "duration",
      ],

      "An operation occupying one or more execution cycles."
    )
  );

// ========================================
// TIMING ROW SCHEMA
// ========================================

export const TIMING_ROW_SCHEMA =
  freezeSchema(
    objectSchema(
      {
        label: LABEL_SCHEMA,

        stages: arraySchema(
          TIMING_STAGE_SCHEMA,

          {
            minItems: 1,

            maxItems:
              TIMING_GENERATION_LIMITS
                .maximumStagesPerRow,
          }
        ),
      },

      [
        "label",
        "stages",
      ],

      "A timeline representing an instruction, process, resource or operation."
    )
  );

// ========================================
// TIMING SECTION SCHEMA
// ========================================

export const TIMING_SECTION_SCHEMA =
  freezeSchema(
    objectSchema(
      {
        title: LABEL_SCHEMA,

        rows: arraySchema(
          TIMING_ROW_SCHEMA,

          {
            minItems: 1,

            maxItems:
              TIMING_GENERATION_LIMITS
                .maximumRowsPerSection,
          }
        ),
      },

      [
        "title",
        "rows",
      ],

      "A collection of related timelines or an execution scenario."
    )
  );

// ========================================
// COMPLETE TIMING GENERATION SCHEMA
// ========================================

export const TIMING_DIAGRAM_SCHEMA =
  createAcademicRootSchema({
    title: "AuraOS Academic Timing Diagram",

    description:
      "A structured academic timing diagram representing sequential, concurrent and overlapping operations across execution cycles.",

    properties: {
      ...createBaseDiagramProperties(
        "timing"
      ),

      totalCycles:
        TIMING_CYCLE_SCHEMA,

      axisLabel: stringSchema({
        maxLength:
          TIMING_GENERATION_LIMITS
            .maximumAxisLabelLength,

        description:
          "The meaning of the horizontal execution cycle axis.",
      }),

      sections: arraySchema(
        TIMING_SECTION_SCHEMA,

        {
          minItems: 1,

          maxItems:
            TIMING_GENERATION_LIMITS
              .maximumSections,
        }
      ),
    },
  });

// ========================================
// ACADEMIC GENERATION GUIDANCE
// ========================================

export const TIMING_GENERATION_GUIDANCE =
  Object.freeze([
    "Represent the actual execution sequence of the academic concept.",

    "Use one-based execution cycles beginning at cycle 1.",

    "Use positive integer values for startCycle and duration.",

    "Set totalCycles to cover every operation in every section.",

    "Ensure startCycle plus duration minus one never exceeds totalCycles.",

    "Arrange stages in chronological order within each row.",

    "Do not overlap stages within a single row.",

    "Use separate rows to represent genuinely concurrent operations.",

    "Use separate sections when comparing different execution scenarios.",

    "Use consistent time units across all sections.",

    "Preserve correct instruction and process execution order.",

    "Represent idle periods using gaps or clearly labeled idle stages.",

    "Represent pipeline stalls only when required by the actual concept.",

    "Respect process arrival times, burst times and scheduling rules.",

    "Calculate scheduling intervals before constructing the diagram.",

    "Do not invent execution durations or scheduling parameters.",

    "Clearly identify assumptions when numerical parameters are not supplied.",

    "Use concise labels such as IF, ID, EX, MEM and WB when appropriate.",

    "Use consistent colors for repeated operation types.",

    "Do not rely exclusively on color to communicate meaning.",

    "Keep the number of cycles appropriate for the student's learning context.",

    "Use waveform diagrams instead when exact electrical signal levels or transitions are required.",

    "Do not include width, height or manual canvas coordinates.",

    "Include all required properties and omit unsupported properties.",

    "Return valid JSON conforming to the timing diagram schema.",
  ]);

// ========================================
// GET INDEPENDENT SCHEMA COPY
// ========================================

export function getTimingDiagramSchema() {
  return cloneSchema(
    TIMING_DIAGRAM_SCHEMA
  );
}

// ========================================
// GET GENERATION GUIDANCE
// ========================================

export function getTimingGenerationGuidance() {
  return [
    ...TIMING_GENERATION_GUIDANCE,
  ];
}

// ========================================
// GET COMPLETE SCHEMA CONTRACT
// ========================================

export function getTimingSchemaContract() {
  return {
    schemaId:
      TIMING_SCHEMA_ID,

    schemaVersion:
      TIMING_SCHEMA_VERSION,

    visualType: "timing",

    schema:
      getTimingDiagramSchema(),

    generationLimits: {
      ...TIMING_GENERATION_LIMITS,
    },

    guidance:
      getTimingGenerationGuidance(),
  };
}
