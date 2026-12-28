
import {
  useEffect,
  useMemo,
  useState,
} from "react";

import {
  Link,
  useLocation,
} from "react-router-dom";

import {
  ReactFlow,
  ReactFlowProvider,
  Background,
  Controls,
  MiniMap,
  Handle,
  Position,
  MarkerType,
  useReactFlow,
  useNodesInitialized,
} from "@xyflow/react";

import type {
  Node,
  Edge,
  NodeProps,
} from "@xyflow/react";

import {
  ArrowLeft,
  ArrowRight,
  Network,
  BookOpen,
  CheckCircle2,
  Lock,
  Play,
  Trophy,
  LocateFixed,
  Maximize,
  X,
  LoaderCircle,
  RefreshCw,
  Clock,
} from "lucide-react";

import {
  dsaModules,
  getDSAConcepts,
} from "../data/dsaRoadmap";

import {
  getDSAProgress,
  startDSAJourney,
  calculateDSAProgress,
} from "../services/dsaService";

import type {
  DSAProgress,
} from "../types/dsa";

import { auth } from "../services/firebase";

import "@xyflow/react/dist/style.css";
import "../styles/dsa.css";

type NodeStatus =
  | "preview"
  | "completed"
  | "current"
  | "locked";

type DSANodeData = {
  label: string;
  subtitle?: string;
  kind:
    | "root"
    | "module"
    | "topic"
    | "concept"
    | "destination";
  status: NodeStatus;
  color: string;
};

type DSANode = Node<
  DSANodeData,
  "dsaNode"
>;

// CUSTOM MIND MAP NODE

function DSANodeView({
  data,
}: NodeProps<DSANode>) {

  const color =
    data.status === "completed"
      ? "#22c55e"
      : data.status === "current"
        ? "#eab308"
        : data.status === "locked"
          ? "#777777"
          : data.color;

  const Icon =
    data.kind === "root"
      ? Network
      : data.kind === "destination"
        ? Trophy
        : data.status === "completed"
          ? CheckCircle2
          : data.status === "locked"
            ? Lock
            : BookOpen;

  return (
    <div
      className={
        `dsa-map-node ${data.kind} ${data.status}`
      }
      style={{ borderColor: color }}
    >

      {data.kind !== "root" && (
        <Handle
          type="target"
          position={Position.Left}
        />
      )}

      {data.status === "current" &&
        data.kind === "concept" && (

        <div className="dsa-position-marker">
          <span />
          YOU ARE HERE
        </div>
      )}

      <div className="dsa-node-content">

        <div
          className="dsa-node-icon"
          style={{
            color,
            background: `${color}18`,
          }}
        >
          <Icon size={20} />
        </div>

        <div>

          <strong>{data.label}</strong>

          {data.subtitle && (
            <small>{data.subtitle}</small>
          )}

        </div>

      </div>

      {data.kind !== "destination" && (
        <Handle
          type="source"
          position={Position.Right}
        />
      )}

    </div>
  );
}

const nodeTypes = {
  dsaNode: DSANodeView,
};

// ROADMAP WORKSPACE

function RoadmapWorkspace({
  userId,
}: {
  userId: string;
}) {

  const {
    fitView,
    setCenter,
    getNode,
  } = useReactFlow<DSANode>();

  const nodesInitialized =
    useNodesInitialized();

  const location = useLocation();

  const [progress, setProgress] =
    useState<DSAProgress | null>(null);

  const [loading, setLoading] =
    useState(true);

  const [starting, setStarting] =
    useState(false);

  const [error, setError] =
    useState("");

  const [reloadKey, setReloadKey] =
    useState(0);

  const [fullscreen, setFullscreen] =
    useState(false);

  const [selectedConceptId, setSelectedConceptId] =
    useState<string | null>(null);

  const [levelFilter, setLevelFilter] =
    useState("all");

  const [focusRequested, setFocusRequested] =
    useState(false);

  const concepts = useMemo(
    () => getDSAConcepts(),
    []
  );

  const completed = useMemo(
    () =>
      new Set(
        progress?.completedConceptIds ?? []
      ),
    [progress]
  );

  const percentage = progress
    ? calculateDSAProgress(progress)
    : 0;

  // LOAD FIREBASE PROGRESS

  useEffect(() => {

    let cancelled = false;

    async function loadProgress() {

      setLoading(true);
      setError("");

      try {

        if (
          !userId ||
          auth.currentUser?.uid !== userId
        ) {
          throw new Error(
            "Please sign in first."
          );
        }

        const result =
          await getDSAProgress();

        if (
          cancelled ||
          auth.currentUser?.uid !== userId
        ) return;

        setProgress(result);

        if (result.started) {
          setSelectedConceptId(
            result.currentConceptId
          );
        }

        if (location.state?.focusJourney) {
          setFocusRequested(true);
        }

      } catch (err) {

        if (!cancelled) {
          setError(
            err instanceof Error
              ? err.message
              : "Unable to load DSA progress."
          );
        }

      } finally {

        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    void loadProgress();

    return () => {
      cancelled = true;
    };

  }, [userId, reloadKey, location.key]);

  // GENERATE THE COMPLETE MIND MAP

  const { nodes, edges } = useMemo(() => {

    const nodes: DSANode[] = [];
    const edges: Edge[] = [];

    const visibleModules =
      levelFilter === "all"
        ? dsaModules
        : dsaModules.filter(
            (module) =>
              module.id === levelFilter
          );

    function getStatus(
      ids: string[]
    ): NodeStatus {

      if (!progress?.started) {
        return "preview";
      }

      if (
        ids.length > 0 &&
        ids.every((id) => completed.has(id))
      ) {
        return "completed";
      }

      if (
        progress.currentConceptId &&
        ids.includes(
          progress.currentConceptId
        )
      ) {
        return "current";
      }

      return "locked";
    }

    function addEdge(
      source: string,
      target: string,
      color: string,
      animated = false
    ) {

      edges.push({
        id: `${source}-${target}`,
        source,
        target,
        type: "smoothstep",
        animated,

        style: {
          stroke: color,
          strokeWidth: 2,
        },

        markerEnd: {
          type: MarkerType.ArrowClosed,
          color,
        },
      });
    }

    // ROOT NODE

    nodes.push({
      id: "dsa-root",
      type: "dsaNode",
      position: { x: 0, y: 0 },
      draggable: false,

      data: {
        label: "DSA Learning Journey",
        subtitle:
          `${concepts.length} concepts`,
        kind: "root",
        status: "preview",
        color: "#888888",
      },
    });

    let moduleY = 0;

    // MODULES, TOPICS AND CONCEPTS

    visibleModules.forEach((module) => {

      const moduleConcepts =
        module.topics.flatMap(
          (topic) => topic.concepts
        );

      const moduleId = `module-${module.id}`;

      const moduleHeight =
        module.topics.reduce(
          (total, topic) =>
            total +
            Math.ceil(topic.concepts.length / 2)
              * 120 + 100,
          0
        );

      const moduleStatus = getStatus(
        moduleConcepts.map(
          (concept) => concept.id
        )
      );

      nodes.push({
        id: moduleId,
        type: "dsaNode",

        position: {
          x: 400,
          y: moduleY + moduleHeight / 2 - 50,
        },

        draggable: false,

        data: {
          label: module.title,
          subtitle:
            `${module.topics.length} topics`,
          kind: "module",
          status: moduleStatus,
          color: module.color,
        },
      });

      addEdge(
        "dsa-root",
        moduleId,
        module.color
      );

      let topicY = moduleY;

      module.topics.forEach((topic) => {

        const topicNodeId =
          `topic-${topic.id}`;

        const topicHeight =
          Math.ceil(
            topic.concepts.length / 2
          ) * 120 + 100;

        const topicStatus = getStatus(
          topic.concepts.map(
            (concept) => concept.id
          )
        );

        nodes.push({
          id: topicNodeId,
          type: "dsaNode",

          position: {
            x: 800,
            y: topicY + topicHeight / 2 - 50,
          },

          draggable: false,

          data: {
            label: topic.title,
            subtitle:
              `${topic.concepts.length} concepts`,
            kind: "topic",
            status: topicStatus,
            color: module.color,
          },
        });

        addEdge(
          moduleId,
          topicNodeId,
          module.color
        );

        // TWO-COLUMN CONCEPT LAYOUT

        topic.concepts.forEach(
          (concept, index) => {

            const status = getStatus([
              concept.id,
            ]);

            const column = index % 2;
            const row = Math.floor(index / 2);

            nodes.push({
              id: concept.id,
              type: "dsaNode",

              position: {
                x: 1200 + column * 340,
                y: topicY + row * 120,
              },

              draggable: false,

              data: {
                label: concept.title,

                subtitle:
                  `${concept.estimatedMinutes} min`,

                kind: "concept",
                status,
                color: module.color,
              },
            });

            const edgeColor =
              status === "completed"
                ? "#22c55e"
                : status === "current"
                  ? "#eab308"
                  : status === "locked"
                    ? "#777777"
                    : module.color;

            addEdge(
              topicNodeId,
              concept.id,
              edgeColor,
              status === "current"
            );
          }
        );

        topicY += topicHeight;
      });

      moduleY += moduleHeight + 180;
    });

    // CENTER ROOT VERTICALLY

    nodes[0].position.y =
      Math.max(0, moduleY / 2 - 100);

    // FINAL DESTINATION

    if (levelFilter === "all") {

      const finished =
        progress?.started &&
        progress.currentConceptId === null;

      nodes.push({
        id: "dsa-destination",
        type: "dsaNode",

        position: {
          x: 1950,
          y: Math.max(0, moduleY - 300),
        },

        draggable: false,

        data: {
          label: "DSA Journey Completed",
          subtitle: "Roadmap destination",
          kind: "destination",

          status:
            finished
              ? "completed"
              : progress?.started
                ? "locked"
                : "preview",

          color: "#eab308",
        },
      });

      const lastConcept =
        concepts[concepts.length - 1];

      if (lastConcept) {
        addEdge(
          lastConcept.id,
          "dsa-destination",
          finished
            ? "#22c55e"
            : "#888888"
        );
      }
    }

    return { nodes, edges };

  }, [
    progress,
    completed,
    concepts,
    levelFilter,
  ]);

  // AUTOMATIC CAMERA MOVEMENT

  useEffect(() => {

    if (
      !focusRequested ||
      !nodesInitialized ||
      !progress?.started
    ) return;

    const nextId =
      progress.currentConceptId ??
      "dsa-destination";

    const node = getNode(nextId);

    if (!node) return;

    const reducedMotion =
      window.matchMedia(
        "(prefers-reduced-motion: reduce)"
      ).matches;

    void setCenter(
      node.position.x +
        (node.measured?.width ?? 280) / 2,

      node.position.y +
        (node.measured?.height ?? 75) / 2,

      {
        zoom: 1.05,
        duration: reducedMotion ? 0 : 1200,
      }
    );

    setFocusRequested(false);

  }, [
    focusRequested,
    nodesInitialized,
    progress,
    getNode,
    setCenter,
    nodes,
  ]);

  // ESCAPE FULLSCREEN

  useEffect(() => {

    if (!fullscreen) return;

    function handleKey(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setFullscreen(false);
      }
    }

    window.addEventListener(
      "keydown",
      handleKey
    );

    return () => {
      window.removeEventListener(
        "keydown",
        handleKey
      );
    };

  }, [fullscreen]);

  // START LEARNING JOURNEY

  async function startJourney() {

    if (starting) return;

    setStarting(true);
    setError("");

    try {

      const result =
        await startDSAJourney();

      if (
        auth.currentUser?.uid !== userId
      ) return;

      setProgress(result);

      setSelectedConceptId(
        result.currentConceptId
      );

      setLevelFilter("all");

      setFocusRequested(true);

    } catch (err) {

      setError(
        err instanceof Error
          ? err.message
          : "Unable to start DSA journey."
      );

    } finally {
      setStarting(false);
    }
  }

  // FOCUS ON CURRENT CONCEPT

  function focusCurrentConcept() {

    if (!progress?.started) return;

    setLevelFilter("all");

    setSelectedConceptId(
      progress.currentConceptId
    );

    setFocusRequested(true);
  }

  // SELECTED CONCEPT DETAILS

  const selectedConcept = concepts.find(
    (concept) =>
      concept.id === selectedConceptId
  );

  const selectedStatus =
    selectedConcept &&
    completed.has(selectedConcept.id)
      ? "Completed"
      : progress?.started &&
        selectedConcept?.id ===
          progress.currentConceptId
        ? "Current Concept"
        : progress?.started
          ? "Locked"
          : "Preview";

  if (loading) {
    return (
      <div className="dsa-map-loading">

        <LoaderCircle
          size={40}
          className="loading-spinner"
        />

        <h2>Preparing your DSA roadmap...</h2>

      </div>
    );
  }

  if (!progress) {
    return (
      <section className="dashboard-panel dsa-map-loading">

        <h2>Unable to load roadmap</h2>

        <p>{error}</p>

        <button
          className="primary-button"
          onClick={() =>
            setReloadKey((value) => value + 1)
          }
        >
          <RefreshCw size={17} />
          Try Again
        </button>

        <Link to="/dsa">
          Back to DSA Hub
        </Link>

      </section>
    );
  }

  return (
    <div className="dsa-page">

      {/* BACK NAVIGATION */}

      <Link
        to="/dsa"
        className="subject-back"
      >
        <ArrowLeft size={18} />
        DSA Learning Hub
      </Link>

      {/* ROADMAP HEADER */}

      <header className="dsa-header">

        <div className="dsa-eyebrow">
          <Network size={17} />
          YOUR ALGORITHMIC JOURNEY
        </div>

        <h1>DSA Mastery Roadmap</h1>

        <p>
          Explore every data structure and algorithm
          from fundamentals to advanced concepts.
        </p>

      </header>

      {/* LEARNING PROGRESS */}

      <section className="dsa-journey-header">

        <div>

          <h2>Your Learning Progress</h2>

          <p>
            {completed.size} of{" "}
            {concepts.length} concepts completed
          </p>

        </div>

        <div className="dsa-journey-progress">

          <strong>{percentage}%</strong>

          <div className="dsa-progress-track">

            <div
              style={{
                width: `${percentage}%`,
              }}
            />

          </div>

        </div>

        {!progress.started ? (

          <button
            className="primary-button"
            disabled={starting}
            onClick={() => void startJourney()}
          >

            {starting ? (
              <LoaderCircle
                size={19}
                className="loading-spinner"
              />
            ) : (
              <Play size={19} />
            )}

            Start Learning Journey

          </button>

        ) : (

          <button
            className="primary-button"
            onClick={focusCurrentConcept}
          >
            <LocateFixed size={19} />
            {progress.currentConceptId
              ? "Continue Learning"
              : "View Completion"}
          </button>

        )}

      </section>

      {error && (
        <div className="auth-error" role="alert">
          {error}
        </div>
      )}

      {/* MIND MAP */}

      <section
        className={
          `dsa-map-shell ` +
          `${fullscreen ? "fullscreen" : ""}`
        }
      >

        <div className="dsa-map-toolbar">

          <div className="dsa-map-toolbar-title">

            <Network size={19} />

            <strong>
              Interactive DSA Mind Map
            </strong>

          </div>

          <div className="dsa-map-actions">

            <select
              value={levelFilter}
              aria-label="Select roadmap level"
              onChange={(event) => {

                setFocusRequested(false);

                setLevelFilter(
                  event.target.value
                );
              }}
            >
              <option value="all">
                All Levels
              </option>

              {dsaModules.map((module) => (
                <option
                  key={module.id}
                  value={module.id}
                >
                  {module.title}
                </option>
              ))}

            </select>

            <button
              className="secondary-button"
              onClick={() =>
                void fitView({
                  padding: 0.15,
                  duration: 800,
                })
              }
            >
              <Network size={16} />
              Entire Map
            </button>

            <button
              className="secondary-button"
              disabled={!progress.started}
              onClick={focusCurrentConcept}
            >
              <LocateFixed size={16} />
              My Position
            </button>

            <button
              className="secondary-button"
              onClick={() =>
                setFullscreen((value) => !value)
              }
            >

              {fullscreen ? (
                <X size={17} />
              ) : (
                <Maximize size={17} />
              )}

              {fullscreen
                ? "Exit Full Screen"
                : "Full Screen"}

            </button>

          </div>

        </div>

        <div className="dsa-map-canvas">

          <ReactFlow<DSANode, Edge>
            nodes={nodes}
            edges={edges}
            nodeTypes={nodeTypes}

            fitView

            fitViewOptions={{
              padding: 0.15,
            }}

            minZoom={0.03}
            maxZoom={2.5}

            nodesDraggable={false}
            nodesConnectable={false}
            elementsSelectable={true}

            panOnDrag={true}
            zoomOnScroll={true}

            onNodeClick={(_, node) => {

              if (
                node.data.kind === "concept"
              ) {
                setSelectedConceptId(
                  node.id
                );
              }
            }}
          >

            <Background
              gap={24}
              size={1}
              color="#88888845"
            />

            <Controls
              showInteractive={false}
            />

            <MiniMap<DSANode>
              pannable
              zoomable

              nodeColor={(node) => {

                if (
                  node.data.status === "completed"
                ) {
                  return "#22c55e";
                }

                if (
                  node.data.status === "current"
                ) {
                  return "#eab308";
                }

                if (
                  node.data.status === "locked"
                ) {
                  return "#777777";
                }

                return node.data.color;
              }}
            />

          </ReactFlow>

        </div>

        {/* MAP LEGEND */}

        <div className="dsa-map-legend">

          <span>
            <i style={{
              background: "#22c55e"
            }} />
            Completed
          </span>

          <span>
            <i style={{
              background: "#eab308"
            }} />
            Current Position
          </span>

          <span>
            <i style={{
              background: "#777777"
            }} />
            Locked
          </span>

          <span>
            <i style={{
              background: "#3b82f6"
            }} />
            Curriculum Preview
          </span>

        </div>

      </section>

      {/* SELECTED CONCEPT PREVIEW */}

      {selectedConcept && (

        <section className="dsa-selected-concept">

          <div>

            <span className="dsa-eyebrow">
              {selectedStatus}
            </span>

            <h2>{selectedConcept.title}</h2>

            <p>{selectedConcept.description}</p>

            <div className="dsa-concept-meta">

              <span>
                <Clock size={16} />

                {selectedConcept.estimatedMinutes}
                {" "}minutes
              </span>

              <span>
                {selectedConcept.difficulty.toUpperCase()}
              </span>

            </div>

          </div>

          {selectedStatus === "Locked" ? (

            <span className="dsa-locked-label">
              <Lock size={18} />
              Complete previous concepts
            </span>

          ) : !progress.started ? (

            <button
              className="primary-button"
              disabled={starting}
              onClick={() => void startJourney()}
            >
              <Play size={18} />
              Start Learning Journey
            </button>

          ) : (

           <Link
  to={`/dsa/topics/${selectedConcept.id}`}
  className="primary-button"
>
  <BookOpen size={19} />

  {selectedStatus === "Completed"
    ? "Revise Concept"
    : "Start Learning"}

  <ArrowRight size={18} />
</Link>

          )}

        </section>
      )}

    </div>
  );
}

// MAIN ROADMAP PAGE

export default function DSARoadmap() {

  const userId =
    auth.currentUser?.uid ?? "";

  return (
    <ReactFlowProvider key={userId}>

      <RoadmapWorkspace userId={userId} />

    </ReactFlowProvider>
  );
}
