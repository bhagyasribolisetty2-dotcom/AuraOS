
import type { ReactNode } from "react";

import type {
  CircuitComponent,
  CircuitComponentType,
} from "../../types/academicDiagram";

import {
  getCircuitSymbol,
  getAllCircuitPinPositions,
} from "../../services/circuitSymbolService";

// ========================================
// COMPONENT PROPS
// ========================================

interface CircuitComponentSymbolProps {
  component: CircuitComponent;
  showPins?: boolean;
}

const STROKE = "#334155";
const TEXT = "#172033";

// ========================================
// ELECTRONIC SYMBOL SHAPES
// ========================================

function renderSymbol(
  type: CircuitComponentType
): ReactNode {
  switch (type) {

    // RESISTOR

    case "resistor":
      return (
        <path d="
          M -50 0 H -30
          L -25 -10
          L -15 10
          L -5 -10
          L 5 10
          L 15 -10
          L 25 10
          L 30 0 H 50
        " />
      );

    // CAPACITOR

    case "capacitor":
      return (
        <>
          <path d="M -50 0 H -6" />
          <path d="M -6 -20 V 20" />
          <path d="M 6 -20 V 20" />
          <path d="M 6 0 H 50" />
        </>
      );

    // POLARIZED CAPACITOR

    case "polarized-capacitor":
      return (
        <>
          <path d="M -50 0 H -6" />
          <path d="M -6 -20 V 20" />
          <path d="M 12 -20 Q -2 0 12 20" />
          <path d="M 5 0 H 50" />

          <path d="
            M -25 -23 H -15
            M -20 -28 V -18
          " />
        </>
      );

    // INDUCTOR

    case "inductor":
      return (
        <path d="
          M -50 0 H -32
          A 8 8 0 0 1 -16 0
          A 8 8 0 0 1 0 0
          A 8 8 0 0 1 16 0
          A 8 8 0 0 1 32 0
          H 50
        " />
      );

    // DIODE FAMILY

    case "diode":
    case "led":
    case "zener-diode":
      return (
        <>
          <path d="M -50 0 H -15" />

          <polygon
            points="-15,-16 -15,16 15,0"
            fill="#ffffff"
          />

          <path d="M 15 -16 V 16" />
          <path d="M 15 0 H 50" />

          {type === "zener-diode" && (
            <path d="
              M 7 -22 L 15 -16
              M 15 16 L 23 22
            " />
          )}

          {type === "led" && (
            <>
              <path d="
                M 0 -21 L 16 -37
                M 9 -37 H 16 V -30
              " />

              <path d="
                M 16 -20 L 32 -36
                M 25 -36 H 32 V -29
              " />
            </>
          )}
        </>
      );

    // DC VOLTAGE SOURCE

    case "dc-source":
      return (
        <>
          <path d="M -50 0 H -23" />
          <circle cx="0" cy="0" r="23" />
          <path d="M 23 0 H 50" />

          <path d="
            M -16 0 H -6
            M -11 -5 V 5
            M 6 0 H 16
          " />
        </>
      );

    // AC VOLTAGE SOURCE

    case "ac-source":
      return (
        <>
          <path d="M -50 0 H -23" />
          <circle cx="0" cy="0" r="23" />
          <path d="M 23 0 H 50" />

          <path d="
            M -16 0
            Q -8 -18 0 0
            Q 8 18 16 0
          " />
        </>
      );

    // CURRENT SOURCE

    case "current-source":
      return (
        <>
          <path d="M -50 0 H -23" />
          <circle cx="0" cy="0" r="23" />
          <path d="M 23 0 H 50" />

          <path d="M -14 0 H 14" />

          <polygon
            points="14,0 5,-5 5,5"
            fill={STROKE}
          />
        </>
      );

    // GROUND

    case "ground":
      return (
        <>
          <path d="M 0 -30 V 0" />
          <path d="M -20 0 H 20" />
          <path d="M -13 8 H 13" />
          <path d="M -6 16 H 6" />
        </>
      );

    // OPEN AND CLOSED SWITCHES

    case "switch-open":
    case "switch-closed":
      return (
        <>
          <path d="M -50 0 H -22" />
          <path d="M 22 0 H 50" />

          <circle cx="-19" cy="0" r="3" />
          <circle cx="19" cy="0" r="3" />

          {type === "switch-open" ? (
            <path d="M -16 -2 L 15 -24" />
          ) : (
            <path d="M -16 0 H 16" />
          )}
        </>
      );

    // FUSE

    case "fuse":
      return (
        <>
          <path d="M -50 0 H -25" />

          <rect
            x="-25"
            y="-10"
            width="50"
            height="20"
            fill="#ffffff"
          />

          <path d="M -25 0 H 50" />
        </>
      );

    // BIPOLAR JUNCTION TRANSISTORS

    case "npn-transistor":
    case "pnp-transistor":
      return (
        <>
          <circle
            cx="0"
            cy="0"
            r="36"
          />

          {/* BASE */}

          <path d="M -50 0 H -12" />
          <path d="M -12 -24 V 24" />

          {/* COLLECTOR */}

          <path d="
            M -12 -12
            L 30 -36
            V -50
          " />

          {/* EMITTER */}

          <path d="
            M -12 12
            L 30 36
            V 50
          " />

          {/* EMITTER DIRECTION */}

          {type === "npn-transistor" ? (
            <polygon
              points="23,32 9,30 15,20"
              fill={STROKE}
            />
          ) : (
            <polygon
              points="1,19 15,20 9,30"
              fill={STROKE}
            />
          )}
        </>
      );

    // OPERATIONAL AMPLIFIER

    case "op-amp":
      return (
        <>
          <polygon
            points="-35,-45 -35,45 45,0"
            fill="#ffffff"
          />

          {/* INPUT PINS */}

          <path d="M -60 -20 H -35" />
          <path d="M -60 20 H -35" />

          {/* OUTPUT PIN */}

          <path d="M 45 0 H 60" />

          {/* POWER SUPPLY PINS */}

          <path d="M 0 -60 V -25.3125" />
          <path d="M 0 60 V 25.3125" />

          {/* INPUT POLARITY */}

          <path d="M -29 -20 H -17" />

          <path d="
            M -29 20 H -17
            M -23 14 V 26
          " />
        </>
      );

    // TRANSFORMER

    case "transformer":
      return (
        <>
          {/* PRIMARY WINDING */}

          <path d="
            M -60 -40 H -28 V -32
            A 8 8 0 0 1 -28 -16
            A 8 8 0 0 1 -28 0
            A 8 8 0 0 1 -28 16
            A 8 8 0 0 1 -28 32
            V 40 H -60
          " />

          {/* SECONDARY WINDING */}

          <path d="
            M 60 -40 H 28 V -32
            A 8 8 0 0 0 28 -16
            A 8 8 0 0 0 28 0
            A 8 8 0 0 0 28 16
            A 8 8 0 0 0 28 32
            V 40 H 60
          " />

          {/* MAGNETIC CORE */}

          <path d="
            M -5 -36 V 36
            M 5 -36 V 36
          " />
        </>
      );
  }
}

// ========================================
// MAIN COMPONENT SYMBOL RENDERER
// ========================================

export default function CircuitComponentSymbol({
  component,
  showPins = false,
}: CircuitComponentSymbolProps) {
  const {
    x,
    y,
    rotation,
    type,
    label,
    value,
  } = component;

  const scale = component.scale ?? 1;

  const definition = getCircuitSymbol(type);

  const pins = getAllCircuitPinPositions(
    component
  );

  const vertical =
    rotation === 90 ||
    rotation === 270;

  const labelOffset =
    (
      vertical
        ? definition.width
        : definition.height
    ) * scale / 2 + 18;

  const labelY = y + labelOffset;

  return (
    <g>
      {/* COMPONENT BODY */}

      <g
        transform={
          `translate(${x}, ${y}) ` +
          `rotate(${rotation}) ` +
          `scale(${scale})`
        }
        stroke={STROKE}
        strokeWidth={1.8}
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      >
        {renderSymbol(type)}
      </g>

      {/* COMPONENT NAME */}

      {label && (
        <text
          x={x}
          y={labelY}
          textAnchor="middle"
          fontSize={13}
          fontWeight={600}
          fill={TEXT}
        >
          {label}
        </text>
      )}

      {/* COMPONENT VALUE */}

      {value && (
        <text
          x={x}
          y={labelY + (label ? 17 : 0)}
          textAnchor="middle"
          fontSize={12}
          fill={TEXT}
        >
          {value}
        </text>
      )}

      {/* OPTIONAL DEBUG PIN MARKERS */}

      {showPins && pins.map((pin) => (
        <g key={pin.id}>
          <circle
            cx={pin.x}
            cy={pin.y}
            r={4}
            fill="#ffffff"
            stroke="#2563eb"
            strokeWidth={1.5}
          />

          <text
            x={pin.x + 7}
            y={pin.y - 7}
            fontSize={10}
            fill="#2563eb"
          >
            {pin.id}
          </text>
        </g>
      ))}
    </g>
  );
}
