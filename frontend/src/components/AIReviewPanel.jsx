import { CheckCircle2Icon, Loader2Icon, SparklesIcon, XCircleIcon } from "lucide-react";

const statusLabel = {
  queued: "Queued",
  reviewing: "Reviewing",
  completed: "Ready",
  failed: "Failed",
};

function AIReviewPanel({ data, isLoading, hasRunCode }) {
  const status = data?.status;
  const review = data?.review;

  return (
    <div className="h-full overflow-y-auto bg-base-100">
      <div className="flex items-center justify-between border-b border-base-300 px-4 py-2">
        <div className="flex items-center gap-2">
          <SparklesIcon className="size-4 text-primary" />
          <span className="text-xs font-semibold uppercase tracking-wider text-base-content/60">
            AI scorecard
          </span>
        </div>
        {status && (
          <span className={`badge badge-sm ${status === "failed" ? "badge-error" : "badge-ghost"}`}>
            {statusLabel[status] || status}
          </span>
        )}
      </div>

      <div className="p-4">
        {!hasRunCode && !status ? (
          <p className="text-sm text-base-content/50">Run your code to request an AI review.</p>
        ) : isLoading || status === "queued" || status === "reviewing" ? (
          <div className="flex items-center gap-2 text-sm text-base-content/60">
            <Loader2Icon className="size-4 animate-spin text-primary" />
            AI is reviewing this submission…
          </div>
        ) : status === "failed" ? (
          <div className="flex items-center gap-2 text-sm text-error">
            <XCircleIcon className="size-4" />
            Review failed. You can request another review after running the code again.
          </div>
        ) : review ? (
          <div className="space-y-4">
            <div className="flex items-start gap-4">
              <div className="flex size-16 shrink-0 flex-col items-center justify-center rounded-xl bg-primary/10">
                <span className="text-2xl font-semibold text-primary">{review.score}</span>
                <span className="text-[10px] uppercase tracking-wide text-base-content/50">Score</span>
              </div>
              <div>
                <h3 className="font-semibold">Review summary</h3>
                <p className="mt-1 text-sm leading-relaxed text-base-content/70">{review.summary}</p>
              </div>
            </div>

            <div className="grid gap-2 sm:grid-cols-2">
              {[
                ["Correctness", review.correctness],
                ["Performance", review.performance],
                ["Readability", review.readability],
                ["Security", review.security],
              ].map(([label, value]) => (
                <div key={label} className="rounded-lg border border-base-300 bg-base-200/50 p-3">
                  <div className="mb-1 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-base-content/50">
                    <CheckCircle2Icon className="size-3.5 text-success" />
                    {label}
                  </div>
                  <p className="text-sm leading-relaxed text-base-content/75">{value}</p>
                </div>
              ))}
            </div>

            {review.suggestions?.length > 0 && (
              <div>
                <h3 className="mb-2 text-sm font-semibold">Line-by-line suggestions</h3>
                <div className="space-y-2">
                  {review.suggestions.map((suggestion, index) => (
                    <div key={`${suggestion.line}-${index}`} className="rounded-lg border border-base-300 p-3 text-sm">
                      <span className="mr-2 font-mono text-xs text-primary">
                        {suggestion.line ? `Line ${suggestion.line}` : "General"}
                      </span>
                      <span className="badge badge-ghost badge-xs mr-2">{suggestion.severity}</span>
                      <span className="text-base-content/75">{suggestion.message}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        ) : (
          <p className="text-sm text-base-content/50">Your review will appear here shortly.</p>
        )}
      </div>
    </div>
  );
}

export default AIReviewPanel;
