"use client";

import { useQuery } from "@tanstack/react-query";

import { Loader2 } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { listWebhooks } from "@/features/integrations/actions/server-fn";
import { WebhooksSection } from "@/features/integrations/components/webhooks-section";
import { McpSettingsSection } from "@/features/mcp/components/mcp-settings-section";

export function ApiKeysSettingsSection() {
  const webhooksQuery = useQuery({
    queryKey: ["integrations", "webhooks"],
    queryFn: () => listWebhooks(),
    staleTime: 30_000,
  });

  return (
    <div className="space-y-12">
      <McpSettingsSection />

      {webhooksQuery.isPending ? (
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <Loader2 className="size-4 animate-spin motion-reduce:animate-none" aria-hidden="true" />
          Loading webhooks…
        </div>
      ) : webhooksQuery.isError || !webhooksQuery.data ? (
        <div className="flex flex-wrap items-center gap-3 text-sm text-muted-foreground">
          <span>Could not load webhooks.</span>
          <Button
            type="button"
            variant="secondary"
            onClick={() => void webhooksQuery.refetch()}
            className="min-h-11 bg-muted px-4 text-sm text-foreground hover:bg-primary/[0.05] sm:min-h-10"
          >
            Try again
          </Button>
        </div>
      ) : (
        <WebhooksSection
          webhooks={webhooksQuery.data.webhooks}
          isOwner={webhooksQuery.data.isOwner}
          embedded
        />
      )}
    </div>
  );
}
