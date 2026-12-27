import { createFileRoute } from "@tanstack/react-router";

import { CogniMascot } from "@/components/brand/cogni-mascot";

export const Route = createFileRoute("/_app/agency")({
  component: AgencyPage,
});

function AgencyPage() {
  return (
    <div className="mx-auto max-w-5xl px-5 py-6 sm:px-8 sm:py-8">
      <div className="flex items-center justify-between gap-4">
        <h1 className="font-display text-2xl font-bold tracking-tight text-foreground">Agency</h1>
        <CogniMascot size={24} mood="idle" trackCursor={false} />
      </div>
    </div>
  );
}
