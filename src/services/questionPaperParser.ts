
import * as pdfjs from "pdfjs-dist";

import pdfWorker from
  "pdfjs-dist/build/pdf.worker.min.mjs?url";

pdfjs.GlobalWorkerOptions.workerSrc =
  pdfWorker;

// ========================================
// CONFIGURATION
// ========================================

const MAX_FILE_SIZE =
  20 * 1024 * 1024;

const MAX_PAGES = 100;

const MIN_READABLE_CHARACTERS = 80;

const MAX_PAGE_TEXT_LENGTH = 30_000;

const MAX_IMAGE_PIXELS = 4_000_000;

// ========================================
// TYPES
// ========================================

export type PDFDocumentType =
  | "text"
  | "scanned"
  | "mixed";

export type PDFPageType =
  | "text"
  | "scanned";

export interface ParsedQuestionPaperPage {
  pageNumber: number;

  type: PDFPageType;

  text: string;

  image: Blob | null;

  characterCount: number;

  width: number;

  height: number;
}

export interface QuestionPaperParseResult {
  documentType: PDFDocumentType;

  totalPages: number;

  textPages: number;

  scannedPages: number;

  pages: ParsedQuestionPaperPage[];

  warnings: string[];
}

export interface QuestionPaperParseProgress {
  stage:
    | "loading"
    | "extracting"
    | "rendering"
    | "completed";

  currentPage: number;

  totalPages: number;

  percentage: number;

  message: string;
}

interface ParseOptions {
  renderScannedPages?: boolean;

  signal?: AbortSignal;

  onProgress?: (
    progress: QuestionPaperParseProgress
  ) => void;
}

// ========================================
// VALIDATE PDF
// ========================================

async function validatePDF(
  file: Blob
): Promise<void> {

  if (file.size === 0) {
    throw new Error(
      "The question paper PDF is empty."
    );
  }

  if (file.size > MAX_FILE_SIZE) {
    throw new Error(
      "The maximum PDF size is 20 MB."
    );
  }

  const header = await file
    .slice(0, 5)
    .text();

  if (header !== "%PDF-") {
    throw new Error(
      "The document is not a valid PDF."
    );
  }
}

// ========================================
// CANCELLATION
// ========================================

function checkCancellation(
  signal?: AbortSignal
): void {

  if (signal?.aborted) {
    throw new DOMException(
      "Question paper extraction cancelled.",
      "AbortError"
    );
  }
}

// ========================================
// CLEAN EXTRACTED TEXT
// ========================================

function normalizeText(
  text: string
): string {

  return text

    .replace(/\r\n/g, "\n")

    .replace(/\u0000/g, "")

    .replace(/\u00a0/g, " ")

    .replace(/[ \t]+/g, " ")

    .replace(/\n{3,}/g, "\n\n")

    .trim();
}

// ========================================
// DETECT READABLE TEXT
// ========================================

function countReadableCharacters(
  text: string
): number {

  return (
    text.match(/[\p{L}\p{N}]/gu) ?? []
  ).length;
}

// ========================================
// CONVERT CANVAS INTO IMAGE
// ========================================

function canvasToBlob(
  canvas: HTMLCanvasElement
): Promise<Blob> {

  return new Promise((resolve, reject) => {

    canvas.toBlob(
      (blob) => {

        if (!blob) {

          reject(
            new Error(
              "Unable to create scanned page image."
            )
          );

          return;
        }

        resolve(blob);
      },

      "image/jpeg",

      0.92
    );

  });
}

// ========================================
// EXTRACT QUESTION PAPER
// ========================================

export async function parseQuestionPaper(
  file: Blob,

  options: ParseOptions = {}

): Promise<QuestionPaperParseResult> {

  const {
    renderScannedPages = true,
    signal,
    onProgress,
  } = options;

  checkCancellation(signal);

  await validatePDF(file);

  checkCancellation(signal);

  onProgress?.({
    stage: "loading",

    currentPage: 0,

    totalPages: 0,

    percentage: 0,

    message: "Opening question paper...",
  });

  const arrayBuffer =
    await file.arrayBuffer();

  checkCancellation(signal);

  // LOAD PDF WITH WASM DECODERS

  const loadingTask = pdfjs.getDocument({

    data: new Uint8Array(arrayBuffer),

    wasmUrl: new URL(
      `${import.meta.env.BASE_URL}pdfjs/wasm/`,
      window.location.origin
    ).href,

    useWasm: true,
  });

  const pages: ParsedQuestionPaperPage[] = [];

  const warnings: string[] = [];

  let textPages = 0;

  let scannedPages = 0;

  const abortLoading = () => {
    void loadingTask.destroy().catch(() => {});
  };

  signal?.addEventListener(
    "abort",
    abortLoading,
    { once: true }
  );

  try {

    checkCancellation(signal);

    const pdf = await loadingTask.promise;

    checkCancellation(signal);

    if (pdf.numPages > MAX_PAGES) {

      throw new Error(
        `This PDF contains ${pdf.numPages} pages. ` +
        `The current limit is ${MAX_PAGES} pages.`
      );
    }

    // PROCESS EVERY PAGE SEQUENTIALLY

    for (
      let pageNumber = 1;
      pageNumber <= pdf.numPages;
      pageNumber++
    ) {

      checkCancellation(signal);

      onProgress?.({

        stage: "extracting",

        currentPage: pageNumber,

        totalPages: pdf.numPages,

        percentage: Math.round(
          ((pageNumber - 1) / pdf.numPages) * 100
        ),

        message:
          `Inspecting page ${pageNumber} ` +
          `of ${pdf.numPages}...`,
      });

      const page =
        await pdf.getPage(pageNumber);

      let canvas: HTMLCanvasElement | null =
        null;

      try {

        checkCancellation(signal);

        const viewport =
          page.getViewport({
            scale: 1,
          });

        const content =
          await page.getTextContent();

        checkCancellation(signal);

        let rawText = "";

        for (const item of content.items) {

          if ("str" in item) {

            rawText += item.str;

            rawText +=
              item.hasEOL ? "\n" : " ";
          }
        }

        let text = normalizeText(rawText);

        const characterCount =
          countReadableCharacters(text);

        // AUTOMATIC PAGE CLASSIFICATION

        const pageType: PDFPageType =

          characterCount >=
          MIN_READABLE_CHARACTERS

            ? "text"

            : "scanned";

        let image: Blob | null = null;

        if (pageType === "text") {

          textPages++;

          if (
            text.length > MAX_PAGE_TEXT_LENGTH
          ) {

            warnings.push(
              `Page ${pageNumber}: ` +
              "Extracted text exceeded the page limit " +
              "and was truncated."
            );

            text = text.slice(
              0,
              MAX_PAGE_TEXT_LENGTH
            );
          }

        } else {

          scannedPages++;

          // RENDER SCANNED PAGE AS JPEG

          if (renderScannedPages) {

            onProgress?.({

              stage: "rendering",

              currentPage: pageNumber,

              totalPages: pdf.numPages,

              percentage: Math.round(
                ((pageNumber - 1) /
                  pdf.numPages) * 100
              ),

              message:
                `Preparing scanned page ${pageNumber}...`,
            });

            const originalPixels =
              viewport.width * viewport.height;

            const scale = Math.min(

              2.5,

              Math.sqrt(
                MAX_IMAGE_PIXELS /
                originalPixels
              )
            );

            const imageViewport =
              page.getViewport({
                scale,
              });

            canvas =
              document.createElement("canvas");

            canvas.width = Math.max(
              1,
              Math.floor(imageViewport.width)
            );

            canvas.height = Math.max(
              1,
              Math.floor(imageViewport.height)
            );

            const context =
              canvas.getContext("2d");

            if (!context) {

              throw new Error(
                `Unable to render page ${pageNumber}.`
              );
            }

            const renderTask =
              page.render({

                canvas,

                canvasContext: context,

                viewport: imageViewport,
              });

            const cancelRender = () => {
              renderTask.cancel();
            };

            signal?.addEventListener(
              "abort",
              cancelRender,
              { once: true }
            );

            try {

              checkCancellation(signal);

              await renderTask.promise;

              checkCancellation(signal);

              image =
                await canvasToBlob(canvas);

              checkCancellation(signal);

            } finally {

              signal?.removeEventListener(
                "abort",
                cancelRender
              );
            }
          }
        }

        // STORE PROCESSED PAGE

        pages.push({

          pageNumber,

          type: pageType,

          text,

          image,

          characterCount,

          width: viewport.width,

          height: viewport.height,
        });

      } finally {

        // RELEASE CANVAS MEMORY

        if (canvas) {

          canvas.width = 0;

          canvas.height = 0;
        }

        page.cleanup();
      }
    }

    // CLASSIFY COMPLETE DOCUMENT

    let documentType: PDFDocumentType;

    if (scannedPages === 0) {

      documentType = "text";

    } else if (textPages === 0) {

      documentType = "scanned";

    } else {

      documentType = "mixed";
    }

    if (scannedPages > 0) {

      warnings.push(
        `${scannedPages} page(s) require ` +
        "image-based analysis or OCR."
      );
    }

    onProgress?.({

      stage: "completed",

      currentPage: pdf.numPages,

      totalPages: pdf.numPages,

      percentage: 100,

      message:
        "Question paper preprocessing completed.",
    });

    return {

      documentType,

      totalPages: pdf.numPages,

      textPages,

      scannedPages,

      pages,

      warnings,
    };

  } catch (error) {

    checkCancellation(signal);

    throw error;

  } finally {

    signal?.removeEventListener(
      "abort",
      abortLoading
    );

    await loadingTask.destroy().catch(() => {});
  }
}

// ========================================
// CONVERT SCANNED IMAGE TO BASE64
// ========================================

export function imageToBase64(
  image: Blob
): Promise<string> {

  return new Promise((resolve, reject) => {

    const reader = new FileReader();

    reader.onload = () => {

      if (
        typeof reader.result !== "string"
      ) {

        reject(
          new Error(
            "Unable to convert scanned page."
          )
        );

        return;
      }

      const base64 =
        reader.result.split(",")[1];

      if (!base64) {

        reject(
          new Error(
            "The scanned image is empty."
          )
        );

        return;
      }

      resolve(base64);
    };

    reader.onerror = () => {

      reject(
        new Error(
          "Unable to read scanned page image."
        )
      );
    };

    reader.readAsDataURL(image);
  });
}

// ========================================
// COMBINE EXTRACTED TEXT WITH PAGE NUMBERS
// ========================================

export function getQuestionPaperText(
  result: QuestionPaperParseResult
): string {

  return result.pages

    .filter(
      (page) => page.text.trim().length > 0
    )

    .map(
      (page) =>

        `--- PAGE ${page.pageNumber} ---\n` +
        page.text
    )

    .join("\n\n");
}
