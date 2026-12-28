
import { useEffect, useState } from "react";
import { AlertCircle, LoaderCircle } from "lucide-react";

interface MermaidDiagramProps {
  source: string;
}

let diagramCounter = 0;

const MAX_DIAGRAM_LENGTH = 10000;

function validateDiagram(source: string): void {
  if (!source.trim()) {
    throw new Error("Diagram source is empty.");
  }

  if (source.length > MAX_DIAGRAM_LENGTH) {
    throw new Error("Diagram is too large to render.");
  }

  const allowedDiagramType =
    /^(flowchart|graph|sequenceDiagram|stateDiagram-v2|erDiagram)(?:\s|$)/;

  if (!allowedDiagramType.test(source.trim())) {
    throw new Error("Unsupported diagram type.");
  }

  const restrictedPatterns = [
    /%%/,
    /\bclick\b/i,
    /\bhref\b/i,
    /\bcallback\b/i,
    /\bclassDef\b/i,
    /\bstyle\b/i,
    /\blinkStyle\b/i,
    /<\/?[a-z][^>]*>/i,
    /(?:javascript|data|https?|file):/i,
  ];

  if (
    restrictedPatterns.some((pattern) =>
      pattern.test(source)
    )
  ) {
    throw new Error(
      "Diagram contains unsupported or restricted instructions."
    );
  }
}

export default function MermaidDiagram({
  source,
}: MermaidDiagramProps) {
  const [imageUrl, setImageUrl] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    let objectUrl = "";

    setLoading(true);
    setError("");
    setImageUrl("");

    async function renderDiagram() {
      try {
        const diagramSource = source.trim();

        validateDiagram(diagramSource);

        const { default: mermaid } =
          await import("mermaid");

        if (cancelled) return;

        mermaid.initialize({
  startOnLoad: false,
  securityLevel: "strict",
  theme: "neutral",
  maxTextSize: MAX_DIAGRAM_LENGTH,
  maxEdges: 100,
});

        await mermaid.parse(diagramSource);

        if (cancelled) return;

        const diagramId =
          `aura-mermaid-${++diagramCounter}`;

        const result = await mermaid.render(
          diagramId,
          diagramSource
        );

        if (cancelled) return;

        const svgBlob = new Blob(
          [result.svg],
          {
            type: "image/svg+xml;charset=utf-8",
          }
        );

        objectUrl = URL.createObjectURL(svgBlob);

        setImageUrl(objectUrl);
      } catch (caughtError) {
        if (cancelled) return;

        setError(
          caughtError instanceof Error
            ? caughtError.message
            : "Unable to render this diagram."
        );
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    void renderDiagram();

    return () => {
      cancelled = true;

      if (objectUrl) {
        URL.revokeObjectURL(objectUrl);
      }
    };
  }, [source]);

  return (
    <div className="iq-mermaid-diagram">
      {loading && (
        <div
          className="iq-mermaid-loading"
          role="status"
        >
          <LoaderCircle size={20} />
          <span>Preparing diagram...</span>
        </div>
      )}

      {!loading && error && (
        <div className="iq-mermaid-error">
          <AlertCircle size={18} />

          <div>
            <strong>
              Diagram could not be displayed
            </strong>

            <p>
              The written exam answer remains
              available.
            </p>

            <details>
              <summary>View diagram source</summary>
              <pre>{source}</pre>
            </details>
          </div>
        </div>
      )}

      {!loading && !error && imageUrl && (
        <div className="iq-mermaid-image-container">
          <img
            src={imageUrl}
            alt="AI-generated academic diagram"
            className="iq-mermaid-image"
            onError={() => {
              setError(
                "The diagram image could not be loaded."
              );
            }}
          />
        </div>
      )}
    </div>
  );
}
