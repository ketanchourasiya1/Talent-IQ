import Editor from "@monaco-editor/react";
import { Loader2Icon, PlayIcon, SparklesIcon } from "lucide-react";
import { LANGUAGE_CONFIG } from "../data/problems";

function CodeEditorPanel({
  selectedLanguage,
  code,
  isRunning,
  onLanguageChange,
  onCodeChange,
  onRunCode,
  onRequestReview,
  canRequestReview = false,
  isReviewing = false,
}) {
  return (
    <div className="h-full bg-base-200 flex flex-col">
      <div className="flex items-center justify-between px-4 py-2.5 bg-base-100 border-b border-base-300">
        <div className="flex items-center gap-3">
          <img
            src={LANGUAGE_CONFIG[selectedLanguage].icon}
            alt={LANGUAGE_CONFIG[selectedLanguage].name}
            className="size-6"
          />
          <span className="text-xs font-medium uppercase tracking-wider text-base-content/50">Editor</span>
          <select className="select select-bordered select-sm h-8 min-h-8" value={selectedLanguage} onChange={onLanguageChange}>
            {Object.entries(LANGUAGE_CONFIG).map(([key, lang]) => (
              <option key={key} value={key}>
                {lang.name}
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-2">
          {onRequestReview && (
            <button
              className="btn btn-outline btn-primary btn-sm h-8 min-h-8 gap-2"
              disabled={!canRequestReview || isRunning || isReviewing}
              onClick={onRequestReview}
              title={canRequestReview ? "Review the latest execution" : "Run code first"}
            >
              {isReviewing ? (
                <Loader2Icon className="size-4 animate-spin" />
              ) : (
                <SparklesIcon className="size-4" />
              )}
              {isReviewing ? "Reviewing..." : "Request AI Review"}
            </button>
          )}
          <button className="btn btn-primary btn-sm h-8 min-h-8 gap-2" disabled={isRunning} onClick={onRunCode}>
            {isRunning ? (
              <>
                <Loader2Icon className="size-4 animate-spin" />
                Running...
              </>
            ) : (
              <>
                <PlayIcon className="size-4" />
                Run Code
              </>
            )}
          </button>
        </div>
      </div>

      <div className="flex-1">
        <Editor
          height={"100%"}
          language={LANGUAGE_CONFIG[selectedLanguage].monacoLang}
          value={code}
          onChange={onCodeChange}
          theme="vs-dark"
          options={{
            fontSize: 16,
            lineNumbers: "on",
            scrollBeyondLastLine: false,
            automaticLayout: true,
            minimap: { enabled: false },
          }}
        />
      </div>
    </div>
  );
}
export default CodeEditorPanel;
