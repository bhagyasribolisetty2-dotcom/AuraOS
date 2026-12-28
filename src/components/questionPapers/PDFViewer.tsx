
import {
  useEffect,
  useRef,
  useState,
} from "react";

import * as pdfjs from "pdfjs-dist";

import type {
  PDFDocumentProxy,
} from "pdfjs-dist";

import pdfWorker from "pdfjs-dist/build/pdf.worker.min.mjs?url";

import {
  ChevronLeft,
  ChevronRight,
  ZoomIn,
  ZoomOut,
  Maximize,
  Minimize,
  Download,
  Loader2,
  FileText,
  AlertCircle,
} from "lucide-react";

import "../../styles/pdfViewer.css";

pdfjs.GlobalWorkerOptions.workerSrc = pdfWorker;

interface PDFViewerProps {
  file: Blob;
  fileName?: string;
}

export default function PDFViewer({
  file,
  fileName = "question-paper.pdf",
}: PDFViewerProps) {
  const containerRef = useRef<HTMLDivElement>(null);

  const viewportRef = useRef<HTMLDivElement>(null);

  const canvasHostRef = useRef<HTMLDivElement>(null);

  const [pdf, setPdf] =
    useState<PDFDocumentProxy | null>(null);

  const [pageNumber, setPageNumber] =
    useState(1);

  const [totalPages, setTotalPages] =
    useState(0);

  const [scale, setScale] =
    useState(1);

  const [fitWidth, setFitWidth] =
    useState(true);

  const [availableWidth, setAvailableWidth] =
    useState(600);

  const [loading, setLoading] =
    useState(true);

  const [rendering, setRendering] =
    useState(false);

  const [error, setError] =
    useState("");

  const [isFullscreen, setIsFullscreen] =
    useState(false);

  // LOAD PDF DOCUMENT

  useEffect(() => {
    let cancelled = false;

    let loadingTask:
      | ReturnType<typeof pdfjs.getDocument>
      | undefined;

    async function loadPDF() {
      try {
        setLoading(true);
        setError("");
        setPdf(null);
        setPageNumber(1);
        setTotalPages(0);

        const buffer = await file.arrayBuffer();

        if (cancelled) return;

       loadingTask = pdfjs.getDocument({
  data: new Uint8Array(buffer),

  wasmUrl: new URL(
    `${import.meta.env.BASE_URL}pdfjs/wasm/`,
    window.location.origin
  ).href,

  useWasm: true,
});

        const document = await loadingTask.promise;

        if (cancelled) return;

        setPdf(document);
        setTotalPages(document.numPages);

      } catch (err) {
        if (cancelled) return;

        setError(
          err instanceof Error
            ? err.message
            : "Unable to open the PDF."
        );

      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    void loadPDF();

    return () => {
      cancelled = true;

      if (loadingTask) {
        void loadingTask.destroy().catch(() => {});
      }
    };

  }, [file]);

  // RESPONSIVE VIEWER WIDTH

  useEffect(() => {
    const viewport = viewportRef.current;

    if (!viewport) return;

    const observer = new ResizeObserver(() => {
      setAvailableWidth(
        Math.max(100, viewport.clientWidth - 48)
      );
    });

    observer.observe(viewport);

    return () => observer.disconnect();

  }, []);

  // RENDER CURRENT PAGE

  useEffect(() => {
    if (!pdf) return;

    let cancelled = false;

    let renderTask:
      | ReturnType<
          Awaited<
            ReturnType<PDFDocumentProxy["getPage"]>
          >["render"]
        >
      | undefined;

    async function renderPage() {
      try {
        setRendering(true);
        setError("");

        const page = await pdf!.getPage(pageNumber);

        if (cancelled) return;

        const originalViewport = page.getViewport({
          scale: 1,
        });

        const currentScale = fitWidth
          ? availableWidth / originalViewport.width
          : scale;

        const viewport = page.getViewport({
          scale: currentScale,
        });

        const pixelRatio = Math.min(
          window.devicePixelRatio || 1,
          2
        );

        const canvas = document.createElement("canvas");

        const context = canvas.getContext("2d");

        if (!context) {
          throw new Error(
            "Canvas rendering is unavailable."
          );
        }

        canvas.width = Math.ceil(
          viewport.width * pixelRatio
        );

        canvas.height = Math.ceil(
          viewport.height * pixelRatio
        );

        canvas.style.width = `${viewport.width}px`;
        canvas.style.height = `${viewport.height}px`;

        canvas.className = "pdf-viewer-canvas";

        canvas.setAttribute("role", "img");

        canvas.setAttribute(
          "aria-label",
          `PDF page ${pageNumber}`
        );

        const parameters = {
          canvas,
          canvasContext: context,
          viewport,
          transform: [
            pixelRatio,
            0,
            0,
            pixelRatio,
            0,
            0,
          ],
        };

        renderTask = page.render(parameters);

        await renderTask.promise;

        if (cancelled) return;

        canvasHostRef.current?.replaceChildren(canvas);

      } catch (err) {
        if (cancelled) return;

        setError(
          err instanceof Error
            ? err.message
            : "Unable to render this PDF page."
        );

      } finally {
        if (!cancelled) {
          setRendering(false);
        }
      }
    }

    void renderPage();

    return () => {
      cancelled = true;
      renderTask?.cancel();
    };

  }, [
    pdf,
    pageNumber,
    scale,
    fitWidth,
    availableWidth,
  ]);

  // PAGE NAVIGATION

  function previousPage() {
    setPageNumber((current) =>
      Math.max(1, current - 1)
    );
  }

  function nextPage() {
    setPageNumber((current) =>
      Math.min(totalPages, current + 1)
    );
  }

  // ZOOM CONTROLS

  function zoomIn() {
    setFitWidth(false);

    setScale((current) =>
      Math.min(3, current + 0.25)
    );
  }

  function zoomOut() {
    setFitWidth(false);

    setScale((current) =>
      Math.max(0.5, current - 0.25)
    );
  }

  function resetZoom() {
    setFitWidth(false);
    setScale(1);
  }

  // FULLSCREEN

  useEffect(() => {
    function handleFullscreenChange() {
      setIsFullscreen(
        document.fullscreenElement ===
          containerRef.current
      );
    }

    document.addEventListener(
      "fullscreenchange",
      handleFullscreenChange
    );

    return () => {
      document.removeEventListener(
        "fullscreenchange",
        handleFullscreenChange
      );
    };

  }, []);

  async function toggleFullscreen() {
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();

      } else {
        await containerRef.current?.requestFullscreen();
      }

    } catch {
      // Fullscreen may be unavailable in some browsers.
      setError("Fullscreen mode is unavailable.");
    }
  }

  // DOWNLOAD PDF

  function downloadPDF() {
    const url = URL.createObjectURL(file);

    const anchor = document.createElement("a");

    anchor.href = url;
    anchor.download = fileName;

    document.body.appendChild(anchor);

    anchor.click();
    anchor.remove();

    window.setTimeout(() => {
      URL.revokeObjectURL(url);
    }, 1000);
  }

  return (
    <div
      className="pdf-viewer"
      ref={containerRef}
    >
      {/* DOCUMENT HEADER */}

      <div className="pdf-viewer-header">
        <div className="pdf-viewer-document">
          <FileText size={20} />

          <div>
            <h3>{fileName}</h3>

            <span>
              {totalPages > 0
                ? `${totalPages} pages`
                : "PDF Document"}
            </span>
          </div>
        </div>

        <div className="pdf-viewer-header-actions">
          <button
            type="button"
            title="Download PDF"
            aria-label="Download PDF"
            onClick={downloadPDF}
          >
            <Download size={18} />
          </button>

          <button
            type="button"
            title={
              isFullscreen
                ? "Exit fullscreen"
                : "Fullscreen"
            }
            aria-label={
              isFullscreen
                ? "Exit fullscreen"
                : "Fullscreen"
            }
            onClick={toggleFullscreen}
          >
            {isFullscreen ? (
              <Minimize size={18} />
            ) : (
              <Maximize size={18} />
            )}
          </button>
        </div>
      </div>

      {/* VIEWER TOOLBAR */}

      <div className="pdf-viewer-toolbar">

        <div className="pdf-viewer-controls">
          <button
            type="button"
            title="Previous page"
            aria-label="Previous page"
            onClick={previousPage}
            disabled={loading || pageNumber <= 1}
          >
            <ChevronLeft size={19} />
          </button>

          <span className="pdf-viewer-page-number">
            {totalPages ? pageNumber : 0}
            {" / "}
            {totalPages}
          </span>

          <button
            type="button"
            title="Next page"
            aria-label="Next page"
            onClick={nextPage}
            disabled={
              loading || pageNumber >= totalPages
            }
          >
            <ChevronRight size={19} />
          </button>
        </div>

        <div className="pdf-viewer-toolbar-divider" />

        <div className="pdf-viewer-controls">
          <button
            type="button"
            title="Zoom out"
            aria-label="Zoom out"
            onClick={zoomOut}
            disabled={loading || (!fitWidth && scale <= 0.5)}
          >
            <ZoomOut size={18} />
          </button>

          <button
            type="button"
            className="pdf-viewer-zoom-label"
            title="Reset zoom to 100%"
            onClick={resetZoom}
            disabled={loading}
          >
            {fitWidth
              ? "Auto"
              : `${Math.round(scale * 100)}%`}
          </button>

          <button
            type="button"
            title="Zoom in"
            aria-label="Zoom in"
            onClick={zoomIn}
            disabled={loading || (!fitWidth && scale >= 3)}
          >
            <ZoomIn size={18} />
          </button>
        </div>

        <div className="pdf-viewer-toolbar-divider" />

        <button
          type="button"
          className={
            fitWidth
              ? "pdf-viewer-fit active"
              : "pdf-viewer-fit"
          }
          onClick={() => setFitWidth(true)}
          disabled={loading}
        >
          Fit width
        </button>
      </div>

      {/* PDF DISPLAY AREA */}

      <div
        className="pdf-viewer-viewport"
        ref={viewportRef}
        aria-busy={loading || rendering}
      >
        {(loading || rendering) && (
          <div className="pdf-viewer-status">
            <Loader2
              size={24}
              className="pdf-viewer-spinner"
            />

            <span>
              {loading
                ? "Loading document..."
                : "Rendering page..."}
            </span>
          </div>
        )}

        {error && (
          <div
            className="pdf-viewer-error"
            role="alert"
          >
            <AlertCircle size={24} />

            <h3>PDF viewer error</h3>

            <p>{error}</p>
          </div>
        )}

        <div
          className="pdf-viewer-canvas-host"
          ref={canvasHostRef}
          hidden={loading || Boolean(error)}
        />
      </div>

      {/* VIEWER FOOTER */}

      <div className="pdf-viewer-footer">
        <span>Secure document viewer</span>

        <span>
          Page {totalPages ? pageNumber : 0}
          {" of "}
          {totalPages}
        </span>
      </div>
    </div>
  );
}
