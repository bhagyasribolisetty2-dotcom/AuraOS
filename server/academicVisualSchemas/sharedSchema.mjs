
/**
 * AuraOS Universal Academic Visual Engine
 *
 * Shared JSON Schema definitions and builders.
 *
 * These schemas describe generation output.
 * They do not replace runtime diagram validation.
 */

// ========================================
// SCHEMA CONFIGURATION
// ========================================

export const ACADEMIC_SCHEMA_VERSION = 1;

export const ACADEMIC_SCHEMA_DIALECT =
  "https://json-schema.org/draft/2020-12/schema";

// These limits mirror the relevant existing
// academicDiagramValidationConfig.ts limits.

export const SHARED_SCHEMA_LIMITS =
  Object.freeze({
    maximumJsonBytes: 250000,
    maximumDepth: 24,
    maximumArrayLength: 10000,
    maximumStringLength: 2000,
    maximumIdentifierLength: 200,
    maximumTitleLength: 300,
    maximumLabelLength: 500,
    maximumAbsoluteCoordinate: 10000000,
    maximumCanvasWidth: 5000,
    maximumCanvasHeight: 5000,
  });

// ========================================
// SHARED ENUM VALUES
// ========================================

export const ACADEMIC_SCHEMA_COLORS =
  Object.freeze([
    "neutral",
    "blue",
    "green",
    "yellow",
    "purple",
    "orange",
    "red",
  ]);

export const ACADEMIC_SCHEMA_DIRECTIONS =
  Object.freeze([
    "none",
    "forward",
    "backward",
    "both",
  ]);

export const ACADEMIC_SCHEMA_ALIGNMENTS =
  Object.freeze([
    "start",
    "middle",
    "end",
  ]);

// ========================================
// IMMUTABLE SCHEMA HELPER
// ========================================

export function freezeSchema(value) {
  if (
    value === null ||
    typeof value !== "object"
  ) {
    return value;
  }

  for (const child of Object.values(value)) {
    freezeSchema(child);
  }

  return Object.freeze(value);
}

// ========================================
// SCHEMA CLONING
// ========================================

export function cloneSchema(schema) {
  return structuredClone(schema);
}

// ========================================
// STRING SCHEMA
// ========================================

export function stringSchema({
  minLength = 1,
  maxLength =
    SHARED_SCHEMA_LIMITS.maximumStringLength,
  description,
  pattern,
} = {}) {
  if (
    !Number.isInteger(minLength) ||
    !Number.isInteger(maxLength) ||
    minLength < 0 ||
    maxLength < minLength
  ) {
    throw new Error(
      "Invalid string schema limits."
    );
  }

  const schema = {
    type: "string",
    minLength,
    maxLength,
  };

  if (description !== undefined) {
    schema.description = description;
  }

  if (pattern !== undefined) {
    schema.pattern = pattern;
  }

  return schema;
}

// ========================================
// ENUM SCHEMA
// ========================================

export function enumSchema(
  values,
  description
) {
  if (
    !Array.isArray(values) ||
    values.length === 0 ||
    values.some(
      (value) => typeof value !== "string"
    ) ||
    new Set(values).size !== values.length
  ) {
    throw new Error(
      "Invalid schema enum values."
    );
  }

  const schema = {
    type: "string",
    enum: [...values],
  };

  if (description !== undefined) {
    schema.description = description;
  }

  return schema;
}

// ========================================
// NUMBER SCHEMA
// ========================================

export function numberSchema({
  minimum,
  maximum,
  exclusiveMinimum,
  exclusiveMaximum,
  integer = false,
  description,
} = {}) {
  const schema = {
    type: integer ? "integer" : "number",
  };

  const bounds = {
    minimum,
    maximum,
    exclusiveMinimum,
    exclusiveMaximum,
  };

  for (const [key, value] of
    Object.entries(bounds)) {
    if (value !== undefined) {
      if (!Number.isFinite(value)) {
        throw new Error(
          `Invalid numeric bound: ${key}`
        );
      }

      schema[key] = value;
    }
  }

  if (
    minimum !== undefined &&
    maximum !== undefined &&
    minimum > maximum
  ) {
    throw new Error(
      "Invalid numeric schema range."
    );
  }

  if (description !== undefined) {
    schema.description = description;
  }

  return schema;
}

// ========================================
// BOOLEAN SCHEMA
// ========================================

export function booleanSchema(description) {
  return {
    type: "boolean",
    ...(description !== undefined
      ? { description }
      : {}),
  };
}

// ========================================
// CONSTANT SCHEMA
// ========================================

export function constantSchema(value) {
  if (
    value !== null &&
    !["string", "number", "boolean"]
      .includes(typeof value)
  ) {
    throw new Error(
      "Unsupported schema constant."
    );
  }

  if (
    typeof value === "number" &&
    !Number.isFinite(value)
  ) {
    throw new Error(
      "Invalid numeric schema constant."
    );
  }

  return {
    const: value,
  };
}

// ========================================
// ARRAY SCHEMA
// ========================================

export function arraySchema(
  items,
  {
    minItems = 0,
    maxItems =
      SHARED_SCHEMA_LIMITS.maximumArrayLength,
    description,
  } = {}
) {
  if (
    !Number.isInteger(minItems) ||
    !Number.isInteger(maxItems) ||
    minItems < 0 ||
    maxItems < minItems
  ) {
    throw new Error(
      "Invalid array schema limits."
    );
  }

  return {
    type: "array",

    items: cloneSchema(items),

    minItems,

    maxItems,

    ...(description !== undefined
      ? { description }
      : {}),
  };
}

// ========================================
// STRICT OBJECT SCHEMA
// ========================================

export function objectSchema(
  properties,
  required = Object.keys(properties),
  description
) {
  if (
    properties === null ||
    typeof properties !== "object" ||
    Array.isArray(properties)
  ) {
    throw new Error(
      "Invalid object schema properties."
    );
  }

  const unsafeProperties = [
    "__proto__",
    "prototype",
    "constructor",
  ];

  for (const key of Object.keys(properties)) {
    if (unsafeProperties.includes(key)) {
      throw new Error(
        `Unsafe schema property: ${key}`
      );
    }
  }

  if (
    !Array.isArray(required) ||
    new Set(required).size !== required.length ||
    required.some(
      (key) => !Object.hasOwn(properties, key)
    )
  ) {
    throw new Error(
      "Invalid required schema properties."
    );
  }

  return {
    type: "object",

    properties: cloneSchema(properties),

    required: [...required],

    additionalProperties: false,

    ...(description !== undefined
      ? { description }
      : {}),
  };
}

// ========================================
// UNION SCHEMA
// ========================================

export function unionSchema(
  schemas,
  description
) {
  if (
    !Array.isArray(schemas) ||
    schemas.length < 2
  ) {
    throw new Error(
      "A union requires at least two schemas."
    );
  }

  return {
    anyOf: schemas.map(cloneSchema),

    ...(description !== undefined
      ? { description }
      : {}),
  };
}

// ========================================
// NULLABLE SCHEMA
// ========================================

export function nullableSchema(schema) {
  return unionSchema([
    schema,
    { type: "null" },
  ]);
}

// ========================================
// REUSABLE IDENTIFIER SCHEMA
// ========================================

export const IDENTIFIER_SCHEMA =
  freezeSchema(
    stringSchema({
      maxLength:
        SHARED_SCHEMA_LIMITS
          .maximumIdentifierLength,

      description:
        "A stable identifier. Use unique identifiers where required.",
    })
  );

// ========================================
// TITLE AND LABEL SCHEMAS
// ========================================

export const TITLE_SCHEMA =
  freezeSchema(
    stringSchema({
      maxLength:
        SHARED_SCHEMA_LIMITS
          .maximumTitleLength,

      description:
        "A concise academic diagram title.",
    })
  );

export const LABEL_SCHEMA =
  freezeSchema(
    stringSchema({
      maxLength:
        SHARED_SCHEMA_LIMITS
          .maximumLabelLength,

      description:
        "A clear and readable academic label.",
    })
  );

// ========================================
// COLOR AND ALIGNMENT SCHEMAS
// ========================================

export const COLOR_SCHEMA =
  freezeSchema(
    enumSchema(ACADEMIC_SCHEMA_COLORS)
  );

export const DIRECTION_SCHEMA =
  freezeSchema(
    enumSchema(ACADEMIC_SCHEMA_DIRECTIONS)
  );

export const ALIGNMENT_SCHEMA =
  freezeSchema(
    enumSchema(ACADEMIC_SCHEMA_ALIGNMENTS)
  );

// ========================================
// COORDINATE SCHEMA
// ========================================

export const COORDINATE_SCHEMA =
  freezeSchema(
    numberSchema({
      minimum:
        -SHARED_SCHEMA_LIMITS
          .maximumAbsoluteCoordinate,

      maximum:
        SHARED_SCHEMA_LIMITS
          .maximumAbsoluteCoordinate,
    })
  );

// ========================================
// CANVAS DIMENSION SCHEMAS
// ========================================

export const CANVAS_WIDTH_SCHEMA =
  freezeSchema(
    numberSchema({
      exclusiveMinimum: 0,

      maximum:
        SHARED_SCHEMA_LIMITS
          .maximumCanvasWidth,
    })
  );

export const CANVAS_HEIGHT_SCHEMA =
  freezeSchema(
    numberSchema({
      exclusiveMinimum: 0,

      maximum:
        SHARED_SCHEMA_LIMITS
          .maximumCanvasHeight,
    })
  );

// ========================================
// SHARED DIAGRAM POINT
// ========================================

export const DIAGRAM_POINT_SCHEMA =
  freezeSchema(
    objectSchema({
      x: COORDINATE_SCHEMA,
      y: COORDINATE_SCHEMA,
    })
  );

// ========================================
// SHARED DIAGRAM ANNOTATION
// ========================================

export const DIAGRAM_ANNOTATION_SCHEMA =
  freezeSchema(
    objectSchema(
      {
        id: IDENTIFIER_SCHEMA,

        text: stringSchema(),

        x: COORDINATE_SCHEMA,

        y: COORDINATE_SCHEMA,

        align: ALIGNMENT_SCHEMA,
      },

      ["id", "text", "x", "y"]
    )
  );

// ========================================
// BASE DIAGRAM PROPERTIES
// ========================================

export function createBaseDiagramProperties(
  type
) {
  if (
    typeof type !== "string" ||
    !type.trim()
  ) {
    throw new Error(
      "Diagram type is required."
    );
  }

  return {
    version: constantSchema(
      ACADEMIC_SCHEMA_VERSION
    ),

    type: constantSchema(type),

    title: cloneSchema(TITLE_SCHEMA),
  };
}

// ========================================
// CANVAS PROPERTIES
// ========================================

export function createCanvasProperties() {
  return {
    width: cloneSchema(
      CANVAS_WIDTH_SCHEMA
    ),

    height: cloneSchema(
      CANVAS_HEIGHT_SCHEMA
    ),
  };
}

// ========================================
// CREATE COMPLETE ROOT SCHEMA
// ========================================

export function createAcademicRootSchema({
  title,
  description,
  properties,
  required = Object.keys(properties),
}) {
  return freezeSchema({
    $schema: ACADEMIC_SCHEMA_DIALECT,

    title,

    ...objectSchema(
      properties,
      required,
      description
    ),
  });
}
