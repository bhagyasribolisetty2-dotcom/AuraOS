
import { useState } from "react";

import {
  ReactFlow,
  Background,
  Controls,
  MiniMap,
  Handle,
  Position,
  useNodesState,
  type Node,
  type Edge,
  type NodeProps,
  type NodeTypes,
} from "@xyflow/react";

import {
  Network,
  Maximize2,
  Minimize2,
  MousePointer2,
} from "lucide-react";

import { parseAIJson } from "../services/aiContentParser";

import "@xyflow/react/dist/style.css";
import "../styles/aiInteractive.css";

interface MindMapBranch {
  title: string;
  children: string[];
}

interface MindMapContent {
  title: string;
  branches: MindMapBranch[];
}

type MindNodeData = {
  label: string;
  kind: "root" | "branch" | "child";
  color: string;
  direction: "left" | "right";
  branchId: string;
  collapsed?: boolean;
};

type MindNode = Node<MindNodeData, "mindNode">;

const branchColors = [
  "#8b5cf6",
  "#3b82f6",
  "#10b981",
  "#f59e0b",
  "#ec4899",
  "#06b6d4",
];

function parseMindMap(
  content: string
): MindMapContent {
  const data = parseAIJson(content) as MindMapContent;

  if (
    !data ||
    typeof data.title !== "string" ||
    !Array.isArray(data.branches) ||
    data.branches.length === 0
  ) {
    throw new Error("Invalid mind map content.");
  }

  return {
    title: data.title,
    branches: data.branches.slice(0, 6).map((branch) => {
      if (
        !branch ||
        typeof branch.title !== "string" ||
        !Array.isArray(branch.children)
      ) {
        throw new Error("Invalid mind map branch.");
      }

      return {
        title: branch.title,
        children: branch.children
          .filter(
            (child) => typeof child === "string"
          )
          .slice(0, 4),
      };
    }),
  };
}

function MindMapNode({
  data,
}: NodeProps<MindNode>) {
  const left = data.direction === "left";

  return (
    <div
      className={`aura-map-node aura-map-${data.kind}`}
      style={{
        borderColor: data.color,
      }}
    >
      {data.kind === "root" ? (
        <>
          <Handle
            id="left"
            type="source"
            position={Position.Left}
          />

          <Handle
            id="right"
            type="source"
            position={Position.Right}
          />

          <Network size={25} />
        </>
      ) : (
        <Handle
          type="target"
          position={
            left ? Position.Right : Position.Left
          }
        />
      )}

      {data.kind === "root" && (
        <span className="aura-map-node-label">
          CENTRAL TOPIC
        </span>
      )}

      <strong>{data.label}</strong>

      {data.kind === "branch" && (
        <>
          <span
            className="aura-map-expand"
            style={{ color: data.color }}
          >
            {data.collapsed ? "+" : "−"}
          </span>

          <Handle
            type="source"
            position={
              left ? Position.Left : Position.Right
            }
          />
        </>
      )}
    </div>
  );
}

const nodeTypes: NodeTypes = {
  mindNode: MindMapNode,
};

function createGraph(map: MindMapContent) {
  const nodes: MindNode[] = [];
  const edges: Edge[] = [];

  nodes.push({
    id: "root",
    type: "mindNode",
    position: { x: 0, y: 0 },
    data: {
      label: map.title,
      kind: "root",
      color: "#94a3b8",
      direction: "right",
      branchId: "",
    },
  });

  map.branches.forEach((branch, index) => {
    const branchId = `branch-${index}`;

    const left = index % 2 === 0;

    const direction = left ? "left" : "right";

    const color =
      branchColors[index % branchColors.length];

    const row = Math.floor(index / 2);

    const rows = Math.ceil(map.branches.length / 2);

    const y = (row - (rows - 1) / 2) * 330;

    const branchX = left ? -320 : 390;

    nodes.push({
      id: branchId,
      type: "mindNode",
      position: {
        x: branchX,
        y,
      },
      data: {
        label: branch.title,
        kind: "branch",
        color,
        direction,
        branchId,
      },
    });

    edges.push({
      id: `root-${branchId}`,
      source: "root",
      sourceHandle: direction,
      target: branchId,
      type: "smoothstep",
      style: {
        stroke: color,
        strokeWidth: 2.5,
      },
    });

    branch.children.forEach((child, childIndex) => {
      const childId =
        `${branchId}-child-${childIndex}`;

      const childY =
        y +
        (childIndex -
          (branch.children.length - 1) / 2) *
          78;

      nodes.push({
        id: childId,
        type: "mindNode",
        position: {
          x: left ? -610 : 680,
          y: childY,
        },
        data: {
          label: child,
          kind: "child",
          color,
          direction,
          branchId,
        },
      });

      edges.push({
        id: `edge-${childId}`,
        source: branchId,
        target: childId,
        type: "smoothstep",
        style: {
          stroke: color,
          strokeWidth: 1.5,
        },
      });
    });
  });

  return { nodes, edges };
}

function MindMapViewer({
  map,
}: {
  map: MindMapContent;
}) {
  const [graph] = useState(() => createGraph(map));

  const [nodes, setNodes, onNodesChange] =
    useNodesState<MindNode>(graph.nodes);

  const [collapsed, setCollapsed] =
    useState<string[]>([]);

  const [fullscreen, setFullscreen] =
    useState(false);

  function toggleBranch(branchId: string) {
    setCollapsed((previous) =>
      previous.includes(branchId)
        ? previous.filter((id) => id !== branchId)
        : [...previous, branchId]
    );
  }

  function resetMap() {
    setCollapsed([]);
    setNodes(graph.nodes);
  }

  const visibleNodes = nodes.map((node) => ({
    ...node,

    hidden:
      node.data.kind === "child" &&
      collapsed.includes(node.data.branchId),

    data: {
      ...node.data,

      collapsed: collapsed.includes(node.id),
    },
  }));

  const hiddenNodeIds = new Set(
    visibleNodes
      .filter((node) => node.hidden)
      .map((node) => node.id)
  );

  const visibleEdges = graph.edges.map((edge) => ({
    ...edge,

    hidden:
      hiddenNodeIds.has(edge.source) ||
      hiddenNodeIds.has(edge.target),
  }));

  return (
    <div className="aura-mindmap-container">

      <div className="aura-mindmap-header">

        <div className="aura-mindmap-title">
          <Network size={25} />

          <div>
            <h2>Interactive Concept Mind Map</h2>

            <p>
              Explore connections between concepts.
            </p>
          </div>
        </div>

        <button
          className="secondary-button"
          onClick={() =>
            setFullscreen(!fullscreen)
          }
        >
          {fullscreen ? (
            <Minimize2 size={17} />
          ) : (
            <Maximize2 size={17} />
          )}

          {fullscreen ? "Exit" : "Expand"}
        </button>

      </div>

      <div className="aura-mindmap-stats">

        <div>
          <strong>{map.branches.length}</strong>
          <span>Main concepts</span>
        </div>

        <div>
          <strong>
            {map.branches.reduce(
              (total, branch) =>
                total + branch.children.length,
              0
            )}
          </strong>
          <span>Subtopics</span>
        </div>

        <div>
          <strong>{nodes.length}</strong>
          <span>Total nodes</span>
        </div>

      </div>

      <div
        className={`aura-mindmap-canvas ${
          fullscreen ? "expanded" : ""
        }`}
      >
        <ReactFlow
          nodes={visibleNodes}
          edges={visibleEdges}
          nodeTypes={nodeTypes}
          onNodesChange={onNodesChange}
          onNodeClick={(_, node) => {
            if (node.data.kind === "branch") {
              toggleBranch(node.id);
            }
          }}
          fitView
          fitViewOptions={{ padding: 0.2 }}
          minZoom={0.15}
          maxZoom={2}
          nodesDraggable
          nodesConnectable={false}
          elementsSelectable
          panOnDrag
          zoomOnScroll
        >
          <Background gap={25} size={1} />

          <Controls showInteractive={false} />

          <MiniMap
            nodeColor={(node) =>
              (node.data.color as string) ||
              "#94a3b8"
            }
            pannable
            zoomable
          />
        </ReactFlow>

        {fullscreen && (
          <button
            className="aura-map-exit secondary-button"
            onClick={() => setFullscreen(false)}
          >
            <Minimize2 size={18} />
            Exit expanded view
          </button>
        )}
      </div>

      <div className="aura-mindmap-footer">

        <span>
          <MousePointer2 size={16} />

          Drag nodes, scroll to zoom and click
          branches to expand or collapse.
        </span>

        <button
          className="secondary-button"
          onClick={resetMap}
        >
          Reset Map
        </button>

      </div>
    </div>
  );
}

export default function AIMindMap({
  content,
}: {
  content: string;
}) {
  let map: MindMapContent;

  try {
    map = parseMindMap(content);
  } catch (error) {
    return (
      <div className="auth-error" role="alert">
        {error instanceof Error
          ? error.message
          : "Unable to display mind map."}
      </div>
    );
  }

  return (
    <MindMapViewer
      key={content}
      map={map}
    />
  );
}
