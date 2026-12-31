import { useMemo, useState } from "react";

import { BookOpen, Loader2, Search } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/input";
import {
  testKnowledgeRetrieval,
  type KnowledgeDocumentRow,
  type KnowledgeTestMatch,
  type KnowledgeTestResult,
} from "@/features/knowledge/server-fn";

import {
  formatMatchLanes,
  formatMatchScore,
  sourceTypeLabel,
  strategyLabel,
} from "./knowledge-utils";

function RetrievalMatchCard({
  match,
  rank,
  hasDocument,
  onOpenSource,
}: {
  match: KnowledgeTestMatch;
  rank: number;
  hasDocument: boolean;
  onOpenSource: (documentId: string) => void;
}) {
  return (
    <li className="rounded-2xl bg-surface-subtle p-4">
      <div className="flex min-w-0 flex-wrap items-center gap-2">
        <span className="text-xs font-medium text-muted-foreground tabular-nums">{rank}</span>
        {hasDocument ? (
          <button
            type="button"
            onClick={() => onOpenSource(match.documentId)}
            className="min-h-11 max-w-full truncate rounded-lg text-left text-sm font-medium text-foreground hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none sm:min-h-0"
          >
            {match.title}
          </button>
        ) : (
          <span className="min-w-0 truncate text-sm font-medium text-foreground">
            {match.title}
          </span>
        )}
        <span className="inline-flex h-6 items-center rounded-sm bg-background px-2 text-xs font-medium text-muted-foreground">
          {sourceTypeLabel(match.sourceType)}
        </span>
        {match.revisionNumber !== null && (
          <span className="text-xs text-muted-foreground tabular-nums">
            v{match.revisionNumber}
          </span>
        )}
        <span className="ml-auto inline-flex h-6 items-center rounded-sm bg-background px-2 text-xs font-medium text-foreground tabular-nums">
          {formatMatchScore(match)}
        </span>
      </div>
      {match.sourceUrl && (
        <p className="mt-1 truncate text-xs text-muted-foreground">{match.sourceUrl}</p>
      )}
      <div className="mt-1 text-xs text-muted-foreground">{formatMatchLanes(match.matchLanes)}</div>
      <p className="mt-2 line-clamp-4 text-sm leading-relaxed break-words whitespace-pre-wrap text-foreground">
        {match.snippet}
      </p>
    </li>
  );
}

function RetrievalResultsBody({
  pending,
  result,
  documentIds,
  onOpenSource,
}: {
  pending: boolean;
  result: KnowledgeTestResult | null;
  documentIds: ReadonlySet<string>;
  onOpenSource: (documentId: string) => void;
}) {
  if (pending) {
    return (
      <output
        aria-live="polite"
        className="flex min-h-32 items-center justify-center gap-2 rounded-2xl bg-surface-subtle text-xs text-muted-foreground"
      >
        <Loader2 className="size-4 animate-spin" aria-hidden="true" />
        Searching sources…
      </output>
    );
  }

  if (!result) {
    return (
      <EmptyState
        mode="inline"
        icon={Search}
        title="Ask a question to test retrieval."
        titleAs="h2"
        className="min-h-32 rounded-2xl bg-surface-subtle"
      />
    );
  }

  if (result.outcome !== "matches") {
    const noSources = result.outcome === "no_sources";
    return (
      <EmptyState
        mode="inline"
        icon={noSources ? BookOpen : Search}
        title={noSources ? "No indexed sources." : "No matching source."}
        titleAs="h2"
        description={
          noSources
            ? "Add a source and wait for indexing, then test again."
            : "Nothing in the knowledge base matched this question."
        }
        className="min-h-32 rounded-2xl bg-surface-subtle"
      />
    );
  }

  const countLabel = result.matches.length === 1 ? "match" : "matches";
  return (
    <div className="space-y-3">
      <p aria-live="polite" className="text-xs break-words text-muted-foreground tabular-nums">
        <span className="font-medium text-foreground">“{result.query}”</span>
        {" · "}
        {result.matches.length} {countLabel}
        {" · "}
        {strategyLabel(result.strategy)}
        {" · "}
        {result.latencyMs} ms
      </p>
      <ol className="space-y-2">
        {result.matches.map((match, index) => (
          <RetrievalMatchCard
            key={match.matchId}
            match={match}
            rank={index + 1}
            hasDocument={documentIds.has(match.documentId)}
            onOpenSource={onOpenSource}
          />
        ))}
      </ol>
    </div>
  );
}

export function RetrievalTestPanel({
  documents,
  onOpenSource,
}: {
  documents: KnowledgeDocumentRow[];
  onOpenSource: (documentId: string) => void;
}) {
  const [testQuestion, setTestQuestion] = useState("");
  const [testResult, setTestResult] = useState<KnowledgeTestResult | null>(null);
  const [testError, setTestError] = useState<string | null>(null);
  const [testPending, setTestPending] = useState(false);

  const documentIds = useMemo(() => new Set(documents.map((doc) => doc.id)), [documents]);

  async function handleTestAction() {
    const question = testQuestion.trim();
    if (question.length < 2) {
      setTestError("Enter a question.");
      return;
    }
    if (testPending) return;
    setTestPending(true);
    setTestError(null);
    try {
      const result = await testKnowledgeRetrieval({ data: { query: question, limit: 6 } });
      setTestResult(result);
    } catch (error) {
      setTestResult(null);
      setTestError(error instanceof Error ? error.message : "Could not test retrieval.");
    } finally {
      setTestPending(false);
    }
  }

  return (
    <section className="mt-4 space-y-4" aria-label="Test retrieval">
      <form action={handleTestAction} className="flex flex-col gap-2 sm:flex-row">
        <label
          htmlFor="knowledge-test-query-input"
          className="flex min-h-11 min-w-0 flex-1 cursor-text items-center gap-2 rounded-xl bg-muted px-3 transition-[box-shadow] duration-150 ease-out focus-within:ring-2 focus-within:ring-ring sm:min-h-10"
        >
          <Search className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
          <Input
            id="knowledge-test-query-input"
            type="text"
            aria-label="Question to test"
            placeholder="Ask a question to test retrieval"
            maxLength={500}
            value={testQuestion}
            onChange={(event) => setTestQuestion(event.target.value)}
            className="h-auto min-h-11 min-w-0 flex-1 border-0 bg-transparent p-0 text-base shadow-none focus-visible:ring-0 sm:min-h-10 sm:text-sm"
          />
        </label>
        <Button
          type="submit"
          disabled={testPending}
          className="min-h-11 gap-2 rounded-full px-6 text-sm sm:min-h-10"
        >
          {testPending ? (
            <Loader2 className="size-4 animate-spin" aria-hidden="true" />
          ) : (
            <Search className="size-4" aria-hidden="true" />
          )}
          Test
        </Button>
      </form>

      {testError && (
        <p
          role="alert"
          className="rounded-xl bg-destructive-muted px-3 py-2 text-xs text-destructive-foreground"
        >
          {testError}
        </p>
      )}

      <RetrievalResultsBody
        pending={testPending}
        result={testResult}
        documentIds={documentIds}
        onOpenSource={onOpenSource}
      />
    </section>
  );
}
