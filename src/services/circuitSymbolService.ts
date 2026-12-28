
import type {
  CircuitComponent,
  CircuitComponentType,
  DiagramPoint,
} from "../types/academicDiagram";

// ========================================
// SYMBOL GEOMETRY TYPES
// ========================================

export interface CircuitSymbolPin {
  id: string;
  x: number;
  y: number;
}

export interface CircuitSymbolDefinition {
  width: number;
  height: number;
  pins: CircuitSymbolPin[];
}

// ========================================
// STANDARD TWO-PIN COMPONENT
// ========================================

function twoPinSymbol(
  firstPin = "1",
  secondPin = "2"
): CircuitSymbolDefinition {
  return {
    width: 100,
    height: 60,
    pins: [
      { id: firstPin, x: -50, y: 0 },
      { id: secondPin, x: 50, y: 0 },
    ],
  };
}

// ========================================
// ELECTRONIC SYMBOL LIBRARY
// ========================================

export const CIRCUIT_SYMBOLS: Record<
  CircuitComponentType,
  CircuitSymbolDefinition
> = {
  resistor: twoPinSymbol(),

  capacitor: twoPinSymbol(),

  "polarized-capacitor":
    twoPinSymbol("positive", "negative"),

  inductor: twoPinSymbol(),

  diode: twoPinSymbol("anode", "cathode"),

  led: twoPinSymbol("anode", "cathode"),

  "zener-diode":
    twoPinSymbol("anode", "cathode"),

  "dc-source":
    twoPinSymbol("positive", "negative"),

  "ac-source": twoPinSymbol(),

  "current-source":
    twoPinSymbol("from", "to"),

  "switch-open": twoPinSymbol(),

  "switch-closed": twoPinSymbol(),

  fuse: twoPinSymbol(),

  ground: {
    width: 60,
    height: 60,
    pins: [
      { id: "ground", x: 0, y: -30 },
    ],
  },

  "npn-transistor": {
    width: 100,
    height: 100,
    pins: [
      { id: "base", x: -50, y: 0 },
      { id: "collector", x: 30, y: -50 },
      { id: "emitter", x: 30, y: 50 },
    ],
  },

  "pnp-transistor": {
    width: 100,
    height: 100,
    pins: [
      { id: "base", x: -50, y: 0 },
      { id: "collector", x: 30, y: -50 },
      { id: "emitter", x: 30, y: 50 },
    ],
  },

  "op-amp": {
    width: 120,
    height: 120,
    pins: [
      {
        id: "inverting",
        x: -60,
        y: -20,
      },
      {
        id: "non-inverting",
        x: -60,
        y: 20,
      },
      {
        id: "output",
        x: 60,
        y: 0,
      },
      {
        id: "positive-supply",
        x: 0,
        y: -60,
      },
      {
        id: "negative-supply",
        x: 0,
        y: 60,
      },
    ],
  },

  transformer: {
    width: 120,
    height: 100,
    pins: [
      {
        id: "primary-1",
        x: -60,
        y: -40,
      },
      {
        id: "primary-2",
        x: -60,
        y: 40,
      },
      {
        id: "secondary-1",
        x: 60,
        y: -40,
      },
      {
        id: "secondary-2",
        x: 60,
        y: 40,
      },
    ],
  },
};

// ========================================
// GET SYMBOL DEFINITION
// ========================================

export function getCircuitSymbol(
  type: CircuitComponentType
): CircuitSymbolDefinition {
  if (
    !Object.prototype.hasOwnProperty.call(
      CIRCUIT_SYMBOLS,
      type
    )
  ) {
    throw new Error(
      `Unsupported circuit component: ${type}`
    );
  }

  return CIRCUIT_SYMBOLS[type];
}

// ========================================
// TRANSFORM LOCAL SYMBOL COORDINATES
// ========================================

export function transformCircuitPoint(
  component: CircuitComponent,
  point: DiagramPoint
): DiagramPoint {
  const scale = component.scale ?? 1;

  if (
    !Number.isFinite(scale) ||
    scale <= 0 ||
    !Number.isFinite(component.x) ||
    !Number.isFinite(component.y) ||
    !Number.isFinite(point.x) ||
    !Number.isFinite(point.y)
  ) {
    throw new Error(
      "Invalid circuit component geometry."
    );
  }

  const x = point.x * scale;
  const y = point.y * scale;

  let rotatedX: number;
  let rotatedY: number;

  switch (component.rotation) {
    case 0:
      rotatedX = x;
      rotatedY = y;
      break;

    case 90:
      rotatedX = -y;
      rotatedY = x;
      break;

    case 180:
      rotatedX = -x;
      rotatedY = -y;
      break;

    case 270:
      rotatedX = y;
      rotatedY = -x;
      break;

    default:
      throw new Error(
        "Unsupported circuit rotation."
      );
  }

  const result = {
    x: component.x + rotatedX,
    y: component.y + rotatedY,
  };

  if (
    !Number.isFinite(result.x) ||
    !Number.isFinite(result.y)
  ) {
    throw new Error(
      "Circuit coordinates exceed valid limits."
    );
  }

  return result;
}

// ========================================
// GET ONE COMPONENT PIN POSITION
// ========================================

export function getCircuitPinPosition(
  component: CircuitComponent,
  pinId: string
): DiagramPoint {
  const symbol = getCircuitSymbol(
    component.type
  );

  const pin = symbol.pins.find(
    (item) => item.id === pinId
  );

  if (!pin) {
    throw new Error(
      `Pin "${pinId}" does not exist on ` +
      `component "${component.id}".`
    );
  }

  return transformCircuitPoint(
    component,
    pin
  );
}

// ========================================
// GET ALL COMPONENT PIN POSITIONS
// ========================================

export function getAllCircuitPinPositions(
  component: CircuitComponent
): CircuitSymbolPin[] {
  const symbol = getCircuitSymbol(
    component.type
  );

  return symbol.pins.map((pin) => ({
    id: pin.id,
    ...transformCircuitPoint(
      component,
      pin
    ),
  }));
}

// ========================================
// GET SUPPORTED COMPONENT TYPES
// ========================================

export function getSupportedCircuitComponents():
  CircuitComponentType[] {
  return Object.keys(
    CIRCUIT_SYMBOLS
  ) as CircuitComponentType[];
}
