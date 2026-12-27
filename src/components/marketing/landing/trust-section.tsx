import { Globe, Key, Lock, ShieldCheck, type Hugeicon } from "@/components/icons";

const TRUST_POINTS: Array<{ icon: Hugeicon; title: string; body: string }> = [
  {
    icon: Globe,
    title: "Cloudflare-hosted",
    body: "Cogni runs as a single native Cloudflare Worker with D1, R2, Queues, Workflows, Vectorize, and Durable Objects close to your visitors.",
  },
  {
    icon: ShieldCheck,
    title: "Tenant-scoped data",
    body: "Every query, vector namespace, file prefix, and integration connection is checked against your verified workspace membership.",
  },
  {
    icon: Lock,
    title: "Locked-down access",
    body: "Google sign-in is limited to approved admin emails and invited client emails when client login is enabled. There is no public sign-up.",
  },
  {
    icon: Key,
    title: "Server-side secrets",
    body: "API keys and integration tokens stay in Worker secrets and never reach the browser.",
  },
];

export function TrustSection() {
  return (
    <section aria-labelledby="trust-heading" className="bg-background py-16 sm:py-24">
      <div className="mx-auto max-w-[1200px] px-4 sm:px-6 lg:px-8">
        <h2
          id="trust-heading"
          className="max-w-2xl font-display text-3xl leading-[1.04] font-semibold tracking-[-0.035em] text-foreground sm:text-4xl lg:text-5xl"
        >
          Private by design, hosted at the edge.
        </h2>
        <div className="mt-10 grid gap-x-8 gap-y-9 sm:grid-cols-2 lg:grid-cols-4">
          {TRUST_POINTS.map((point) => {
            const Icon = point.icon;
            return (
              <div key={point.title}>
                <div className="flex items-center gap-2.5">
                  <Icon size={18} className="shrink-0 text-primary" />
                  <h3 className="font-display text-lg font-semibold tracking-[-0.015em] text-foreground">
                    {point.title}
                  </h3>
                </div>
                <p className="mt-2 text-[15px] leading-relaxed text-muted-foreground">
                  {point.body}
                </p>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
