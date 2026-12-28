
import * as pdfjs from "pdfjs-dist";
import pdfWorker from "pdfjs-dist/build/pdf.worker.min.mjs?url";

import mammoth from "mammoth";

import type {
  SubjectModule,
  Topic,
} from "../types/subject";

// Configure PDF worker

pdfjs.GlobalWorkerOptions.workerSrc = pdfWorker;

const MAX_FILE_SIZE = 10 * 1024 * 1024;
const MAX_TEXT_LENGTH = 100_000;

// PDF TEXT EXTRACTION


async function extractPDF(file: File): Promise<string> {
  const arrayBuffer = await file.arrayBuffer();

  const loadingTask = pdfjs.getDocument({
  data: new Uint8Array(arrayBuffer),

  wasmUrl: new URL(
    `${import.meta.env.BASE_URL}pdfjs/wasm/`,
    window.location.origin
  ).href,

  useWasm: true,
});
  const pages: string[] = [];

  try {
    const pdf = await loadingTask.promise;

    for (
      let pageNumber = 1;
      pageNumber <= pdf.numPages;
      pageNumber++
    ) {
      const page = await pdf.getPage(pageNumber);
      const content = await page.getTextContent();

      let pageText = "";

      for (const item of content.items) {
        if ("str" in item) {
          pageText += item.str;
          pageText += item.hasEOL ? "\n" : " ";
        }
      }

      pages.push(pageText);
    }

    return pages.join("\n\n");

  } finally {
    await loadingTask.destroy();
  }
}


// WORD DOCUMENT EXTRACTION

async function extractDOCX(file: File): Promise<string> {
  const arrayBuffer = await file.arrayBuffer();

  const result = await mammoth.extractRawText({
    arrayBuffer,
  });

  return result.value;
}

// DOCUMENT UPLOAD HANDLER

export async function extractDocumentText(
  file: File
): Promise<string> {
  if (file.size > MAX_FILE_SIZE) {
    throw new Error(
      "File size must be less than 10 MB."
    );
  }

  const name = file.name.toLowerCase();

  let text = "";

  if (name.endsWith(".pdf")) {
    text = await extractPDF(file);
  } else if (name.endsWith(".docx")) {
    text = await extractDOCX(file);
  } else if (name.endsWith(".txt")) {
    text = await file.text();
  } else {
    throw new Error(
      "Please upload a PDF, DOCX or TXT file."
    );
  }

  text = text
    .replace(/\r\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();

  if (!text) {
    throw new Error(
      "No readable text was found. Scanned documents may require OCR."
    );
  }

  if (text.length > MAX_TEXT_LENGTH) {
    throw new Error(
      "The extracted syllabus is too long. Please upload a smaller document."
    );
  }

  return text;
}

// CREATE A TOPIC

function createTopic(title: string): Topic {
  return {
    id: crypto.randomUUID(),
    title: title.trim(),
    description: "",
    completed: false,
    notes: "",
  };
}

// AUTOMATIC SYLLABUS ORGANIZATION


export function parseSyllabus(
  text: string
): SubjectModule[] {
  const normalized = text
    .replace(/\r\n/g, "\n")
    .replace(/\u00a0/g, " ")
    .replace(/[ \t]+/g, " ")
    .trim();

  const modulePattern =
    /^[ \t]*(?:module|unit|chapter)[ \t]*(?:no\.?[ \t]*)?[-:.]?[ \t]*(\d+|[IVXLCDM]+)\b[ \t]*[-:.]?[ \t]*/gim;

  const stopPattern =
    /(?:^|\n)[ \t]*(?:text\s*books?|references?|reference\s*books?|mode of evaluation|assessment methods?|recommended by the board|date of approval|course outcomes?)\b/i;

  const matches = Array.from(
    normalized.matchAll(modulePattern)
  );

  const modules: SubjectModule[] = [];

  function cleanTopic(value: string): string {
    return value
      .replace(/^[-–•●]\s*/, "")
      .replace(/^\d+[.)]\s+/, "")
      .replace(/\s+/g, " ")
      .replace(/[.;]+$/, "")
      .trim();
  }

  for (let i = 0; i < matches.length; i++) {
    const match = matches[i];

    const start =
      (match.index ?? 0) + match[0].length;

    const end =
      i + 1 < matches.length
        ? matches[i + 1].index
        : normalized.length;

    let block = normalized.slice(start, end).trim();

    // Remove textbooks, references and evaluation details.
    const stop = block.search(stopPattern);

    if (stop >= 0) {
      block = block.slice(0, stop).trim();
    }

    const hoursMatch = block.match(
      /\b(\d+(?:\.\d+)?)\s*(?:hours?|hrs?)\b/i
    );

    let moduleName = "";
    let content = "";

    if (hoursMatch && hoursMatch.index !== undefined) {
      moduleName = block
        .slice(0, hoursMatch.index)
        .replace(/\s+/g, " ")
        .trim();

      content = block
        .slice(hoursMatch.index + hoursMatch[0].length)
        .trim();
    } else {
      const lines = block
        .split("\n")
        .map((line) => line.trim())
        .filter(Boolean);

      moduleName = lines.shift() || "";
      content = lines.join(" ");
    }

    const title =
      `Module ${match[1]}` +
      (moduleName ? ` — ${moduleName}` : "") +
      (hoursMatch ? ` (${hoursMatch[1]} Hours)` : "");

    const topics = content
      .replace(/\n+/g, " ")
      .split(/[,;•]+|\.(?=\s+[A-Z])/)
      .map(cleanTopic)
      .filter((topic) => {
        if (topic.length < 3) return false;

        if (/^\d+(?:\.\d+)?$/.test(topic)) {
          return false;
        }

        return !/^(course code|course title|version no|tpc|prerequisites|total hours)/i.test(
          topic
        );
      });

    const uniqueTopics = Array.from(
      new Set(topics)
    );

    modules.push({
      id: crypto.randomUUID(),
      title,
      topics: uniqueTopics.map(createTopic),
    });
  }

  if (modules.length === 0) {
    throw new Error(
      "No syllabus modules could be identified. " +
      "Please check the document format or add modules manually."
    );
  }

  return modules;
}

