
import type {
  TimingDiagram,
  DiagramColor,
} from "../../types/academicDiagram";

interface TimingDiagramRendererProps {
  diagram: TimingDiagram;
}

const COLORS: Record<DiagramColor, string> = {
  neutral: "#e2e8f0",
  blue: "#bae6fd",
  green: "#dcfce7",
  yellow: "#fef3c7",
  purple: "#e9d5ff",
  orange: "#fed7aa",
  red: "#fecdd3",
};

const BORDER = "#475569";
const TEXT = "#172033";

const LABEL_WIDTH = 160;
const CELL_WIDTH = 68;
const ROW_HEIGHT = 42;
const SECTION_HEADER = 58;
const SECTION_GAP = 28;
const PADDING = 24;

export default function TimingDiagramRenderer({
  diagram,
}: TimingDiagramRendererProps) {
  const gridWidth =
    diagram.totalCycles * CELL_WIDTH;

  const width =
    LABEL_WIDTH + gridWidth + PADDING * 2;

  let currentY = PADDING;

  const sections = diagram.sections.map(
    (section) => {
      const sectionY = currentY;

      const rowsY =
        sectionY + SECTION_HEADER;

      const rowsHeight =
        section.rows.length * ROW_HEIGHT;

      currentY =
        rowsY + rowsHeight + SECTION_GAP;

      return {
        section,
        sectionY,
        rowsY,
        rowsHeight,
      };
    }
  );

  const height = currentY + 45;

  const gridX = PADDING + LABEL_WIDTH;

  return (
    <figure
      className="iq-academic-timing"
      style={{
        margin: "16px 0",
        maxWidth: "100%",
      }}
    >
      <div
        style={{
          overflowX: "auto",
          background: "#ffffff",
          border: "1px solid #cbd5e1",
          borderRadius: 12,
          padding: 12,
        }}
      >
        <svg
          xmlns="http://www.w3.org/2000/svg"
          viewBox={`0 0 ${width} ${height}`}
          role="img"
          aria-label={diagram.title}
          style={{
            display: "block",
            width: "100%",
            minWidth: width,
            height: "auto",
            fontFamily: "Arial, sans-serif",
          }}
        >
          <title>{diagram.title}</title>

          <rect
            width={width}
            height={height}
            fill="#ffffff"
          />

          {sections.map(
            (
              {
                section,
                sectionY,
                rowsY,
                rowsHeight,
              },
              sectionIndex
            ) => (
              <g key={sectionIndex}>
                {/* SECTION TITLE */}

                <text
                  x={PADDING}
                  y={sectionY + 18}
                  fontSize={17}
                  fontWeight={600}
                  fill={TEXT}
                >
                  {section.title}
                </text>

                {/* CLOCK CYCLE HEADERS */}

                {Array.from(
                  { length: diagram.totalCycles },
                  (_, cycleIndex) => (
                    <g key={cycleIndex}>
                      <rect
                        x={
                          gridX +
                          cycleIndex * CELL_WIDTH
                        }
                        y={rowsY - 30}
                        width={CELL_WIDTH}
                        height={30}
                        fill="#f1f5f9"
                        stroke="#cbd5e1"
                      />

                      <text
                        x={
                          gridX +
                          cycleIndex * CELL_WIDTH +
                          CELL_WIDTH / 2
                        }
                        y={rowsY - 11}
                        textAnchor="middle"
                        fontSize={13}
                        fill={TEXT}
                      >
                        {cycleIndex + 1}
                      </text>
                    </g>
                  )
                )}

                {/* BACKGROUND GRID */}

                {section.rows.map(
                  (row, rowIndex) => {
                    const rowY =
                      rowsY +
                      rowIndex * ROW_HEIGHT;

                    return (
                      <g key={rowIndex}>
                        <text
                          x={PADDING}
                          y={rowY + ROW_HEIGHT / 2}
                          dominantBaseline="middle"
                          fontSize={14}
                          fontWeight={500}
                          fill={TEXT}
                        >
                          {row.label}
                        </text>

                        {Array.from(
                          {
                            length:
                              diagram.totalCycles,
                          },
                          (_, cycleIndex) => (
                            <rect
                              key={cycleIndex}
                              x={
                                gridX +
                                cycleIndex *
                                  CELL_WIDTH
                              }
                              y={rowY}
                              width={CELL_WIDTH}
                              height={ROW_HEIGHT}
                              fill="#ffffff"
                              stroke="#e2e8f0"
                            />
                          )
                        )}

                        {/* EXECUTION STAGES */}

                        {row.stages.map(
                          (stage, stageIndex) => {
                            const stageX =
                              gridX +
                              (stage.startCycle - 1) *
                                CELL_WIDTH;

                            const stageWidth =
                              stage.duration *
                              CELL_WIDTH;

                            const color =
                              COLORS[
                                stage.color ??
                                  "neutral"
                              ] ?? COLORS.neutral;

                            return (
                              <g key={stageIndex}>
                                <rect
                                  x={stageX + 1}
                                  y={rowY + 3}
                                  width={
                                    stageWidth - 2
                                  }
                                  height={
                                    ROW_HEIGHT - 6
                                  }
                                  rx={3}
                                  fill={color}
                                  stroke={BORDER}
                                  strokeWidth={1}
                                />

                                <text
                                  x={
                                    stageX +
                                    stageWidth / 2
                                  }
                                  y={
                                    rowY +
                                    ROW_HEIGHT / 2
                                  }
                                  dominantBaseline="middle"
                                  textAnchor="middle"
                                  fontSize={13}
                                  fontWeight={500}
                                  fill={TEXT}
                                >
                                  {stage.label}
                                </text>
                              </g>
                            );
                          }
                        )}
                      </g>
                    );
                  }
                )}

                {/* GRID OUTLINE */}

                <rect
                  x={gridX}
                  y={rowsY}
                  width={gridWidth}
                  height={rowsHeight}
                  fill="none"
                  stroke="#94a3b8"
                />
              </g>
            )
          )}

          {/* TIME AXIS */}

          <line
            x1={gridX}
            y1={height - 35}
            x2={gridX + gridWidth}
            y2={height - 35}
            stroke={BORDER}
            strokeWidth={2}
          />

          <polygon
            points={
              `${gridX + gridWidth},${height - 35} ` +
              `${gridX + gridWidth - 10},${height - 40} ` +
              `${gridX + gridWidth - 10},${height - 30}`
            }
            fill={BORDER}
          />

          <text
            x={gridX + gridWidth / 2}
            y={height - 12}
            textAnchor="middle"
            fontSize={14}
            fontWeight={600}
            fill={TEXT}
          >
            {diagram.axisLabel}
          </text>
        </svg>
      </div>

      <figcaption
        style={{
          textAlign: "center",
          fontWeight: 600,
          marginTop: 10,
          fontSize: 14,
        }}
      >
        {diagram.title}
      </figcaption>
    </figure>
  );
}

