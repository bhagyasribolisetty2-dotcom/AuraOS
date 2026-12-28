
import {
  type DiagramRecord,
  type DiagramValidationContext,
  addValidationIssue,
  validateObject,
  validateString,
  validateNumber,
  validateBoolean,
  validateArray,
  validateEnum,
  validateOptionalColor,
  validateReference,
  validateRequiredProperties,
  validateAllowedProperties,
  collectUniqueIds,
} from "./academicDiagramValidationUtils";

import {
  WAVEFORM_LAYOUT,
} from "./waveformGeometryService";

// ========================================
// SUPPORTED WAVEFORM TYPES
// ========================================

const WAVEFORM_KINDS = [
  "digital-timing",
  "clock",
  "flip-flop",
  "analog-signal",
  "rectifier",
  "modulation",
  "communication",
  "transient-response",
  "sampling",
  "custom",
] as const;

const TRACE_TYPES = [
  "digital",
  "analog",
  "bus",
] as const;

const DIGITAL_LEVELS = [
  "0",
  "1",
  "X",
  "Z",
] as const;

const BUS_STATES = [
  "valid",
  "unknown",
  "high-impedance",
] as const;

const INTERPOLATION_TYPES = [
  "linear",
  "step",
] as const;

const MARKER_STYLES = [
  "solid",
  "dashed",
] as const;

const ANNOTATION_POSITIONS = [
  "above",
  "below",
] as const;

// ========================================
// VALIDATION LIMITS
// ========================================

const LIMITS = {
  maximumMarkers: 50,
  maximumRegions: 50,
  maximumMeasurements: 50,
  maximumAnnotations: 100,
  maximumLabelLength: 500,
  maximumUnitLength: 100,
} as const;

// ========================================
// TIME RANGE
// ========================================

interface TimeRange {
  start: number;
  end: number;
}

// ========================================
// OBJECT PROPERTY VALIDATION
// ========================================

function validateProperties(
  object: DiagramRecord,
  required: readonly string[],
  optional: readonly string[],
  path: string,
  context: DiagramValidationContext
): void {
  validateRequiredProperties(
    object,
    required,
    path,
    context
  );

  validateAllowedProperties(
    object,
    [...required, ...optional],
    path,
    context
  );
}

// ========================================
// OPTIONAL TEXT
// ========================================

function validateOptionalText(
  value: unknown,
  path: string,
  context: DiagramValidationContext,
  maximumLength: number = LIMITS.maximumLabelLength
): void {
  if (value !== undefined) {
    validateString(
      value,
      path,
      context,
      maximumLength,
      true
    );
  }
}

// ========================================
// TIME POSITION VALIDATION
// ========================================

function validateTimePosition(
  value: unknown,
  range: TimeRange | null,
  path: string,
  context: DiagramValidationContext
): value is number {
  if (
    !validateNumber(
      value,
      path,
      context
    )
  ) {
    return false;
  }

  if (
    range &&
    (
      value < range.start ||
      value > range.end
    )
  ) {
    addValidationIssue(
      context,
      "INVALID_RANGE",
      path,
      "Time position is outside the waveform range."
    );

    return false;
  }

  return true;
}

// ========================================
// TIME INTERVAL VALIDATION
// ========================================

function validateTimeInterval(
  object: DiagramRecord,
  range: TimeRange | null,
  path: string,
  context: DiagramValidationContext
): TimeRange | null {
  const validStart = validateTimePosition(
    object.startTime,
    range,
    `${path}.startTime`,
    context
  );

  const validEnd = validateTimePosition(
    object.endTime,
    range,
    `${path}.endTime`,
    context
  );

  if (!validStart || !validEnd) {
    return null;
  }

  const start = object.startTime as number;
  const end = object.endTime as number;

  if (
    end <= start ||
    !Number.isFinite(end - start)
  ) {
    addValidationIssue(
      context,
      "INVALID_RANGE",
      path,
      "End time must be greater than start time."
    );

    return null;
  }

  return { start, end };
}

// ========================================
// DIGITAL AND BUS SEGMENTS
// ========================================

function validateSignalSegments(
  segments: unknown,
  traceType: "digital" | "bus",
  range: TimeRange | null,
  path: string,
  context: DiagramValidationContext
): void {
  if (
    !validateArray(
      segments,
      path,
      context,
      WAVEFORM_LAYOUT.maximumSegments,
      1
    )
  ) {
    return;
  }

  let previousEnd = -Infinity;

  segments.forEach((segment, index) => {
    const segmentPath =
      `${path}[${index}]`;

    if (
      !validateObject(
        segment,
        segmentPath,
        context
      )
    ) {
      return;
    }

    if (traceType === "digital") {
      validateProperties(
        segment,
        ["startTime", "endTime", "level"],
        ["label"],
        segmentPath,
        context
      );

      validateEnum(
        segment.level,
        DIGITAL_LEVELS,
        `${segmentPath}.level`,
        context
      );

      validateOptionalText(
        segment.label,
        `${segmentPath}.label`,
        context
      );
    } else {
      validateProperties(
        segment,
        ["startTime", "endTime", "value"],
        ["state"],
        segmentPath,
        context
      );

      validateString(
        segment.value,
        `${segmentPath}.value`,
        context,
        LIMITS.maximumLabelLength
      );

      if (segment.state !== undefined) {
        validateEnum(
          segment.state,
          BUS_STATES,
          `${segmentPath}.state`,
          context
        );
      }
    }

    const interval = validateTimeInterval(
      segment,
      range,
      segmentPath,
      context
    );

    if (!interval) {
      return;
    }

    if (interval.start < previousEnd) {
      addValidationIssue(
        context,
        "OVERLAPPING_ELEMENTS",
        segmentPath,
        "Signal segments overlap or are not chronologically ordered."
      );
    }

    previousEnd = Math.max(
      previousEnd,
      interval.end
    );
  });
}

// ========================================
// ANALOG SIGNAL VALIDATION
// ========================================

function validateAnalogTrace(
  trace: DiagramRecord,
  range: TimeRange | null,
  path: string,
  context: DiagramValidationContext
): void {
  validateProperties(
    trace,
    [
      "id",
      "type",
      "label",
      "minimumValue",
      "maximumValue",
      "samples",
    ],
    [
      "unit",
      "color",
      "interpolation",
      "showSamplePoints",
    ],
    path,
    context
  );

  validateOptionalText(
    trace.unit,
    `${path}.unit`,
    context,
    LIMITS.maximumUnitLength
  );

  if (trace.interpolation !== undefined) {
    validateEnum(
      trace.interpolation,
      INTERPOLATION_TYPES,
      `${path}.interpolation`,
      context
    );
  }

  if (trace.showSamplePoints !== undefined) {
    validateBoolean(
      trace.showSamplePoints,
      `${path}.showSamplePoints`,
      context
    );
  }

  const validMinimum = validateNumber(
    trace.minimumValue,
    `${path}.minimumValue`,
    context
  );

  const validMaximum = validateNumber(
    trace.maximumValue,
    `${path}.maximumValue`,
    context
  );

  let valueRange: {
    minimum: number;
    maximum: number;
  } | null = null;

  if (validMinimum && validMaximum) {
    const minimum =
      trace.minimumValue as number;

    const maximum =
      trace.maximumValue as number;

    if (
      maximum <= minimum ||
      !Number.isFinite(maximum - minimum)
    ) {
      addValidationIssue(
        context,
        "INVALID_RANGE",
        path,
        "Analog maximum value must exceed minimum value."
      );
    } else {
      valueRange = { minimum, maximum };
    }
  }

  if (
    !validateArray(
      trace.samples,
      `${path}.samples`,
      context,
      WAVEFORM_LAYOUT.maximumSamples,
      2
    )
  ) {
    return;
  }

  let previousTime = -Infinity;

  trace.samples.forEach((sample, index) => {
    const samplePath =
      `${path}.samples[${index}]`;

    if (
      !validateObject(
        sample,
        samplePath,
        context
      )
    ) {
      return;
    }

    validateProperties(
      sample,
      ["time", "value"],
      [],
      samplePath,
      context
    );

    if (
      validateTimePosition(
        sample.time,
        range,
        `${samplePath}.time`,
        context
      )
    ) {
      if (sample.time <= previousTime) {
        addValidationIssue(
          context,
          "INVALID_RANGE",
          `${samplePath}.time`,
          "Analog sample times must be strictly increasing."
        );
      }

      previousTime = Math.max(
        previousTime,
        sample.time
      );
    }

    if (
      validateNumber(
        sample.value,
        `${samplePath}.value`,
        context
      ) &&
      valueRange
    ) {
      if (
        sample.value < valueRange.minimum ||
        sample.value > valueRange.maximum
      ) {
        addValidationIssue(
          context,
          "INVALID_RANGE",
          `${samplePath}.value`,
          "Analog sample exceeds its declared value range."
        );
      }
    }
  });
}

// ========================================
// INDIVIDUAL TRACE VALIDATION
// ========================================

function validateTrace(
  trace: unknown,
  range: TimeRange | null,
  path: string,
  context: DiagramValidationContext
): void {
  if (!validateObject(trace, path, context)) {
    return;
  }

  validateString(
    trace.label,
    `${path}.label`,
    context,
    LIMITS.maximumLabelLength
  );

  validateOptionalColor(
    trace.color,
    `${path}.color`,
    context
  );

  if (
    !validateEnum(
      trace.type,
      TRACE_TYPES,
      `${path}.type`,
      context
    )
  ) {
    return;
  }

  if (trace.type === "analog") {
    validateAnalogTrace(
      trace,
      range,
      path,
      context
    );

    return;
  }

  validateProperties(
    trace,
    ["id", "type", "label", "segments"],
    ["color"],
    path,
    context
  );

  validateSignalSegments(
    trace.segments,
    trace.type,
    range,
    `${path}.segments`,
    context
  );
}

// ========================================
// MARKER VALIDATION
// ========================================

function validateMarkers(
  markers: unknown,
  range: TimeRange | null,
  path: string,
  context: DiagramValidationContext
): void {
  if (
    !validateArray(
      markers,
      path,
      context,
      LIMITS.maximumMarkers
    )
  ) {
    return;
  }

  collectUniqueIds(markers, path, context);

  markers.forEach((marker, index) => {
    const markerPath = `${path}[${index}]`;

    if (
      !validateObject(
        marker,
        markerPath,
        context
      )
    ) {
      return;
    }

    validateProperties(
      marker,
      ["id", "time"],
      ["label", "color", "style"],
      markerPath,
      context
    );

    validateTimePosition(
      marker.time,
      range,
      `${markerPath}.time`,
      context
    );

    validateOptionalText(
      marker.label,
      `${markerPath}.label`,
      context
    );

    validateOptionalColor(
      marker.color,
      `${markerPath}.color`,
      context
    );

    if (marker.style !== undefined) {
      validateEnum(
        marker.style,
        MARKER_STYLES,
        `${markerPath}.style`,
        context
      );
    }
  });
}

// ========================================
// REGION VALIDATION
// ========================================

function validateRegions(
  regions: unknown,
  range: TimeRange | null,
  path: string,
  context: DiagramValidationContext
): void {
  if (
    !validateArray(
      regions,
      path,
      context,
      LIMITS.maximumRegions
    )
  ) {
    return;
  }

  collectUniqueIds(regions, path, context);

  regions.forEach((region, index) => {
    const regionPath = `${path}[${index}]`;

    if (
      !validateObject(
        region,
        regionPath,
        context
      )
    ) {
      return;
    }

    validateProperties(
      region,
      ["id", "startTime", "endTime"],
      ["label", "color"],
      regionPath,
      context
    );

    validateTimeInterval(
      region,
      range,
      regionPath,
      context
    );

    validateOptionalText(
      region.label,
      `${regionPath}.label`,
      context
    );

    validateOptionalColor(
      region.color,
      `${regionPath}.color`,
      context
    );
  });
}

// ========================================
// MEASUREMENT VALIDATION
// ========================================

function validateMeasurements(
  measurements: unknown,
  range: TimeRange | null,
  traceIds: ReadonlySet<string>,
  path: string,
  context: DiagramValidationContext
): void {
  if (
    !validateArray(
      measurements,
      path,
      context,
      LIMITS.maximumMeasurements
    )
  ) {
    return;
  }

  collectUniqueIds(
    measurements,
    path,
    context
  );

  measurements.forEach(
    (measurement, index) => {
      const measurementPath =
        `${path}[${index}]`;

      if (
        !validateObject(
          measurement,
          measurementPath,
          context
        )
      ) {
        return;
      }

      validateProperties(
        measurement,
        [
          "id",
          "startTime",
          "endTime",
          "label",
        ],
        ["traceId", "color"],
        measurementPath,
        context
      );

      validateTimeInterval(
        measurement,
        range,
        measurementPath,
        context
      );

      validateString(
        measurement.label,
        `${measurementPath}.label`,
        context,
        LIMITS.maximumLabelLength
      );

      validateOptionalColor(
        measurement.color,
        `${measurementPath}.color`,
        context
      );

      if (measurement.traceId !== undefined) {
        validateReference(
          measurement.traceId,
          traceIds,
          `${measurementPath}.traceId`,
          context
        );
      }
    }
  );
}

// ========================================
// ANNOTATION VALIDATION
// ========================================

function validateAnnotations(
  annotations: unknown,
  range: TimeRange | null,
  traceIds: ReadonlySet<string>,
  path: string,
  context: DiagramValidationContext
): void {
  if (
    !validateArray(
      annotations,
      path,
      context,
      LIMITS.maximumAnnotations
    )
  ) {
    return;
  }

  collectUniqueIds(
    annotations,
    path,
    context
  );

  annotations.forEach(
    (annotation, index) => {
      const annotationPath =
        `${path}[${index}]`;

      if (
        !validateObject(
          annotation,
          annotationPath,
          context
        )
      ) {
        return;
      }

      validateProperties(
        annotation,
        ["id", "text", "time"],
        ["traceId", "position"],
        annotationPath,
        context
      );

      validateString(
        annotation.text,
        `${annotationPath}.text`,
        context,
        LIMITS.maximumLabelLength
      );

      validateTimePosition(
        annotation.time,
        range,
        `${annotationPath}.time`,
        context
      );

      if (annotation.traceId !== undefined) {
        validateReference(
          annotation.traceId,
          traceIds,
          `${annotationPath}.traceId`,
          context
        );
      }

      if (annotation.position !== undefined) {
        validateEnum(
          annotation.position,
          ANNOTATION_POSITIONS,
          `${annotationPath}.position`,
          context
        );
      }
    }
  );
}

// ========================================
// COMPLETE WAVEFORM VALIDATION
// ========================================

export function validateWaveformDiagram(
  diagram: unknown,
  context: DiagramValidationContext,
  path = "$"
): boolean {
  const initialErrorCount =
    context.statistics.errorCount;

  if (
    !validateObject(
      diagram,
      path,
      context
    )
  ) {
    return false;
  }

  validateProperties(
    diagram,
    [
      "version",
      "type",
      "kind",
      "title",
      "width",
      "startTime",
      "endTime",
      "timeUnit",
      "tickInterval",
      "traces",
      "markers",
      "regions",
      "measurements",
      "annotations",
    ],
    [
      "showGrid",
      "showTimeAxis",
    ],
    path,
    context
  );

  if (diagram.version !== 1) {
    addValidationIssue(
      context,
      "INVALID_VERSION",
      `${path}.version`,
      "Waveform diagram version must be 1."
    );
  }

  validateEnum(
    diagram.type,
    ["waveform"] as const,
    `${path}.type`,
    context
  );

  validateEnum(
    diagram.kind,
    WAVEFORM_KINDS,
    `${path}.kind`,
    context
  );

  validateString(
    diagram.title,
    `${path}.title`,
    context,
    300
  );

  validateNumber(
    diagram.width,
    `${path}.width`,
    context,
    WAVEFORM_LAYOUT.minimumWidth,
    WAVEFORM_LAYOUT.maximumWidth
  );

  validateString(
    diagram.timeUnit,
    `${path}.timeUnit`,
    context,
    LIMITS.maximumUnitLength
  );

  const range = validateTimeInterval(
    diagram,
    null,
    path,
    context
  );

  // Validate time-axis tick interval.

  if (
    validateNumber(
      diagram.tickInterval,
      `${path}.tickInterval`,
      context
    )
  ) {
    if (diagram.tickInterval <= 0) {
      addValidationIssue(
        context,
        "INVALID_RANGE",
        `${path}.tickInterval`,
        "Tick interval must be positive."
      );
    } else if (range) {
      const tickCount =
        Math.floor(
          (range.end - range.start) /
            diagram.tickInterval +
            1e-10
        ) + 1;

      if (
        !Number.isFinite(tickCount) ||
        tickCount > WAVEFORM_LAYOUT.maximumTicks
      ) {
        addValidationIssue(
          context,
          "LIMIT_EXCEEDED",
          `${path}.tickInterval`,
          "Waveform contains too many time-axis ticks."
        );
      } else if (tickCount < 2) {
        addValidationIssue(
          context,
          "ACADEMIC_WARNING",
          `${path}.tickInterval`,
          "Only one time-axis tick will be displayed.",
          "warning"
        );
      }
    }
  }

  // Validate optional display settings.

  if (diagram.showGrid !== undefined) {
    validateBoolean(
      diagram.showGrid,
      `${path}.showGrid`,
      context
    );
  }

  if (diagram.showTimeAxis !== undefined) {
    validateBoolean(
      diagram.showTimeAxis,
      `${path}.showTimeAxis`,
      context
    );
  }

  // Validate signal traces and their IDs.

  let traceIds = new Set<string>();

  if (
    validateArray(
      diagram.traces,
      `${path}.traces`,
      context,
      WAVEFORM_LAYOUT.maximumTraces,
      1
    )
  ) {
    traceIds = collectUniqueIds(
      diagram.traces,
      `${path}.traces`,
      context
    );

    diagram.traces.forEach((trace, index) => {
      validateTrace(
        trace,
        range,
        `${path}.traces[${index}]`,
        context
      );
    });
  }

  // Validate waveform decorations.

  validateMarkers(
    diagram.markers,
    range,
    `${path}.markers`,
    context
  );

  validateRegions(
    diagram.regions,
    range,
    `${path}.regions`,
    context
  );

  validateMeasurements(
    diagram.measurements,
    range,
    traceIds,
    `${path}.measurements`,
    context
  );

  validateAnnotations(
    diagram.annotations,
    range,
    traceIds,
    `${path}.annotations`,
    context
  );

  return (
    context.statistics.errorCount ===
    initialErrorCount
  );
}
