import { createFileRoute } from "@tanstack/react-router";

import { ClientAvatar } from "@/components/brand/client-avatar";

export const Route = createFileRoute("/demo/$slug")({
  component: DemoPreviewPage,
});

function DemoPreviewPage() {
  const { slug } = Route.useParams();

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-paper px-4 text-center">
      <ClientAvatar seed={slug} alt={slug} size={52} variant="bauhaus" className="mx-auto" />
      <h1 className="mt-4 font-display text-2xl font-bold text-pine-chrome">{slug}</h1>
    </div>
  );
}
