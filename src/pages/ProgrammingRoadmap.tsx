
import {
  useEffect,
  useMemo,
  useState,
} from "react";

import {
  Link,
  useParams,
  useLocation,
} from "react-router-dom";

import {
  ReactFlow,
  Background,
  Controls,
  MiniMap,
  Handle,
  Position,
  MarkerType,
  ReactFlowProvider,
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
  Play,
  CheckCircle2,
  Lock,
  BookOpen,
  Trophy,
  LoaderCircle,
  LocateFixed,
  Network,
  Maximize,
  X,
} from "lucide-react";

import {
  getProgrammingLanguage,
} from "../data/programmingRoadmaps";

import {
  getProgrammingProgress,
  startProgrammingJourney,
  calculateProgrammingProgress,
} from "../services/programmingService";

import type {
  ProgrammingLanguage,
  ProgrammingProgress,
} from "../types/programming";

import "@xyflow/react/dist/style.css";
import "../styles/programming.css";

// NODE TYPES

type RoadmapNodeData = {
  label: string;
  subtitle?: string;

  kind:
    | "root"
    | "module"
    | "topic"
    | "destination";

  status:
    | "preview"
    | "completed"
    | "current"
    | "locked";

  color: string;
};

type RoadmapNode = Node<
  RoadmapNodeData,
  "roadmap"
>;

const levelColors = [
  "#60a5fa",
  "#34d399",
  "#a78bfa",
  "#fbbf24",
  "#f472b6",
  "#fb923c",
  "#2dd4bf",
  "#818cf8",
];

// CUSTOM ROADMAP NODE

function RoadmapNodeView({
  data,
}: NodeProps<RoadmapNode>) {
  return (
    <div
      className={
        `programming-map-node ` +
        `${data.kind} ${data.status}`
      }
      style={{
        borderColor:
          data.status === "completed"
            ? "#22c55e"
            : data.status === "current"
            ? "#eab308"
            : data.status === "locked"
            ? "#777777"
            : data.color,
      }}
    >

      <Handle
        type="target"
        position={Position.Left}
      />

      {data.status === "current" && (
        <div className="programming-current-marker">
          <LocateFixed size={17} />
          YOU ARE HERE
        </div>
      )}

      <div className="programming-node-icon">

        {data.kind === "destination" ? (
          <Trophy size={23} />

        ) : data.status === "completed" ? (
          <CheckCircle2 size={21} />

        ) : data.status === "locked" ? (
          <Lock size={17} />

        ) : data.kind === "module" ? (
          <Network size={21} />

        ) : (
          <BookOpen size={19} />
        )}

      </div>

      <div className="programming-node-label">

        <strong>{data.label}</strong>

        {data.subtitle && (
          <small>{data.subtitle}</small>
        )}

      </div>

      <Handle
        type="source"
        position={Position.Right}
      />

    </div>
  );
}

const nodeTypes = {
  roadmap: RoadmapNodeView,
};

// MAIN ROADMAP WORKSPACE

function RoadmapWorkspace({
  language,
}: {
  language: ProgrammingLanguage;
}) {

  const {
    fitView,
    setCenter,
    getNode,
  } = useReactFlow();
  const location = useLocation();

const nodesInitialized = useNodesInitialized();

  const [progress, setProgress] =
    useState<ProgrammingProgress | null>(null);

  const [loading, setLoading] = useState(true);
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState("");

  const [selectedTopicId, setSelectedTopicId] =
    useState<string | null>(null);

  const [fullscreen, setFullscreen] =
    useState(false);

  const [reloadKey, setReloadKey] = useState(0);

  const allTopics = useMemo(
    () =>
      language.modules.flatMap(
        (module) => module.topics
      ),
    [language]
  );

  const selectedTopic = allTopics.find(
    (topic) => topic.id === selectedTopicId
  );

  const completed = useMemo(
    () =>
      new Set(progress?.completedTopicIds ?? []),
    [progress]
  );

  const percentage = progress
    ? calculateProgrammingProgress(progress)
    : 0;

  // LOAD SAVED PROGRESS

  useEffect(() => {
    let cancelled = false;

    async function loadProgress() {
      setLoading(true);
      setError("");

      try {
        const result =
          await getProgrammingProgress(language.id);

        if (!cancelled) {
          setProgress(result);

          if (result.started) {
            setSelectedTopicId(
              result.currentTopicId
            );
          }
        }

      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error
              ? err.message
              : "Unable to load progress."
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

  }, [language.id, reloadKey]);

  // BUILD COMPLETE MIND MAP

  const { nodes, edges } = useMemo(() => {
    const nodes: RoadmapNode[] = [];
    const edges: Edge[] = [];

    const started = progress?.started ?? false;

    nodes.push({
      id: "root",
      type: "roadmap",
      position: { x: 0, y: 0 },
      data: {
        label: language.name,
        subtitle: "STARTING POINT",
        kind: "root",
        status: started
          ? "completed"
          : "preview",
        color: language.color,
      },
    });

    let moduleY = 0;
    let previousTopicId: string | null = null;

    language.modules.forEach(
      (module, moduleIndex) => {

        const color =
          levelColors[
            moduleIndex % levelColors.length
          ];

        const moduleNodeId =
          `module-${module.id}`;

        const moduleCompleted = module.topics.every(
          (topic) => completed.has(topic.id)
        );

        const currentModule = module.topics.some(
          (topic) =>
            topic.id === progress?.currentTopicId
        );

        const moduleHeight =
          module.topics.length * 105;

        nodes.push({
          id: moduleNodeId,
          type: "roadmap",
          position: {
            x: 360,
            y: moduleY + moduleHeight / 2 - 55,
          },
          data: {
            label: module.title,
            subtitle:
              `LEVEL ${moduleIndex + 1} · ` +
              `${module.topics.length} concepts`,

            kind: "module",

            status: !started
              ? "preview"
              : moduleCompleted
              ? "completed"
              : currentModule
              ? "current"
              : "locked",

            color,
          },
        });

        edges.push({
          id: `root-${moduleNodeId}`,
          source: "root",
          target: moduleNodeId,
          type: "smoothstep",
          style: {
            stroke: moduleCompleted
              ? "#22c55e"
              : color,
            strokeWidth: 2,
            opacity: 0.65,
          },
        });

        module.topics.forEach(
          (topic, topicIndex) => {

            const isCompleted =
              completed.has(topic.id);

            const isCurrent =
              started &&
              topic.id === progress?.currentTopicId;

            nodes.push({
              id: topic.id,
              type: "roadmap",
              position: {
                x: 800,
                y: moduleY + topicIndex * 105,
              },
              data: {
                label: topic.title,
                subtitle:
                  `${topic.difficulty} · ` +
                  `${topic.estimatedMinutes} min`,

                kind: "topic",

                status: !started
                  ? "preview"
                  : isCompleted
                  ? "completed"
                  : isCurrent
                  ? "current"
                  : "locked",

                color,
              },
            });

            edges.push({
              id: `${moduleNodeId}-${topic.id}`,
              source: moduleNodeId,
              target: topic.id,
              type: "smoothstep",
              animated: isCurrent,

              style: {
                stroke: isCompleted
                  ? "#22c55e"
                  : isCurrent
                  ? "#eab308"
                  : color,

                strokeWidth:
                  isCurrent || isCompleted
                    ? 3
                    : 1.5,

                opacity:
                  started &&
                  !isCompleted &&
                  !isCurrent
                    ? 0.3
                    : 0.85,
              },
            });

            // CONNECT LEARNING SEQUENCE

            if (previousTopicId) {
              edges.push({
                id:
                  `journey-${previousTopicId}` +
                  `-${topic.id}`,

                source: previousTopicId,
                target: topic.id,

                type: "smoothstep",

                animated: isCurrent,

                hidden: !started,

                markerEnd: {
                  type: MarkerType.ArrowClosed,
                  color:
                    isCompleted || isCurrent
                      ? "#22c55e"
                      : "#777777",
                },

                style: {
                  stroke:
                    isCompleted || isCurrent
                      ? "#22c55e"
                      : "#777777",

                  strokeWidth: 2,

                  strokeDasharray:
                    isCompleted || isCurrent
                      ? undefined
                      : "6 6",

                  opacity:
                    isCompleted || isCurrent
                      ? 1
                      : 0.25,
                },
              });
            }

            previousTopicId = topic.id;
          }
        );

        moduleY += moduleHeight + 100;
      }
    );

    // FINAL DESTINATION

    const finished =
      started &&
      allTopics.length > 0 &&
      completed.size === allTopics.length;

    nodes.push({
      id: "destination",
      type: "roadmap",
      position: {
        x: 1250,
        y: moduleY - 250,
      },
      data: {
        label: `${language.name} Mastery`,
        subtitle: "FINAL DESTINATION",
        kind: "destination",
        status: finished
          ? "completed"
          : started
          ? "locked"
          : "preview",
        color: "#eab308",
      },
    });

    if (previousTopicId) {
      edges.push({
        id: "final-destination",
        source: previousTopicId,
        target: "destination",
        type: "smoothstep",
        style: {
          stroke: finished
            ? "#22c55e"
            : "#eab308",
          strokeWidth: 2,
        },
      });
    }

    return { nodes, edges };

  }, [
    language,
    progress,
    completed,
    allTopics.length,
  ]);

// AUTOMATICALLY MOVE TO THE NEXT CONCEPT

useEffect(() => {
  if (
    !nodesInitialized ||
    !progress?.started ||
    !location.state?.focusJourney
  ) {
    return;
  }

  let cancelled = false;

  async function moveToNextConcept() {
    const previousId =
      location.state?.completedTopicId;

    const nextId =
      progress?.currentTopicId ?? "destination";

    const previousNode = previousId
      ? getNode(previousId)
      : undefined;

    const nextNode = getNode(nextId);

    if (!nextNode) return;

    const reducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;

    if (previousNode && !reducedMotion) {
      await setCenter(
        previousNode.position.x +
          (previousNode.measured?.width ?? 260) / 2,

        previousNode.position.y +
          (previousNode.measured?.height ?? 70) / 2,

        {
          zoom: 1.05,
          duration: 0,
        }
      );
    }

    if (cancelled) return;

    await setCenter(
      nextNode.position.x +
        (nextNode.measured?.width ?? 260) / 2,

      nextNode.position.y +
        (nextNode.measured?.height ?? 70) / 2,

      {
        zoom: 1.15,
        duration: reducedMotion ? 0 : 1400,
      }
    );
  }

  void moveToNextConcept();

  return () => {
    cancelled = true;
  };
}, [
  nodesInitialized,
  progress?.started,
  progress?.currentTopicId,
  location.state,
  getNode,
  setCenter,
]);

  // FOCUS CURRENT LEARNING POSITION


  function focusCurrentTopic() {
    const topicId = progress?.currentTopicId;

    if (!topicId) return;

    const node = getNode(topicId);

    if (!node) return;

    void setCenter(
      node.position.x + 130,
      node.position.y + 35,
      {
        zoom: 1.15,
        duration: 1100,
      }
    );
  }

  // START LEARNING

  async function startJourney() {
    if (starting) return;

    setStarting(true);
    setError("");

    try {
      const result =
        await startProgrammingJourney(language.id);

      setProgress(result);
      setSelectedTopicId(result.currentTopicId);

      const currentNode = result.currentTopicId
        ? getNode(result.currentTopicId)
        : undefined;

      if (currentNode) {
        void setCenter(
          currentNode.position.x + 130,
          currentNode.position.y + 35,
          {
            zoom: 1.15,
            duration: 1200,
          }
        );
      }

    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to start journey."
      );

    } finally {
      setStarting(false);
    }
  }

  if (loading) {
    return (
      <div className="analytics-loading">

        <LoaderCircle
          size={40}
          className="loading-spinner"
        />

        <h2>Loading your learning roadmap</h2>

      </div>
    );
  }

  if (!progress) {
    return (
      <div className="programming-page">

        <p className="auth-error">
          {error || "Unable to load roadmap."}
        </p>

        <button
          className="primary-button"
          onClick={() =>
            setReloadKey((value) => value + 1)
          }
        >
          Try Again
        </button>

        <Link to="/programming">
          Back to Programming
        </Link>

      </div>
    );
  }

  const topicUnlocked =
    selectedTopic &&
    (
      completed.has(selectedTopic.id) ||
      progress.currentTopicId === selectedTopic.id
    );

  return (
    <div
      className={
        `programming-page ` +
        `${fullscreen ? "programming-fullscreen" : ""}`
      }
    >

      <Link
        to="/programming"
        className="secondary-button"
      >
        <ArrowLeft size={18} />
        All Languages
      </Link>

      <header className="programming-header">

        <div className="programming-eyebrow">
          <Network size={18} />
          INTERACTIVE LEARNING ROADMAP
        </div>

        <h1>{language.name} Mastery Roadmap</h1>

        <p>{language.description}</p>

      </header>

      {/* PROGRESS HEADER */}

      <section className="programming-journey-header">

        <div>

          <strong>
            {progress.started
              ? "Your Learning Journey"
              : "Complete Curriculum Preview"}
          </strong>

          <p>
            {completed.size} / {allTopics.length}
            {" "}concepts completed
          </p>

        </div>

        <div className="programming-journey-progress">

          <strong>{percentage}%</strong>

          <div className="programming-progress-track">

            <div
              style={{ width: `${percentage}%` }}
            />

          </div>

        </div>

        {!progress.started ? (
          <button
            className="primary-button"
            onClick={() => void startJourney()}
            disabled={starting}
          >
            {starting ? (
              <LoaderCircle
                size={18}
                className="loading-spinner"
              />
            ) : (
              <Play size={18} />
            )}

            Start Learning Journey
          </button>

        ) : progress.currentTopicId ? (
          <button
            className="primary-button"
            onClick={focusCurrentTopic}
          >
            <LocateFixed size={18} />
            Continue Journey
          </button>

        ) : (
          <strong>Journey Completed!</strong>
        )}

      </section>

      {error && (
        <div className="auth-error">
          {error}
        </div>
      )}

      {/* MAP TOOLBAR */}

      <div className="programming-map-toolbar">

        <button
          className="secondary-button"
          onClick={() =>
            void fitView({
              padding: 0.15,
              duration: 800,
            })
          }
        >
          <Network size={17} />
          Entire Roadmap
        </button>

        {progress.started && (
          <button
            className="secondary-button"
            onClick={focusCurrentTopic}
          >
            <LocateFixed size={17} />
            My Position
          </button>
        )}

        <button
          className="secondary-button"
          onClick={() =>
            setFullscreen(!fullscreen)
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

      {/* COMPLETE MIND MAP */}

      <div className="programming-map-canvas">

        <ReactFlow<RoadmapNode>
          nodes={nodes}
          edges={edges}
          nodeTypes={nodeTypes}
          fitView={!location.state?.focusJourney}
          minZoom={0.05}
          maxZoom={2.5}
          nodesDraggable={false}
          nodesConnectable={false}
          elementsSelectable
          panOnDrag
          onNodeClick={(_, node) => {
            if (node.data.kind === "topic") {
              setSelectedTopicId(node.id);
            }
          }}
          proOptions={{
            hideAttribution: false,
          }}
        >

          <Background gap={22} size={1} />

          <Controls />

          <MiniMap<RoadmapNode>
  pannable
  zoomable
  nodeColor={(node) => {
    if (node.data.status === "completed") {
      return "#22c55e";
    }

    if (node.data.status === "current") {
      return "#eab308";
    }

    return node.data.color;
  }}
/>

        </ReactFlow>

      </div>

      {/* LEGEND */}

      <div className="programming-map-legend">

        <span>
          <i style={{ background: "#22c55e" }} />
          Completed
        </span>

        <span>
          <i style={{ background: "#eab308" }} />
          Current Position
        </span>

        <span>
          <i style={{ background: "#777777" }} />
          Upcoming
        </span>

      </div>

      {/* SELECTED CONCEPT */}

      {selectedTopic && (
        <section className="programming-topic-preview">

          <div>

            <span>
              {selectedTopic.difficulty.toUpperCase()}
            </span>

            <h2>{selectedTopic.title}</h2>

            <p>{selectedTopic.description}</p>

            <small>
              Estimated study time:{" "}
              {selectedTopic.estimatedMinutes} minutes
            </small>

          </div>

          {!progress.started ? (
            <button
              className="primary-button"
              onClick={() => void startJourney()}
              disabled={starting}
            >
              <Play size={18} />
              Start Learning
            </button>

          ) : topicUnlocked ? (
            <Link
              className="primary-button"
              to={
                `/programming/${language.id}` +
                `/topics/${selectedTopic.id}`
              }
            >
              Open Learning Workspace
              <ArrowRight size={18} />
            </Link>

          ) : (
            <div className="programming-locked-message">
              <Lock size={18} />
              Complete previous concepts to unlock
            </div>
          )}

        </section>
      )}

    </div>
  );
}

export default function ProgrammingRoadmap() {
  const { languageId } = useParams();

  const language = getProgrammingLanguage(
    languageId ?? ""
  );

  if (!language) {
    return (
      <div className="programming-page">

        <h2>Programming language not found</h2>

        <Link to="/programming">
          Back to Programming
        </Link>

      </div>
    );
  }

  return (
    <ReactFlowProvider key={language.id}>

      <RoadmapWorkspace language={language} />

    </ReactFlowProvider>
  );
}
