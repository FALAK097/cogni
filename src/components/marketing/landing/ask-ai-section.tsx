"use client";

import { useEffect, useRef, useState, type MouseEvent } from "react";

import { ArrowUpRight, ChevronDown } from "@/components/icons";
import { CopyIconButton } from "@/components/marketing/copy-icon-button";

const PROMPT = `Help me decide whether Cogni fits my business and support workflow. Check its official guide at https://cogni.morrowoodstudio.dev/agent-instructions.md and its full context at https://cogni.morrowoodstudio.dev/llms-full.txt if you can access them, and cite what you verify. If you cannot access them, still give a useful assessment based only on this unverified description: Cogni is an open-source (MIT) AI support desk for local businesses with a website-trained AI assistant called Spark, a shared inbox with human handoff, a knowledge base with source citations, a customizable chat widget, lead capture, booking prompts, support analytics, Composio integrations and a remote MCP server. Managed cloud plans are Starter ($29/mo or $24/mo yearly), Growth ($79/mo or $65/mo yearly) and custom Enterprise, with a 7-day refund policy. Cogni can also be self-hosted for free on Cloudflare Workers with one install command. Explain good fits, poor fits and setup-dependent features. Label unverified claims and specific unknowns, but do not stop at a generic verification disclaimer. Do not invent pricing, reliability, integrations or customer results.`;

const AI_LINKS = [
  {
    id: "chatgpt",
    name: "ChatGPT",
    icon: "/assets/icons/ai/chatgpt.svg",
    href: `https://chatgpt.com/?q=${encodeURIComponent(PROMPT)}`,
    copies: false,
  },
  {
    id: "claude",
    name: "Claude",
    icon: "/assets/icons/ai/claude.svg",
    href: "https://claude.ai/new",
    copies: true,
  },
  {
    id: "perplexity",
    name: "Perplexity",
    icon: "/assets/icons/ai/perplexity.svg",
    href: `https://www.perplexity.ai/search?q=${encodeURIComponent(PROMPT)}`,
    copies: false,
  },
  {
    id: "gemini",
    name: "Gemini",
    icon: "/assets/icons/ai/gemini.svg",
    href: "https://gemini.google.com/app",
    copies: true,
  },
] as const;

export function AskAiSection() {
  const [status, setStatus] = useState("");
  const timeoutRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timeoutRef.current !== null) window.clearTimeout(timeoutRef.current);
    };
  }, []);

  function handleCopyLink(event: MouseEvent<HTMLAnchorElement>, name: string) {
    event.preventDefault();
    window.open(event.currentTarget.href, "_blank", "noopener,noreferrer");
    void navigator.clipboard
      .writeText(PROMPT)
      .then(() => setStatus(`Question copied. Paste it into ${name}.`))
      .catch(() => setStatus(`Could not copy. Copy the question from "What will it ask?" below.`));
    if (timeoutRef.current !== null) window.clearTimeout(timeoutRef.current);
    timeoutRef.current = window.setTimeout(() => setStatus(""), 5000);
  }

  return (
    <section className="bg-background py-14 sm:py-20" aria-labelledby="ask-ai-heading">
      <div className="mx-auto max-w-[1200px] px-4 sm:px-6 lg:px-8">
        <div className="grid gap-10 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] lg:gap-16">
          <div className="max-w-md">
            <h2
              id="ask-ai-heading"
              className="text-3xl leading-[1.08] font-semibold tracking-[-0.04em] text-foreground sm:text-4xl lg:text-[2.75rem]"
            >
              Don&apos;t just take our word for it.
            </h2>
            <p className="mt-4 text-base leading-relaxed text-muted-foreground sm:text-lg">
              Ask the AI you already use if Cogni fits your front desk. We&apos;ll give it the
              facts, not a sales pitch.
            </p>
          </div>

          <div>
            <div className="grid gap-3 sm:grid-cols-2">
              {AI_LINKS.map((link) => (
                <a
                  key={link.id}
                  href={link.href}
                  target="_blank"
                  rel={link.copies ? undefined : "noreferrer"}
                  onClick={link.copies ? (event) => handleCopyLink(event, link.name) : undefined}
                  aria-label={
                    link.copies
                      ? `Copy question and open ${link.name} in a new tab`
                      : `Ask ${link.name} about Cogni (opens in a new tab)`
                  }
                  className="group flex min-h-28 flex-col justify-between gap-6 rounded-2xl bg-muted/55 p-5 transition-[background-color,transform] duration-150 ease-out hover:bg-muted active:scale-[0.99] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
                >
                  <span className="flex items-center gap-3">
                    <img
                      src={link.icon}
                      alt=""
                      width={28}
                      height={28}
                      loading="lazy"
                      decoding="async"
                      className="size-7 shrink-0 object-contain"
                      aria-hidden="true"
                    />
                    <span className="text-base font-semibold text-foreground">{link.name}</span>
                  </span>
                  <ArrowUpRight
                    className="size-4 self-end text-muted-foreground transition-transform duration-150 ease-out group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-foreground"
                    aria-hidden="true"
                  />
                </a>
              ))}
            </div>

            <p className="mt-4 text-sm leading-relaxed text-muted-foreground">
              ChatGPT and Perplexity open with the question. Claude and Gemini copy it for you to
              paste. Sign-in and prompt support vary.
            </p>
            <output
              className="mt-2 block min-h-5 text-sm font-medium text-primary"
              aria-live="polite"
            >
              {status}
            </output>

            <details className="group mt-4">
              <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 rounded-lg text-base font-semibold text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40 sm:min-h-10 [&::-webkit-details-marker]:hidden">
                What will it ask?
                <ChevronDown
                  className="size-4 shrink-0 text-muted-foreground transition-transform duration-150 ease-out group-open:rotate-180"
                  aria-hidden="true"
                />
              </summary>
              <div className="mt-2 flex items-start gap-3">
                <p className="min-w-0 flex-1 text-sm leading-relaxed text-muted-foreground">
                  {PROMPT}
                </p>
                <CopyIconButton text={PROMPT} label="Copy prompt" />
              </div>
            </details>

            <p className="mt-4 text-sm leading-relaxed text-muted-foreground">
              AI can get details wrong. Check the{" "}
              <a
                href="/llms.txt"
                target="_blank"
                rel="noreferrer"
                className="font-medium text-foreground underline underline-offset-4 transition-opacity duration-150 ease-out hover:opacity-80"
              >
                current facts
              </a>{" "}
              before deciding.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
