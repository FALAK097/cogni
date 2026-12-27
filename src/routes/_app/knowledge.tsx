import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/_app/knowledge")({
  component: () => (
    <div className="mx-auto max-w-5xl px-5 py-6 sm:px-8 sm:py-8">
      <h1 className="font-display text-2xl font-bold tracking-tight">Sources</h1>
    </div>
  ),
});
