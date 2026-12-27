import { createFileRoute } from "@tanstack/react-router";

import { CogniMascot } from "@/components/brand/cogni-mascot";

export const Route = createFileRoute("/embed/$publicKey")({
  component: EmbedWidgetPage,
});

function EmbedWidgetPage() {
  const { publicKey } = Route.useParams();

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-background p-6 text-center">
      <CogniMascot size={36} mood="idle" trackCursor={false} />
      <p className="mt-3 font-mono text-xs text-muted-foreground">{publicKey}</p>
    </div>
  );
}
