import type { ReactNode } from "react";
import { createFileRoute, useRouter } from "@tanstack/react-router";

import { CogniMascot } from "@/components/brand/cogni-mascot";
import { ChatSurface } from "@/features/widget-chat/ChatSurface";
import { getEmbedBootstrap } from "@/features/widget-chat/server-fn";

type EmbedSearch = {
  hostname?: string;
  pageUrl?: string;
  referrer?: string;
  preview?: boolean;
  embedded?: boolean;
};

function toBooleanFlag(value: unknown) {
  return value === true || value === 1 || value === "1" || value === "true";
}

export const Route = createFileRoute("/embed/$publicKey")({
  validateSearch: (search: Record<string, unknown>): EmbedSearch => {
    return {
      hostname: typeof search.hostname === "string" ? search.hostname : undefined,
      pageUrl: typeof search.pageUrl === "string" ? search.pageUrl : undefined,
      referrer: typeof search.referrer === "string" ? search.referrer : undefined,
      preview: toBooleanFlag(search.preview),
      embedded: toBooleanFlag(search.embedded),
    };
  },
  loaderDeps: ({ search }) => ({
    hostname: search.hostname,
    preview: Boolean(search.preview),
  }),
  loader: ({ params, deps }) =>
    getEmbedBootstrap({
      data: {
        publicKey: params.publicKey,
        hostname: deps.hostname,
        preview: deps.preview,
      },
    }),
  head: () => ({ meta: [{ name: "robots", content: "noindex, nofollow" }] }),
  component: EmbedPage,
  pendingComponent: EmbedPending,
  errorComponent: EmbedError,
});

const REASON_COPY: Record<string, string> = {
  not_found: "This chat is not available.",
  disabled: "This chat is currently offline.",
  unpublished: "This chat is not published yet.",
  domain: "This chat is not enabled for this website.",
  forbidden: "Preview access denied.",
};

function EmbedShell({ children }: { children: ReactNode }) {
  return (
    <div className="flex h-dvh w-full flex-col items-center justify-center bg-background px-6 text-center text-foreground">
      {children}
    </div>
  );
}

function EmbedPending() {
  return (
    <EmbedShell>
      <output className="flex items-center gap-2">
        <span className="sr-only">Loading chat…</span>
        <span
          aria-hidden="true"
          className="size-2 animate-pulse rounded-full bg-muted-foreground/30"
        />
        <span
          aria-hidden="true"
          className="size-2 animate-pulse rounded-full bg-muted-foreground/30 [animation-delay:120ms]"
        />
        <span
          aria-hidden="true"
          className="size-2 animate-pulse rounded-full bg-muted-foreground/30 [animation-delay:240ms]"
        />
      </output>
    </EmbedShell>
  );
}

function EmbedError() {
  const router = useRouter();
  return (
    <EmbedShell>
      <CogniMascot size={40} mood="idle" trackCursor={false} />
      <p role="alert" className="mt-3 text-sm font-medium">
        This chat is not available.
      </p>
      <button
        type="button"
        onClick={() => void router.invalidate()}
        className="mt-3 inline-flex min-h-11 items-center justify-center rounded-full bg-muted px-4 text-sm font-medium transition-[background-color,transform] duration-150 ease-out hover:bg-accent focus-visible:ring-2 focus-visible:ring-current focus-visible:outline-none active:scale-[0.97]"
      >
        Try again
      </button>
    </EmbedShell>
  );
}

function EmbedPage() {
  const result = Route.useLoaderData();
  const search = Route.useSearch();
  const { publicKey } = Route.useParams();

  if (!result.ok) {
    return (
      <EmbedShell>
        <CogniMascot size={40} mood="idle" trackCursor={false} />
        <p role="alert" className="mt-3 text-sm font-medium">
          {REASON_COPY[result.reason] ?? "This chat is not available."}
        </p>
      </EmbedShell>
    );
  }

  return (
    <div
      className="h-dvh w-full overflow-hidden bg-background"
      style={{ backgroundColor: result.config.backgroundColor || undefined }}
    >
      <ChatSurface
        publicKey={publicKey}
        config={result.config}
        workspaceName={result.workspaceName}
        preview={result.preview}
        hostname={result.hostname}
        pageUrl={search.pageUrl ?? null}
        referrer={search.referrer ?? null}
        embedded={Boolean(search.embedded)}
      />
    </div>
  );
}
