
import {
  STRUCTURED_DIAGRAM_TYPES,
} from "./academicDiagramSelectionContracts.mjs";

import {
  ACADEMIC_VISUAL_VERSION,
  SUPPORTED_VISUAL_TYPES,
  DEFAULT_VISUAL_CAPABILITIES,
  getVisualGenerationMethod,
  isVisualTypeAvailable,
} from "./academicVisualSelectionContracts.mjs";

// ========================================
// REGISTRY VERSION
// ========================================

export const ACADEMIC_VISUAL_REGISTRY_VERSION = 1;

// ========================================
// VISUAL FAMILY DEFINITIONS
// ========================================

const VISUAL_FAMILY_DEFINITIONS = {
  architecture: {
    title: "Architecture Diagram",

    description:
      "Represents internal structures, functional units, components and their connections.",

    applications: [
      "Computer architecture",
      "Microprocessors",
      "Operating system architecture",
      "Computer networks",
      "System organization",
      "Engineering block diagrams",
      "Software architecture",
    ],

    features: [
      "Groups",
      "Functional blocks",
      "Register banks",
      "Queues",
      "Connections",
      "Buses",
      "Annotations",
    ],

    schemaId: "academic-architecture-v1",
  },

  timing: {
    title: "Timing Diagram",

    description:
      "Represents operations, stages and activities across ordered execution cycles.",

    applications: [
      "Instruction pipelining",
      "CPU scheduling",
      "Memory operations",
      "Processor execution",
      "Process scheduling",
      "Sequential operations",
    ],

    features: [
      "Execution cycles",
      "Timing sections",
      "Timing rows",
      "Operation stages",
      "Stage duration",
      "Parallel operations",
    ],

    schemaId: "academic-timing-v1",
  },

  logic: {
    title: "Digital Logic Diagram",

    description:
      "Represents digital logic gates and their signal connections.",

    applications: [
      "Boolean algebra",
      "Digital electronics",
      "Combinational logic",
      "Sequential logic",
      "Adders",
      "Logic gate networks",
    ],

    features: [
      "Logic gates",
      "Input terminals",
      "Output terminals",
      "Signal wires",
      "Junctions",
      "Annotations",
    ],

    schemaId: "academic-logic-v1",
  },

  circuit: {
    title: "Electronic Circuit Diagram",

    description:
      "Represents supported electronic components and electrical connections.",

    applications: [
      "Basic electrical engineering",
      "Analog electronics",
      "Electronic devices",
      "Rectifiers",
      "Amplifiers",
      "Filters",
      "Power circuits",
    ],

    features: [
      "Electronic components",
      "Component rotation",
      "Component pin references",
      "Electrical wires",
      "Junctions",
      "External terminals",
      "Component values",
    ],

    schemaId: "academic-circuit-v1",
  },

  "data-structure": {
    title: "Data Structure Diagram",

    description:
      "Represents data organization, memory relationships, nodes and algorithm states.",

    applications: [
      "Data structures",
      "Algorithms",
      "Arrays",
      "Linked lists",
      "Trees",
      "Graphs",
      "Memory organization",
      "Hash tables",
    ],

    features: [
      "Nodes",
      "Cells",
      "Indices",
      "Memory addresses",
      "Edges",
      "Pointers",
      "Groups",
      "Legends",
    ],

    schemaId: "academic-data-structure-v1",
  },

  waveform: {
    title: "Signal and Waveform Diagram",

    description:
      "Represents digital, analog and bus signals over time.",

    applications: [
      "Digital electronics",
      "Communication systems",
      "Signal processing",
      "Electrical engineering",
      "Physics",
      "Modulation",
      "Sampling",
    ],

    features: [
      "Digital traces",
      "Analog traces",
      "Bus traces",
      "Timing markers",
      "Highlighted regions",
      "Measurements",
      "Signal annotations",
    ],

    schemaId: "academic-waveform-v1",
  },

  "mathematical-graph": {
    title: "Mathematical Graph",

    description:
      "Represents mathematical functions, numerical relationships and coordinate geometry.",

    applications: [
      "Mathematics",
      "Calculus",
      "Statistics",
      "Probability",
      "Physics",
      "Economics",
      "Algorithm complexity",
      "Scientific data analysis",
    ],

    features: [
      "Coordinate axes",
      "Function curves",
      "Numerical data",
      "Parametric curves",
      "Scatter points",
      "Bars and histograms",
      "Shaded regions",
      "Reference lines",
      "Vectors",
    ],

    schemaId: "academic-mathematical-graph-v1",
  },

  mermaid: {
    title: "Mermaid Diagram",

    description:
      "Represents logical processes, workflows and conceptual relationships.",

    applications: [
      "Software engineering",
      "Database systems",
      "Business processes",
      "Biological processes",
      "Scientific workflows",
      "Concept organization",
    ],

    features: [
      "Flowcharts",
      "Sequence diagrams",
      "State diagrams",
      "Entity relationship diagrams",
    ],

    schemaId: "academic-mermaid-v1",
  },

  "educational-image": {
    title: "Educational Image",

    description:
      "Provides educational illustrations when structured diagrams cannot adequately represent a concept.",

    applications: [
      "Biology",
      "Anatomy",
      "Chemistry",
      "Physics",
      "Mechanical engineering",
      "Geography",
      "Environmental science",
    ],

    features: [
      "Textbook illustrations",
      "Labeled structures",
      "Scientific illustrations",
      "Technical cross sections",
      "Educational sketches",
    ],

    schemaId: "academic-educational-image-v1",
  },

  "reference-image": {
    title: "Trusted Reference Image",

    description:
      "Retrieves relevant educational illustrations from appropriately licensed and trusted sources.",

    applications: [
      "Scientific reference illustrations",
      "Anatomical structures",
      "Geographical features",
      "Technical equipment",
      "Precision-critical concepts",
    ],

    features: [
      "Reference search",
      "Source attribution",
      "License information",
      "Educational relevance",
      "Image captions",
    ],

    schemaId: "academic-reference-image-v1",
  },

  "drawing-instructions": {
    title: "Academic Drawing Instructions",

    description:
      "Provides structured instructions for drawing an academic visual manually.",

    applications: [
      "Examination preparation",
      "Scientific sketches",
      "Unsupported visual concepts",
      "Unavailable visual capabilities",
      "Manual diagram practice",
    ],

    features: [
      "Step-by-step drawing",
      "Component placement",
      "Labeling guidance",
      "Connection guidance",
      "Important examination details",
    ],

    schemaId: "academic-drawing-instructions-v1",
  },
};

// ========================================
// CREATE IMMUTABLE REGISTRY
// ========================================

function createCapabilityRegistry() {
  const registry = Object.create(null);

  const definitionTypes = Object.keys(
    VISUAL_FAMILY_DEFINITIONS
  );

  if (
    definitionTypes.length !==
    SUPPORTED_VISUAL_TYPES.length ||
    definitionTypes.some(
      (type) =>
        !SUPPORTED_VISUAL_TYPES.includes(type)
    )
  ) {
    throw new Error(
      "Visual registry definitions do not match supported visual types."
    );
  }

  const schemaIds = new Set();

  for (const type of SUPPORTED_VISUAL_TYPES) {
    const definition =
      VISUAL_FAMILY_DEFINITIONS[type];

    if (!definition) {
      throw new Error(
        `Missing visual definition: ${type}`
      );
    }

    if (schemaIds.has(definition.schemaId)) {
      throw new Error(
        `Duplicate schema ID: ${definition.schemaId}`
      );
    }

    schemaIds.add(definition.schemaId);

    registry[type] = Object.freeze({
      type,

      title: definition.title,

      description: definition.description,

      generationMethod:
        getVisualGenerationMethod(type),

      structured:
        STRUCTURED_DIAGRAM_TYPES.includes(type),

      schemaId: definition.schemaId,

      schemaVersion: 1,

      // Schema implementation is the next stage.
      schemaReady: false,

      applications: Object.freeze([
        ...definition.applications,
      ]),

      features: Object.freeze([
        ...definition.features,
      ]),
    });
  }

  return Object.freeze(registry);
}

export const ACADEMIC_VISUAL_CAPABILITY_REGISTRY =
  createCapabilityRegistry();

// ========================================
// CHECK REGISTERED TYPE
// ========================================

export function isRegisteredAcademicVisualType(
  type
) {
  return (
    typeof type === "string" &&
    Object.hasOwn(
      ACADEMIC_VISUAL_CAPABILITY_REGISTRY,
      type
    )
  );
}

// ========================================
// GET INDIVIDUAL VISUAL CAPABILITY
// ========================================

export function getAcademicVisualCapability(
  type,
  capabilities = DEFAULT_VISUAL_CAPABILITIES
) {
  if (!isRegisteredAcademicVisualType(type)) {
    throw new Error(
      `Unregistered academic visual type: ${String(type)}`
    );
  }

  const definition =
    ACADEMIC_VISUAL_CAPABILITY_REGISTRY[type];

  return {
    ...definition,

    applications: [
      ...definition.applications,
    ],

    features: [
      ...definition.features,
    ],

    available: isVisualTypeAvailable(
      type,
      capabilities
    ),

    // Availability alone does not mean that
    // the generation pipeline is integrated.
    generationReady: false,
  };
}

// ========================================
// GET ALL REGISTERED CAPABILITIES
// ========================================

export function getRegisteredAcademicVisualCapabilities(
  capabilities = DEFAULT_VISUAL_CAPABILITIES
) {
  return SUPPORTED_VISUAL_TYPES.map(
    (type) =>
      getAcademicVisualCapability(
        type,
        capabilities
      )
  );
}

// ========================================
// GET AVAILABLE CAPABILITIES
// ========================================

export function getAvailableAcademicVisualCapabilities(
  capabilities = DEFAULT_VISUAL_CAPABILITIES
) {
  return getRegisteredAcademicVisualCapabilities(
    capabilities
  ).filter(
    (capability) => capability.available
  );
}

// ========================================
// GET STRUCTURED DIAGRAM CAPABILITIES
// ========================================

export function getStructuredAcademicVisualCapabilities(
  capabilities = DEFAULT_VISUAL_CAPABILITIES
) {
  return getRegisteredAcademicVisualCapabilities(
    capabilities
  ).filter(
    (capability) => capability.structured
  );
}

// ========================================
// FIND CAPABILITY BY SCHEMA ID
// ========================================

export function getAcademicVisualCapabilityBySchemaId(
  schemaId,
  capabilities = DEFAULT_VISUAL_CAPABILITIES
) {
  const type = SUPPORTED_VISUAL_TYPES.find(
    (visualType) =>
      ACADEMIC_VISUAL_CAPABILITY_REGISTRY[
        visualType
      ].schemaId === schemaId
  );

  if (!type) {
    return null;
  }

  return getAcademicVisualCapability(
    type,
    capabilities
  );
}

// ========================================
// GET COMPLETE REGISTRY SUMMARY
// ========================================

export function getAcademicVisualRegistrySummary(
  capabilities = DEFAULT_VISUAL_CAPABILITIES
) {
  const entries =
    getRegisteredAcademicVisualCapabilities(
      capabilities
    );

  return {
    registryVersion:
      ACADEMIC_VISUAL_REGISTRY_VERSION,

    visualContractVersion:
      ACADEMIC_VISUAL_VERSION,

    totalRegistered: entries.length,

    totalAvailable: entries.filter(
      (entry) => entry.available
    ).length,

    totalUnavailable: entries.filter(
      (entry) => !entry.available
    ).length,

    totalStructured: entries.filter(
      (entry) => entry.structured
    ).length,

    totalSchemasReady: entries.filter(
      (entry) => entry.schemaReady
    ).length,

    totalGenerationReady: entries.filter(
      (entry) => entry.generationReady
    ).length,

    capabilities: entries,
  };
}

