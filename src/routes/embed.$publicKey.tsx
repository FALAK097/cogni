import { createFileRoute } from "@tanstack/react-router";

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

export const Route = createFileRoute("/embed/$publicKey")({
  validateSearch: (search: Record<string, unknown>): EmbedSearch => {
    return {
      hostname: typeof search.hostname === "string" ? search.hostname : undefined,
      pageUrl: typeof search.pageUrl === "string" ? search.pageUrl : undefined,
      referrer: typeof search.referrer === "string" ? search.referrer : undefined,
      preview: search.preview === "1" || search.preview === 1 || search.preview === true,
      embedded: search.embedded === "1" || search.embedded === 1 || search.embedded === true,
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
  component: EmbedPage,
});

const REASON_COPY: Record<string, string> = {
  not_found: "This chat is not available.",
  disabled: "This chat is currently offline.",
  unpublished: "This chat is not published yet.",
  domain: "This chat is not enabled for this website.",
  forbidden: "Preview access denied.",
};

function EmbedPage() {
  const result = Route.useLoaderData();
  const search = Route.useSearch();
  const { publicKey } = Route.useParams();

  if (!result.ok) {
    return (
      <div className="flex h-dvh w-full flex-col items-center justify-center bg-background px-6 text-center">
        <CogniMascot size={40} mood="idle" trackCursor={false} />
        <p className="mt-3 text-sm font-medium text-foreground">
          {REASON_COPY[result.reason] ?? "This chat is not available."}
        </p>
      </div>
    );
  }

  return (
    <div
      className="h-dvh w-full overflow-hidden bg-white"
      style={{ backgroundColor: result.config.backgroundColor }}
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
