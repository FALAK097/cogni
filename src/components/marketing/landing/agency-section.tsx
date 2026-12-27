import { ClientAvatar } from "@/components/brand/client-avatar";
import { CogniMascot } from "@/components/brand/cogni-mascot";
import { Code, LinkIcon, Send, type Hugeicon } from "@/components/icons";

const AGENCY_STEPS: Array<{ icon: Hugeicon; title: string; body: string }> = [
  {
    icon: LinkIcon,
    title: "Private demo from any URL",
    body: "Paste a prospect's website and add up to three documents. Cogni builds the workspace and a shareable demo link.",
  },
  {
    icon: Send,
    title: "Share it before the first call",
    body: "Prospects open the demo chat with no login and test it on their own services and hours.",
  },
  {
    icon: Code,
    title: "Go live when they say yes",
    body: "Publish the agent, allow their domain, and paste one script tag into their site.",
  },
];

export function AgencySection() {
  return (
    <section
      id="agency"
      className="scroll-mt-20 bg-paper px-4 py-8 sm:px-6 sm:py-12 lg:px-8 lg:py-16"
    >
      <div className="mx-auto grid max-w-[1200px] grid-cols-1 items-center gap-10 overflow-hidden rounded-[2.5rem] bg-pine-chrome px-5 py-10 text-white sm:px-10 sm:py-14 lg:grid-cols-[minmax(0,1fr)_minmax(0,0.95fr)] lg:gap-14 lg:px-14">
        <div className="min-w-0">
          <h2 className="max-w-lg font-display text-3xl leading-[1.04] font-semibold tracking-[-0.035em] text-white sm:text-4xl lg:text-5xl">
            Show them their own site, already answering.
          </h2>
          <p className="mt-5 max-w-lg text-base leading-relaxed text-white/70 sm:text-lg">
            Paste a prospect&apos;s URL before the first call. The demo is built from their real
            services, hours, and service areas. When they say yes, the same workspace goes live.
          </p>

          <div className="mt-8 space-y-5">
            {AGENCY_STEPS.map((step) => {
              const Icon = step.icon;
              return (
                <div key={step.title} className="flex items-start gap-3">
                  <Icon size={18} className="mt-0.5 shrink-0 text-lime" />
                  <div>
                    <p className="text-[15px] font-semibold text-white">{step.title}</p>
                    <p className="mt-0.5 text-sm leading-relaxed text-white/65">{step.body}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="min-w-0 space-y-3" aria-hidden="true">
          <div className="rounded-[1.75rem] bg-background p-4 text-foreground sm:p-5">
            <div className="flex items-center justify-between gap-3">
              <div className="flex min-w-0 items-center gap-2.5">
                <ClientAvatar seed="oakline-heating" alt="" size={32} variant="bauhaus" />
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold">Oakline Heating &amp; Cooling</p>
                  <p className="truncate text-xs text-muted-foreground">Private demo · no login</p>
                </div>
              </div>
              <span className="shrink-0 rounded-full bg-success-muted px-2.5 py-1 text-[11px] font-semibold text-success">
                Demo ready
              </span>
            </div>

            <div className="mt-4 rounded-2xl bg-surface-subtle p-4">
              <p className="ml-auto w-fit max-w-[88%] rounded-2xl rounded-br-md bg-pine-chrome px-3.5 py-2.5 text-sm leading-relaxed text-white">
                My heat pump keeps short cycling. Can someone look at it this week?
              </p>
              <div className="mt-3 flex items-start gap-2">
                <CogniMascot size={20} mood="happy" trackCursor={false} />
                <p className="max-w-[86%] rounded-2xl rounded-tl-md bg-background px-3.5 py-2.5 text-sm leading-relaxed text-foreground">
                  Yes — I have Thursday between 1 and 3 PM open for a heat pump diagnostic. Want me
                  to book it?
                </p>
              </div>
            </div>

            <div className="mt-3 flex items-center gap-2 rounded-full bg-surface-subtle px-4 py-2.5">
              <LinkIcon size={15} className="shrink-0 text-muted-foreground" />
              <span className="truncate font-mono text-xs text-foreground">
                cogni.falakgala.dev/demo/oakline-heating
              </span>
            </div>
          </div>

          <div className="min-w-0 rounded-[1.75rem] bg-white/10 p-4 sm:p-5">
            <div className="flex items-center justify-between gap-3">
              <span className="text-sm font-medium text-white">Live on their site</span>
              <span className="inline-flex items-center gap-1.5 text-xs text-white/65">
                <span className="size-1.5 rounded-full bg-lime" />
                Published
              </span>
            </div>
            <pre className="mt-3 overflow-x-auto font-mono text-[11px] leading-relaxed break-all whitespace-pre-wrap text-white/80 [scrollbar-width:none] sm:text-xs [&::-webkit-scrollbar]:hidden">
              {`<script
  src="https://cogni.falakgala.dev/loader.js"
  data-key="oakline-heating"
  async
></script>`}
            </pre>
          </div>
        </div>
      </div>
    </section>
  );
}
