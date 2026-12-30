"use client";

import { IntegrationsPage } from "@/features/integrations/components/integrations-page";

export function IntegrationsSettingsSection() {
  return (
    <section aria-labelledby="settings-integrations-heading">
      <h2
        id="settings-integrations-heading"
        className="font-display text-base font-semibold tracking-tight text-foreground"
      >
        Integrations
      </h2>
      <IntegrationsPage embedded showHeading={false} handleCallbackResults={false} />
    </section>
  );
}
