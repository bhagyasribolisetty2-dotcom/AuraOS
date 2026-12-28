
/**
 * AuraOS Universal Academic Visual Engine
 *
 * Architecture Diagram Generation Schema.
 *
 * Compatible with the existing ArchitectureDiagram
 * TypeScript contract.
 */

import {
  freezeSchema,
  cloneSchema,
  enumSchema,
  numberSchema,
  arraySchema,
  objectSchema,

  IDENTIFIER_SCHEMA,
  LABEL_SCHEMA,
  COLOR_SCHEMA,
  DIRECTION_SCHEMA,
  COORDINATE_SCHEMA,
  DIAGRAM_POINT_SCHEMA,
  DIAGRAM_ANNOTATION_SCHEMA,

  createBaseDiagramProperties,
  createCanvasProperties,
  createAcademicRootSchema,

  SHARED_SCHEMA_LIMITS,
} from "./sharedSchema.mjs";

// ========================================
// SCHEMA IDENTIFICATION
// ========================================

export const ARCHITECTURE_SCHEMA_ID =
  "academic-architecture-v1";

export const ARCHITECTURE_SCHEMA_VERSION = 1;

// ========================================
// SUPPORTED BLOCK SHAPES
// ========================================

export const ARCHITECTURE_BLOCK_SHAPES =
  Object.freeze([
    "rectangle",
    "rounded",
    "alu",
    "adder",
  ]);

// ========================================
// SUPPORTED CONNECTION STYLES
// ========================================

export const ARCHITECTURE_CONNECTION_STYLES =
  Object.freeze([
    "solid",
    "dashed",
    "bus",
  ]);

// ========================================
// GENERATION BUDGETS
// ========================================

// These are conservative generation budgets.
// They are not replacements for runtime limits.

export const ARCHITECTURE_GENERATION_LIMITS =
  Object.freeze({
    maximumGroups: 20,
    maximumBlocks: 80,
    maximumRegisterBanks: 20,
    maximumRegisterRows: 32,
    maximumRegisterCellsPerRow: 16,
    maximumConnections: 150,
    maximumPointsPerConnection: 30,
    maximumAnnotations: 50,
  });

// ========================================
// POSITIVE DIMENSION SCHEMA
// ========================================

const POSITIVE_DIMENSION_SCHEMA =
  freezeSchema(
    numberSchema({
      exclusiveMinimum: 0,

      maximum:
        SHARED_SCHEMA_LIMITS.maximumCanvasWidth,

      description:
        "A positive visual dimension in SVG coordinate units.",
    })
  );

// ========================================
// GROUP SCHEMA
// ========================================

export const ARCHITECTURE_GROUP_SCHEMA =
  freezeSchema(
    objectSchema(
      {
        id: IDENTIFIER_SCHEMA,

        label: LABEL_SCHEMA,

        x: COORDINATE_SCHEMA,

        y: COORDINATE_SCHEMA,

        width: POSITIVE_DIMENSION_SCHEMA,

        height: POSITIVE_DIMENSION_SCHEMA,
      },

      [
        "id",
        "label",
        "x",
        "y",
        "width",
        "height",
      ],

      "A labeled boundary enclosing related functional components."
    )
  );

// ========================================
// FUNCTIONAL BLOCK SCHEMA
// ========================================

export const ARCHITECTURE_BLOCK_SCHEMA =
  freezeSchema(
    objectSchema(
      {
        id: IDENTIFIER_SCHEMA,

        label: LABEL_SCHEMA,

        x: COORDINATE_SCHEMA,

        y: COORDINATE_SCHEMA,

        width: POSITIVE_DIMENSION_SCHEMA,

        height: POSITIVE_DIMENSION_SCHEMA,

        shape: enumSchema(
          ARCHITECTURE_BLOCK_SHAPES
        ),

        color: COLOR_SCHEMA,
      },

      [
        "id",
        "label",
        "x",
        "y",
        "width",
        "height",
        "shape",
      ],

      "An individual functional unit or technical component."
    )
  );

// ========================================
// REGISTER CELL SCHEMA
// ========================================

export const ARCHITECTURE_REGISTER_CELL_SCHEMA =
  freezeSchema(
    objectSchema(
      {
        label: LABEL_SCHEMA,

        color: COLOR_SCHEMA,
      },

      ["label"],

      "A register, queue entry or labeled storage cell."
    )
  );

// ========================================
// REGISTER ROW SCHEMA
// ========================================

export const ARCHITECTURE_REGISTER_ROW_SCHEMA =
  freezeSchema(
    objectSchema(
      {
        cells: arraySchema(
          ARCHITECTURE_REGISTER_CELL_SCHEMA,

          {
            minItems: 1,

            maxItems:
              ARCHITECTURE_GENERATION_LIMITS
                .maximumRegisterCellsPerRow,
          }
        ),

        label: LABEL_SCHEMA,
      },

      ["cells"],

      "A horizontal row of register or storage cells."
    )
  );

// ========================================
// REGISTER BANK SCHEMA
// ========================================

export const ARCHITECTURE_REGISTER_BANK_SCHEMA =
  freezeSchema(
    objectSchema(
      {
        id: IDENTIFIER_SCHEMA,

        label: LABEL_SCHEMA,

        x: COORDINATE_SCHEMA,

        y: COORDINATE_SCHEMA,

        width: POSITIVE_DIMENSION_SCHEMA,

        rowHeight: POSITIVE_DIMENSION_SCHEMA,

        rows: arraySchema(
          ARCHITECTURE_REGISTER_ROW_SCHEMA,

          {
            minItems: 1,

            maxItems:
              ARCHITECTURE_GENERATION_LIMITS
                .maximumRegisterRows,
          }
        ),
      },

      [
        "id",
        "label",
        "x",
        "y",
        "width",
        "rowHeight",
        "rows",
      ],

      "An organized collection of registers, queues or storage cells."
    )
  );

// ========================================
// CONNECTION SCHEMA
// ========================================

export const ARCHITECTURE_CONNECTION_SCHEMA =
  freezeSchema(
    objectSchema(
      {
        id: IDENTIFIER_SCHEMA,

        points: arraySchema(
          DIAGRAM_POINT_SCHEMA,

          {
            minItems: 2,

            maxItems:
              ARCHITECTURE_GENERATION_LIMITS
                .maximumPointsPerConnection,
          }
        ),

        label: LABEL_SCHEMA,

        direction: DIRECTION_SCHEMA,

        style: enumSchema(
          ARCHITECTURE_CONNECTION_STYLES
        ),
      },

      [
        "id",
        "points",
        "direction",
        "style",
      ],

      "A routed connection, signal path or bus between components."
    )
  );

// ========================================
// COMPLETE ARCHITECTURE GENERATION SCHEMA
// ========================================

export const ARCHITECTURE_DIAGRAM_SCHEMA =
  createAcademicRootSchema({
    title: "AuraOS Academic Architecture Diagram",

    description:
      "A structured academic architecture diagram containing functional groups, blocks, register banks, connections and annotations.",

    properties: {
      ...createBaseDiagramProperties(
        "architecture"
      ),

      ...createCanvasProperties(),

      groups: arraySchema(
        ARCHITECTURE_GROUP_SCHEMA,

        {
          maxItems:
            ARCHITECTURE_GENERATION_LIMITS
              .maximumGroups,
        }
      ),

      blocks: arraySchema(
        ARCHITECTURE_BLOCK_SCHEMA,

        {
          maxItems:
            ARCHITECTURE_GENERATION_LIMITS
              .maximumBlocks,
        }
      ),

      registerBanks: arraySchema(
        ARCHITECTURE_REGISTER_BANK_SCHEMA,

        {
          maxItems:
            ARCHITECTURE_GENERATION_LIMITS
              .maximumRegisterBanks,
        }
      ),

      connections: arraySchema(
        ARCHITECTURE_CONNECTION_SCHEMA,

        {
          maxItems:
            ARCHITECTURE_GENERATION_LIMITS
              .maximumConnections,
        }
      ),

      annotations: arraySchema(
        DIAGRAM_ANNOTATION_SCHEMA,

        {
          maxItems:
            ARCHITECTURE_GENERATION_LIMITS
              .maximumAnnotations,
        }
      ),
    },
  });

// ========================================
// ACADEMIC GENERATION GUIDANCE
// ========================================

export const ARCHITECTURE_GENERATION_GUIDANCE =
  Object.freeze([
    "Represent the actual academic concept rather than a generic flowchart.",

    "Include only scientifically or technically relevant components.",

    "Use functional groups when the system contains distinct subsystems.",

    "Use register banks for organized registers, queues and storage cells.",

    "Use ALU and adder shapes only when academically appropriate.",

    "Preserve correct component names and functional relationships.",

    "Use directional arrows that match the actual direction of information flow.",

    "Use bus connections when representing shared communication paths.",

    "Do not invent registers, components, signal paths or hardware capabilities.",

    "Keep every visual element within the declared canvas.",

    "Provide sufficient spacing between blocks, register banks and labels.",

    "Avoid overlapping components and unnecessary wire crossings.",

    "Allow intentional containment of components within functional groups.",

    "Route connections around unrelated components.",

    "Use readable labels and meaningful academic annotations.",

    "Use colors consistently to distinguish functional categories.",

    "Do not rely exclusively on color to communicate meaning.",

    "Match the visual detail to the student's learning context.",

    "Include every required root property even when its array is empty.",

    "Do not include unsupported properties, HTML, SVG markup or executable code.",

    "Return valid JSON conforming to the architecture diagram schema.",
  ]);

// ========================================
// GET INDEPENDENT SCHEMA COPY
// ========================================

export function getArchitectureDiagramSchema() {
  return cloneSchema(
    ARCHITECTURE_DIAGRAM_SCHEMA
  );
}

// ========================================
// GET GENERATION GUIDANCE
// ========================================

export function getArchitectureGenerationGuidance() {
  return [
    ...ARCHITECTURE_GENERATION_GUIDANCE,
  ];
}

// ========================================
// GET COMPLETE SCHEMA CONTRACT
// ========================================

export function getArchitectureSchemaContract() {
  return {
    schemaId:
      ARCHITECTURE_SCHEMA_ID,

    schemaVersion:
      ARCHITECTURE_SCHEMA_VERSION,

    visualType: "architecture",

    schema:
      getArchitectureDiagramSchema(),

    generationLimits: {
      ...ARCHITECTURE_GENERATION_LIMITS,
    },

    guidance:
      getArchitectureGenerationGuidance(),
  };
}
