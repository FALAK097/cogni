import {
  Renderer,
  createLibrary,
  defineComponent,
  useTriggerAction,
  type ActionEvent,
} from "@openuidev/react-lang";
import { useId, useState } from "react";
import { z } from "zod/v4";

import { Phone, Send } from "@/components/icons";
import { Input } from "@/components/ui/input";

const CARD_CLASS = "rounded-2xl bg-current/[0.055] p-3.5";
const ACTION_BUTTON_CLASS =
  "min-h-11 rounded-xl bg-current/[0.07] px-3 text-left text-sm font-medium transition-[background-color,transform] duration-150 ease-out hover:bg-current/[0.12] focus-visible:ring-2 focus-visible:ring-current focus-visible:outline-none active:scale-[0.97]";

function TriageSelectorView({ props }: { props: { title: string; options: string[] } }) {
  const triggerAction = useTriggerAction();
  return (
    <div className={CARD_CLASS}>
      <div className="mb-2.5 text-sm font-semibold">{props.title}</div>
      <div className="flex flex-col gap-2">
        {props.options.map((option: string) => (
          <button
            key={option}
            type="button"
            className={ACTION_BUTTON_CLASS}
            onClick={() => void triggerAction(option)}
          >
            {option}
          </button>
        ))}
      </div>
    </div>
  );
}

const TriageSelector = defineComponent({
  name: "TriageSelector",
  description: "Shows quick-tap problem options so the visitor can start a conversation.",
  props: z.object({
    title: z.string(),
    options: z.array(z.string()).min(1).max(6),
  }),
  component: TriageSelectorView,
});

function EmergencyBannerView({
  props,
}: {
  props: { title: string; guidance: string; phone?: string };
}) {
  const triggerAction = useTriggerAction();
  const hasPhone = typeof props.phone === "string" && props.phone.trim().length > 0;
  return (
    <div className={CARD_CLASS}>
      <div className="text-sm font-semibold text-[#b64a20]">{props.title}</div>
      <p className="mt-1 text-sm leading-relaxed">{props.guidance}</p>
      <div className="mt-3 flex flex-wrap gap-2">
        {hasPhone ? (
          <a
            href={`tel:${props.phone!.replace(/[^\d+]/g, "")}`}
            className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-[#ff8a4c] px-4 text-sm font-semibold text-[#121a36] transition-[opacity,transform] duration-150 ease-out hover:opacity-90 focus-visible:ring-2 focus-visible:ring-current focus-visible:outline-none active:scale-[0.97]"
          >
            <Phone className="size-4" aria-hidden="true" />
            Call now
          </a>
        ) : null}
        <button
          type="button"
          className="min-h-11 rounded-xl bg-current/[0.07] px-4 text-sm font-medium transition-[background-color,transform] duration-150 ease-out hover:bg-current/[0.12] focus-visible:ring-2 focus-visible:ring-current focus-visible:outline-none active:scale-[0.97]"
          onClick={() =>
            void triggerAction(
              "This is an emergency. Please connect me with the on-call team right away.",
            )
          }
        >
          Alert the team
        </button>
      </div>
    </div>
  );
}

const EmergencyBanner = defineComponent({
  name: "EmergencyBanner",
  description: "Urgent emergency banner with one-tap phone call and team alert actions.",
  props: z.object({
    title: z.string(),
    guidance: z.string(),
    phone: z.string().optional(),
  }),
  component: EmergencyBannerView,
});

function ServiceAreaCheckView({ props }: { props: { prompt: string; placeholder?: string } }) {
  const triggerAction = useTriggerAction();
  const inputId = useId();
  const [postalCode, setPostalCode] = useState("");
  const trimmed = postalCode.trim();
  return (
    <form
      className={CARD_CLASS}
      onSubmit={(event) => {
        event.preventDefault();
        if (!trimmed) return;
        void triggerAction(`Do you service postal code ${trimmed}?`);
        setPostalCode("");
      }}
    >
      <label htmlFor={inputId} className="block text-sm font-semibold">
        {props.prompt}
      </label>
      <div className="mt-2.5 flex items-end gap-2">
        <Input
          id={inputId}
          value={postalCode}
          onChange={(event) => setPostalCode(event.target.value)}
          placeholder={props.placeholder ?? "ZIP / Postal code"}
          autoComplete="postal-code"
          className="h-11 min-h-11 w-auto flex-1 rounded-xl border-0 bg-white/85 px-3 text-base text-[#121a36] shadow-none placeholder:text-current/35 focus-visible:ring-2 focus-visible:ring-current sm:text-sm md:text-sm"
        />
        <button
          type="submit"
          disabled={!trimmed}
          aria-label="Check service area"
          className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-current/[0.07] transition-[background-color,transform] duration-150 ease-out hover:bg-current/[0.12] focus-visible:ring-2 focus-visible:ring-current focus-visible:outline-none active:scale-[0.97] disabled:pointer-events-none disabled:opacity-35"
        >
          <Send className="size-4" aria-hidden="true" />
        </button>
      </div>
    </form>
  );
}

const ServiceAreaCheck = defineComponent({
  name: "ServiceAreaCheck",
  description: "Lets a visitor check whether their ZIP or postal code is inside the service area.",
  props: z.object({
    prompt: z.string(),
    placeholder: z.string().optional(),
  }),
  component: ServiceAreaCheckView,
});

function LeadQuoteCardView({
  props,
}: {
  props: { title: string; body: string; actionLabel: string };
}) {
  const triggerAction = useTriggerAction();
  return (
    <div className={CARD_CLASS}>
      <div className="text-sm font-semibold">{props.title}</div>
      <p className="mt-1 text-sm leading-relaxed">{props.body}</p>
      <button
        type="button"
        className="mt-3 inline-flex min-h-11 items-center rounded-xl px-4 text-sm font-semibold transition-[opacity,transform] duration-150 ease-out hover:opacity-90 focus-visible:ring-2 focus-visible:ring-current focus-visible:outline-none active:scale-[0.97]"
        style={{ backgroundColor: "var(--widget-primary)", color: "var(--widget-primary-ink)" }}
        onClick={() =>
          void triggerAction(props.actionLabel, undefined, {
            type: "cogni:open_intake",
            params: {},
          })
        }
      >
        {props.actionLabel}
      </button>
    </div>
  );
}

const LeadQuoteCard = defineComponent({
  name: "LeadQuoteCard",
  description: "Prompts the visitor to share contact details for a quote or callback.",
  props: z.object({
    title: z.string(),
    body: z.string(),
    actionLabel: z.string(),
  }),
  component: LeadQuoteCardView,
});

function BookingSlotPickerView({ props }: { props: { title: string; slots: string[] } }) {
  const triggerAction = useTriggerAction();
  return (
    <div className={CARD_CLASS}>
      <div className="mb-2.5 text-sm font-semibold">{props.title}</div>
      <div className="grid grid-cols-2 gap-2">
        {props.slots.map((slot: string) => (
          <button
            key={slot}
            type="button"
            className={ACTION_BUTTON_CLASS}
            onClick={() => void triggerAction(`I'd like to book ${slot}.`)}
          >
            {slot}
          </button>
        ))}
      </div>
    </div>
  );
}

const BookingSlotPicker = defineComponent({
  name: "BookingSlotPicker",
  description: "Shows available appointment windows and lets the visitor pick one.",
  props: z.object({
    title: z.string(),
    slots: z.array(z.string()).min(1).max(8),
  }),
  component: BookingSlotPickerView,
});

function ServiceSummaryCardView({
  props,
}: {
  props: { title: string; lines: string[]; confirmation?: string };
}) {
  return (
    <div className={CARD_CLASS}>
      <div className="text-sm font-semibold">{props.title}</div>
      <ul className="mt-2 space-y-1.5">
        {props.lines.map((line: string) => (
          <li key={line} className="text-sm leading-relaxed break-words">
            {line}
          </li>
        ))}
      </ul>
      {props.confirmation ? (
        <div className="mt-2.5 font-mono text-[11px] opacity-70">{props.confirmation}</div>
      ) : null}
    </div>
  );
}

const ServiceSummaryCard = defineComponent({
  name: "ServiceSummaryCard",
  description: "Confirms a captured request or booking with a short verified summary.",
  props: z.object({
    title: z.string(),
    lines: z.array(z.string()).min(1).max(8),
    confirmation: z.string().optional(),
  }),
  component: ServiceSummaryCardView,
});

const components = [
  TriageSelector,
  EmergencyBanner,
  ServiceAreaCheck,
  LeadQuoteCard,
  BookingSlotPicker,
  ServiceSummaryCard,
];

function libraryFor(root: string) {
  return createLibrary({ components, root });
}

export const openUiLibraries = {
  triage: libraryFor("TriageSelector"),
  emergency: libraryFor("EmergencyBanner"),
  area: libraryFor("ServiceAreaCheck"),
  lead: libraryFor("LeadQuoteCard"),
  booking: libraryFor("BookingSlotPicker"),
  summary: libraryFor("ServiceSummaryCard"),
} as const;

export type OpenUiKind = keyof typeof openUiLibraries;

export type OpenUiCardState = {
  kind: OpenUiKind;
  program: string;
};

function str(value: string) {
  return JSON.stringify(value);
}

export function triageProgram(prompts: string[]): string {
  return `root = TriageSelector("How can we help?", [${prompts.map(str).join(", ")}])`;
}

export function emergencyProgram(guidance: string, phone: string | null): string {
  return phone
    ? `root = EmergencyBanner("Urgent help", ${str(guidance)}, ${str(phone)})`
    : `root = EmergencyBanner("Urgent help", ${str(guidance)})`;
}

export function areaProgram(): string {
  return `root = ServiceAreaCheck("Check if we service your area", "ZIP / Postal code")`;
}

export function leadProgram(): string {
  return `root = LeadQuoteCard("Request a quote or callback", "Share a few details and the team will follow up with next steps.", "Share details")`;
}

export function summaryProgram(lines: string[], confirmation?: string): string {
  return `root = ServiceSummaryCard("Request received", [${lines.map(str).join(", ")}]${confirmation ? `, ${str(confirmation)}` : ""})`;
}

export function OpenUiCard({
  card,
  onAction,
}: {
  card: OpenUiCardState;
  onAction: (event: ActionEvent) => void;
}) {
  const library = openUiLibraries[card.kind];
  return <Renderer response={card.program} library={library} onAction={onAction} />;
}
