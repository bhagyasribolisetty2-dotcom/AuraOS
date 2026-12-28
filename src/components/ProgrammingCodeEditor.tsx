
import { useState } from "react";
import Editor from "@monaco-editor/react";

import {
  Code2,
  Sun,
  Moon,
  LoaderCircle,
} from "lucide-react";

interface ProgrammingCodeEditorProps {
  languageId: string;
  code: string;
  onChange: (code: string) => void;
  disabled?: boolean;
}

const editorLanguages: Record<string, string> = {
  python: "python",
  java: "java",
  c: "c",
  cpp: "cpp",
  javascript: "javascript",
  typescript: "typescript",
  html: "html",
  css: "css",
  sql: "sql",
};

export default function ProgrammingCodeEditor({
  languageId,
  code,
  onChange,
  disabled = false,
}: ProgrammingCodeEditorProps) {

  const [theme, setTheme] =
    useState<"vs-dark" | "light">("vs-dark");

  const [fontSize, setFontSize] = useState(14);

  const editorLanguage =
    editorLanguages[languageId] ?? "plaintext";

  return (
    <div className="aura-code-editor">

      {/* EDITOR TOOLBAR */}

      <div className="aura-editor-toolbar">

        <div className="aura-editor-language">

          <Code2 size={17} />

          {languageId.toUpperCase()}

        </div>

        <div className="aura-editor-settings">

          <select
            value={fontSize}
            aria-label="Editor font size"
            onChange={(event) =>
              setFontSize(Number(event.target.value))
            }
          >
            <option value={12}>12px</option>
            <option value={14}>14px</option>
            <option value={16}>16px</option>
            <option value={18}>18px</option>
            <option value={20}>20px</option>
          </select>

          <button
            type="button"
            className="aura-editor-theme-button"
            aria-label="Toggle editor theme"
            onClick={() =>
              setTheme((current) =>
                current === "vs-dark"
                  ? "light"
                  : "vs-dark"
              )
            }
          >
            {theme === "vs-dark" ? (
              <Sun size={17} />
            ) : (
              <Moon size={17} />
            )}
          </button>

        </div>

      </div>

      {/* PROFESSIONAL MONACO EDITOR */}

      <Editor
        height="430px"
        width="100%"
        language={editorLanguage}
        theme={theme}
        value={code}
        onChange={(value) =>
          onChange(value ?? "")
        }
        loading={
          <div className="aura-editor-loading">

            <LoaderCircle
              size={28}
              className="loading-spinner"
            />

            <p>Preparing Code Lab...</p>

          </div>
        }
        options={{
          automaticLayout: true,
          fontSize,
          fontFamily: "Consolas, monospace",
          lineNumbers: "on",
          tabSize: 4,
          insertSpaces: true,
          readOnly: disabled,
          minimap: {
            enabled: false,
          },
          scrollBeyondLastLine: false,
          wordWrap: "on",
          autoIndent: "full",
          autoClosingBrackets: "always",
          autoClosingQuotes: "always",
          formatOnPaste: true,
          formatOnType: true,
          suggestOnTriggerCharacters: true,
          quickSuggestions: true,
          bracketPairColorization: {
            enabled: true,
          },
          renderLineHighlight: "all",
          padding: {
            top: 15,
            bottom: 15,
          },
          scrollbar: {
            verticalScrollbarSize: 8,
            horizontalScrollbarSize: 8,
          },
          accessibilitySupport: "auto",
          cursorBlinking: "smooth",
          cursorSmoothCaretAnimation: "on",
        }}
      />

      {/* STATUS BAR */}

      <div className="aura-editor-status">

        <span>
          Lines: {code.split("\n").length}
        </span>

        <span>
          Characters: {code.length}
        </span>

        <span>UTF-8</span>

        <span>Spaces: 4</span>

      </div>

    </div>
  );
}
