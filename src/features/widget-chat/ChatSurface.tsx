import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
} from "react";
import { Streamdown } from "streamdown";

import { ClientAvatar } from "@/components/brand/client-avatar";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { CsatCard } from "@/features/widget-chat/CsatCard";
import {
  OpenUiCard,
  areaProgram,
  emergencyProgram,
  leadProgram,
  summaryProgram,
  triageProgram,
  type OpenUiCardState,
} from "@/features/widget-chat/openui";
import {
  ChevronDown,
  Loader2,
  Phone,
  RotateCcw,
  Send,
  ThumbsDown,
  ThumbsUp,
  Upload,
  X,
} from "@/components/icons";
import type {
  VisitorCaptureConfig,
  VisitorCustomField,
  WidgetPublicConfig,
} from "@/features/widget/domain";
import { cn } from "@/lib/utils";

type Citation = {
  documentId: string;
  title: string;
  excerpt: string;
  sourceUrl?: string | null;
};

type AttachmentMeta = {
  type?: string;
  documents?: Array<{ fileName: string; description?: string; fileUrl: string }>;
};

type ChatMessage = {
  id: string;
  role: "user" | "assistant";
  body: string;
  origin?: "VISITOR" | "AI" | "TEAM";
  authorName?: string;
  citations?: Citation[];
  feedback?: "positive" | "negative" | null;
  feedbackReason?: string | null;
  showReasons?: boolean;
  streaming?: boolean;
  error?: boolean;
  isWelcome?: boolean;
  attachmentUrl?: string | null;
  attachmentName?: string | null;
};

type HistoryMessage = {
  id: string;
  role: "user" | "assistant";
  origin?: "VISITOR" | "AI" | "TEAM";
  authorType?: "TEAM";
  authorName?: string;
  content: string;
  citations?: Citation[];
  feedback?: "positive" | "negative" | null;
  feedbackReason?: string | null;
  metadata?: AttachmentMeta | null;
};

type SessionVisitor = {
  name?: string | null;
  email?: string | null;
  phone?: string | null;
  leadCapturedAt?: string | null;
};

type SessionHandoff = {
  state: string;
  label: string;
  description?: string;
  assigneeName?: string | null;
} | null;

type SessionResponse = {
  browserSessionId: string;
  token: string | null;
  sessionId: string | null;
  workspaceId: string;
  isNew: boolean;
  enableLeadCapture?: boolean;
  visitor: SessionVisitor | null;
  handoff: SessionHandoff;
  pendingCsat?: { conversationId: string } | null;
  messages: HistoryMessage[];
};

type IntakeValues = {
  name: string;
  email: string;
  phone: string;
  address: string;
  zipCode: string;
  custom: Record<string, string>;
};

const EMPTY_INTAKE: IntakeValues = {
  name: "",
  email: "",
  phone: "",
  address: "",
  zipCode: "",
  custom: {},
};

const STANDARD_FIELDS: {
  key: "name" | "email" | "phone" | "address" | "zipCode";
  label: string;
  type: string;
  autoComplete: string;
}[] = [
  { key: "name", label: "Name", type: "text", autoComplete: "name" },
  { key: "email", label: "Email", type: "email", autoComplete: "email" },
  { key: "phone", label: "Phone", type: "tel", autoComplete: "tel" },
  { key: "address", label: "Address", type: "text", autoComplete: "street-address" },
  { key: "zipCode", label: "ZIP / Postal code", type: "text", autoComplete: "postal-code" },
];

const EMERGENCY_PATTERN =
  /\b(gas leak|smell gas|smoke|fire|sparking|sparks|burst pipe|flooding|flooded|active leak|roof collapse|no heat|no ac|no cooling|no hot water)\b/i;

const QUOTE_PATTERN =
  /\b(quote|estimate|inspection|book|schedule|appointment|callback|call me|pricing|price)\b/i;

const NEGATIVE_REASONS = [
  { id: "inaccurate", label: "Inaccurate" },
  { id: "incomplete", label: "Incomplete" },
  { id: "wrong_tone", label: "Wrong tone" },
  { id: "outdated", label: "Outdated" },
];

function readableInk(hex: string): string {
  const match = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!match) return "#ffffff";
  const value = parseInt(match[1]!, 16);
  const r = (value >> 16) & 255;
  const g = (value >> 8) & 255;
  const b = value & 255;
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance > 0.62 ? "#121a36" : "#ffffff";
}

function prefersReducedMotion(): boolean {
  return (
    typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

function mapHistory(messages: HistoryMessage[]): ChatMessage[] {
  return messages.map((message) => {
    const firstDocument = message.metadata?.documents?.[0];
    const safeUrl =
      firstDocument &&
      typeof firstDocument.fileUrl === "string" &&
      firstDocument.fileUrl.startsWith("/api/files/")
        ? firstDocument.fileUrl
        : null;
    return {
      id: message.id,
      role: message.role,
      body: message.content,
      origin: message.origin ?? (message.role === "user" ? "VISITOR" : "AI"),
      authorName: message.authorName,
      citations: message.citations ?? [],
      feedback: message.feedback ?? null,
      feedbackReason: message.feedbackReason ?? null,
      ...(safeUrl
        ? { attachmentUrl: safeUrl, attachmentName: firstDocument?.fileName ?? "Attachment" }
        : {}),
    };
  });
}

function validateIntake(
  values: IntakeValues,
  capture: VisitorCaptureConfig,
): { ok: true } | { ok: false; error: string } {
  for (const field of STANDARD_FIELDS) {
    const rule = capture.fields[field.key];
    if (!rule?.enabled) continue;
    const value = values[field.key].trim();
    if (rule.required && !value) return { ok: false, error: `${field.label} is required.` };
    if (field.key === "email" && value && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) {
      return { ok: false, error: "Enter a valid email address." };
    }
  }
  for (const field of capture.customFields) {
    const value = (values.custom[field.key] ?? "").trim();
    if (field.required && !value) return { ok: false, error: `${field.label} is required.` };
    if (field.type === "email" && value && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) {
      return { ok: false, error: `Enter a valid email for ${field.label}.` };
    }
  }
  return { ok: true };
}

function readStorage<T>(key: string): T | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

function writeStorage(key: string, value: unknown) {
  if (typeof window === "undefined") return;
  try {
    if (value === null) window.localStorage.removeItem(key);
    else window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Storage may be unavailable in private modes.
  }
}

function IntakeField({
  field,
  value,
  required = false,
  onChange,
}: {
  field: {
    key: string;
    label: string;
    type: string;
    autoComplete?: string;
    placeholder?: string;
    options?: string[];
  };
  value: string;
  required?: boolean;
  onChange: (value: string) => void;
}) {
  const inputId = useId();
  const labelClass = "block text-xs font-medium text-current/65";
  const commonClass =
    "h-11 min-h-11 w-full rounded-xl border-0 bg-white/85 px-3 text-base text-[#121a36] shadow-none placeholder:text-current/35 focus-visible:ring-2 focus-visible:ring-current sm:text-sm md:text-sm";

  if (field.type === "select") {
    return (
      <div className="min-w-0 space-y-1.5">
        <span id={`${inputId}-label`} className={labelClass}>
          {field.label}
        </span>
        <Select
          value={value || null}
          items={(field.options ?? []).map((option) => ({ value: option, label: option }))}
          onValueChange={(next) => {
            if (typeof next === "string") onChange(next);
          }}
        >
          <SelectTrigger
            aria-labelledby={`${inputId}-label`}
            aria-required={required}
            className="h-11 w-full min-w-0 rounded-xl border-0 bg-white/85 px-3 text-base text-[#121a36] shadow-none focus-visible:border-transparent focus-visible:ring-2 focus-visible:ring-current data-placeholder:text-black/45 data-[size=default]:h-11 sm:text-sm"
          >
            <SelectValue placeholder="Select" />
          </SelectTrigger>
          <SelectContent className="rounded-xl bg-white text-[#121a36] ">
            {(field.options ?? []).map((option) => (
              <SelectItem key={option} value={option} className="min-h-11 sm:min-h-9">
                {option}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
    );
  }

  if (field.type === "textarea") {
    return (
      <label htmlFor={inputId} className="block min-w-0 space-y-1.5">
        <span className={labelClass}>{field.label}</span>
        <Textarea
          id={inputId}
          value={value}
          required={required}
          onChange={(event) => onChange(event.target.value)}
          placeholder={field.placeholder}
          rows={2}
          className={cn(commonClass, "min-h-20 resize-none py-2.5")}
        />
      </label>
    );
  }

  return (
    <label htmlFor={inputId} className="block min-w-0 space-y-1.5">
      <span className={labelClass}>{field.label}</span>
      <Input
        id={inputId}
        value={value}
        required={required}
        onChange={(event) => onChange(event.target.value)}
        type={field.type === "phone" ? "tel" : field.type}
        autoComplete={field.autoComplete}
        placeholder={field.placeholder}
        inputMode={field.type === "phone" ? "tel" : undefined}
        className={commonClass}
      />
    </label>
  );
}

export function ChatSurface({
  publicKey,
  config,
  workspaceName,
  preview,
  hostname,
  pageUrl,
  referrer,
  embedded = false,
  className,
}: {
  publicKey: string;
  config: WidgetPublicConfig;
  workspaceName: string;
  preview: boolean;
  hostname: string;
  pageUrl?: string | null;
  referrer?: string | null;
  embedded?: boolean;
  className?: string;
}) {
  const headerInk = useMemo(() => readableInk(config.primaryColor), [config.primaryColor]);
  const capture = config.visitorCaptureConfig;
  const hasIntakeFields = useMemo(
    () =>
      STANDARD_FIELDS.some((field) => capture.fields[field.key]?.enabled) ||
      capture.customFields.length > 0,
    [capture],
  );
  const storageKey = `cogni:widget:${publicKey}:${hostname}`;
  const leadStorageKey = `cogni:lead:${publicKey}:${hostname}`;

  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [booting, setBooting] = useState(true);
  const [bootError, setBootError] = useState<string | null>(null);
  const [streaming, setStreaming] = useState(false);
  const [handoff, setHandoff] = useState<SessionHandoff>(null);
  const [browserSessionId, setBrowserSessionId] = useState<string | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [visitorSessionId, setVisitorSessionId] = useState<string | null>(null);
  const [visitorId, setVisitorId] = useState<string | null>(null);
  const [visitor, setVisitor] = useState<SessionVisitor | null>(null);
  const [captured, setCaptured] = useState(false);
  const [storedLead, setStoredLead] = useState<IntakeValues | null>(null);
  const [pendingLead, setPendingLead] = useState<IntakeValues | null>(null);
  const [intakeOpen, setIntakeOpen] = useState(false);
  const [intakeValues, setIntakeValues] = useState<IntakeValues>(EMPTY_INTAKE);
  const [intakeError, setIntakeError] = useState<string | null>(null);
  const [expandedCitation, setExpandedCitation] = useState<string | null>(null);
  const [activeCard, setActiveCard] = useState<OpenUiCardState | null>(null);
  const [uploading, setUploading] = useState(false);
  const [closed, setClosed] = useState(false);
  const [pendingCsat, setPendingCsat] = useState<{ conversationId: string } | null>(null);
  const [csatSubmittedFor, setCsatSubmittedFor] = useState<string | null>(null);
  const [intakeSubmitting, setIntakeSubmitting] = useState(false);
  const [csatDismissedFor, setCsatDismissedFor] = useState<string | null>(null);
  const [csatRating, setCsatRating] = useState<number | null>(null);
  const [csatComment, setCsatComment] = useState("");
  const [csatSubmitting, setCsatSubmitting] = useState(false);
  const [csatError, setCsatError] = useState<string | null>(null);
  const [csatMessage, setCsatMessage] = useState<string | null>(null);
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const autoScrollRef = useRef(true);
  const capturedRef = useRef(false);
  const intakeOpenRef = useRef(false);
  const intakeRef = useRef<HTMLFormElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const bootedRef = useRef(false);

  const metadata = useMemo(
    () => ({
      pageUrl: pageUrl ?? null,
      referrer: referrer ?? null,
      browser: typeof navigator !== "undefined" ? navigator.userAgent.slice(0, 100) : null,
      deviceType:
        typeof window !== "undefined" ? (window.innerWidth < 768 ? "mobile" : "desktop") : null,
      timezone:
        typeof Intl !== "undefined" ? Intl.DateTimeFormat().resolvedOptions().timeZone : null,
      language: typeof navigator !== "undefined" ? navigator.language.slice(0, 20) : null,
      screenSize:
        typeof window !== "undefined" ? `${window.innerWidth}x${window.innerHeight}` : null,
    }),
    [pageUrl, referrer],
  );

  const startSession = useCallback(
    async (options?: { newChat?: boolean; overrideBrowserId?: string | null }) => {
      setBooting(true);
      setBootError(null);
      try {
        type StoredSession = { browserSessionId?: string; token?: string; visitorId?: string };
        const stored = preview ? null : readStorage<StoredSession>(storageKey);
        // Old keys were shared across hosts. Only the session endpoint can confirm ownership.
        const legacyKey = `cogni:widget:${publicKey}`;
        const legacy =
          !preview && !options?.newChat && !stored && !token
            ? readStorage<StoredSession>(legacyKey)
            : null;
        const migrating =
          typeof legacy?.token === "string" &&
          !!legacy.token &&
          typeof legacy.browserSessionId === "string" &&
          !!legacy.browserSessionId;
        let effectiveVisitorId = stored?.visitorId ?? visitorId ?? crypto.randomUUID();
        const useToken = options?.newChat
          ? null
          : (token ?? stored?.token ?? (migrating ? legacy.token : null) ?? null);
        const existingBrowserId = options?.newChat
          ? null
          : (options?.overrideBrowserId ??
            browserSessionId ??
            stored?.browserSessionId ??
            (migrating ? legacy.browserSessionId : null));
        const requestSession = (credential: string | null) =>
          fetch(`/api/widget/${publicKey}/session`, {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              ...(credential ? { Authorization: `Bearer ${credential}` } : {}),
              ...(hostname ? { "x-widget-hostname": hostname } : {}),
            },
            body: JSON.stringify({
              preview,
              sessionId: credential ? existingBrowserId : null,
              visitorId: credential && migrating ? undefined : effectiveVisitorId,
              hostname,
              metadata: { ...metadata, hostname },
            }),
          });
        let response = await requestSession(useToken);
        if (
          useToken &&
          !preview &&
          (response.status === 401 || (migrating && response.status === 400))
        ) {
          response = await requestSession(null);
        } else if (response.ok && migrating && typeof legacy.visitorId === "string") {
          effectiveVisitorId = legacy.visitorId;
        }
        if (!response.ok) {
          const payload = (await response.json().catch(() => null)) as { error?: string } | null;
          throw new Error(payload?.error ?? "This chat is currently unavailable.");
        }
        const data = (await response.json()) as SessionResponse;
        setVisitorId(effectiveVisitorId);
        setBrowserSessionId(data.browserSessionId);
        setToken(data.token ?? null);
        setVisitorSessionId(data.sessionId ?? null);
        setVisitor(data.visitor ?? null);
        setHandoff(data.handoff ?? null);
        if (!preview) {
          writeStorage(storageKey, {
            browserSessionId: data.browserSessionId,
            token: data.token,
            visitorId: effectiveVisitorId,
          });
        }

        const savedLead = preview ? null : readStorage<IntakeValues>(leadStorageKey);
        if (savedLead && typeof savedLead.name === "string") {
          setStoredLead(savedLead);
          setCaptured(true);
          capturedRef.current = true;
        } else if (data.visitor?.leadCapturedAt) {
          setCaptured(true);
          capturedRef.current = true;
        }

        if (options?.newChat) {
          setMessages([]);
          setPendingLead(null);
          setPendingCsat(null);
          setCsatSubmittedFor(null);
          setCsatDismissedFor(null);
          setCsatRating(null);
          setCsatComment("");
          setCsatSubmitting(false);
          setCsatError(null);
          setCsatMessage(null);
          setIntakeValues(
            savedLead
              ? savedLead
              : {
                  ...EMPTY_INTAKE,
                  name: data.visitor?.name ?? "",
                  email: data.visitor?.email ?? "",
                  phone: data.visitor?.phone ?? "",
                },
          );
          setIntakeOpen(
            !preview &&
              hasIntakeFields &&
              !savedLead &&
              !data.visitor?.leadCapturedAt &&
              capture.triggerMode === "ON_FIRST_CONVO",
          );
          setInput("");
          setIntakeError(null);
          setActiveCard(null);
          return;
        }

        const history = mapHistory(data.messages ?? []);
        setMessages(history);
        setPendingCsat(data.pendingCsat ?? null);
        const prefill: IntakeValues = savedLead
          ? savedLead
          : {
              ...EMPTY_INTAKE,
              name: data.visitor?.name ?? "",
              email: data.visitor?.email ?? "",
              phone: data.visitor?.phone ?? "",
            };
        setIntakeValues(prefill);

        const shouldPrompt =
          !preview &&
          hasIntakeFields &&
          !savedLead &&
          !data.visitor?.leadCapturedAt &&
          history.length === 0 &&
          capture.triggerMode === "ON_FIRST_CONVO";
        setIntakeOpen(shouldPrompt);
      } catch (error) {
        setBootError(
          error instanceof Error ? error.message : "This chat is currently unavailable.",
        );
      } finally {
        setBooting(false);
      }
    },
    [
      browserSessionId,
      capture.triggerMode,
      hasIntakeFields,
      hostname,
      leadStorageKey,
      metadata,
      preview,
      publicKey,
      storageKey,
      token,
      visitorId,
    ],
  );

  useEffect(() => {
    if (bootedRef.current) return;
    bootedRef.current = true;
    void startSession();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    capturedRef.current = captured;
  }, [captured]);

  useEffect(() => {
    intakeOpenRef.current = intakeOpen;
  }, [intakeOpen]);

  const showCsatCard = Boolean(
    pendingCsat &&
    !preview &&
    pendingCsat.conversationId !== csatSubmittedFor &&
    pendingCsat.conversationId !== csatDismissedFor,
  );

  useEffect(() => {
    if (!autoScrollRef.current) return;
    const container = scrollContainerRef.current;
    if (!container) return;
    container.scrollTo({
      top: container.scrollHeight,
      behavior: streaming || prefersReducedMotion() ? "auto" : "smooth",
    });
  }, [messages, streaming, intakeOpen, showCsatCard, activeCard, csatMessage]);

  useEffect(() => {
    if (!intakeOpen) return;
    const timer = window.setTimeout(() => {
      intakeRef.current?.scrollIntoView({
        behavior: prefersReducedMotion() ? "auto" : "smooth",
        block: "nearest",
      });
    }, 60);
    return () => window.clearTimeout(timer);
  }, [intakeOpen]);

  // Non-destructive polling keeps the widget synced with teammate replies and takeover state.
  useEffect(() => {
    if (preview || !visitorSessionId || !token || !browserSessionId) return;
    let cancelled = false;
    const sync = async () => {
      if (cancelled || document.hidden || streaming || uploading || booting) return;
      try {
        const response = await fetch(`/api/widget/${publicKey}/session`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
            ...(hostname ? { "x-widget-hostname": hostname } : {}),
          },
          body: JSON.stringify({
            sessionId: browserSessionId,
            hostname,
            metadata: { ...metadata, hostname },
          }),
        });
        if (!response.ok || cancelled) return;
        const data = (await response.json()) as SessionResponse;
        if (cancelled) return;
        setHandoff(data.handoff ?? null);
        setPendingCsat(data.pendingCsat ?? null);
        if (Array.isArray(data.messages)) {
          const next = mapHistory(data.messages);
          setMessages((previous) => {
            if (next.length === 0 && previous.length > 0) return previous;
            if (previous.length === next.length) {
              const lastPrev = previous[previous.length - 1];
              const lastNext = next[next.length - 1];
              if (
                lastPrev?.id === lastNext?.id &&
                lastPrev?.body === lastNext?.body &&
                (lastPrev?.feedback ?? null) === (lastNext?.feedback ?? null)
              ) {
                return previous;
              }
            }
            return next;
          });
        }
      } catch {
        // Polling failures are silent; the next tick retries.
      }
    };
    const interval = window.setInterval(() => void sync(), 5_000);
    return () => {
      cancelled = true;
      window.clearInterval(interval);
    };
  }, [
    booting,
    browserSessionId,
    hostname,
    metadata,
    preview,
    publicKey,
    streaming,
    token,
    uploading,
    visitorSessionId,
  ]);

  const starts = useMemo(() => {
    const starter = config.starterPrompts ?? [];
    const prompts = starter.length > 0 ? starter : (config.suggestions ?? []);
    return prompts.filter((prompt) => prompt.trim().length > 0).slice(0, 6);
  }, [config.starterPrompts, config.suggestions]);

  const submitLead = useCallback(
    async (
      values: IntakeValues,
      sessionId: string,
      sessionToken: string,
      triggerType: string,
      triggerValue?: string | null,
    ) => {
      try {
        const response = await fetch(`/api/widget/${publicKey}/lead-capture`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${sessionToken}`,
            ...(hostname ? { "x-widget-hostname": hostname } : {}),
          },
          body: JSON.stringify({
            sessionId,
            name: values.name.trim(),
            email: values.email.trim() || null,
            phone: values.phone.trim() || null,
            address: values.address.trim() || null,
            zipCode: values.zipCode.trim() || null,
            customFields: values.custom,
            triggerType,
            triggerValue: triggerValue ?? null,
          }),
        });
        if (!response.ok) return false;
        setCaptured(true);
        capturedRef.current = true;
        setStoredLead(values);
        writeStorage(leadStorageKey, values);
        setPendingLead(null);
        const summaryLines = [
          `Name: ${values.name}`,
          values.email ? `Email: ${values.email}` : "",
          values.phone ? `Phone: ${values.phone}` : "",
          values.zipCode ? `ZIP / Postal code: ${values.zipCode}` : "",
        ].filter(Boolean);
        setActiveCard({
          kind: "summary",
          program: summaryProgram(summaryLines, `Ref ${sessionId.slice(0, 8).toUpperCase()}`),
        });
        return true;
      } catch {
        return false;
      }
    },
    [hostname, leadStorageKey, publicKey],
  );

  const openIntake = useCallback(() => {
    if (!hasIntakeFields) return;
    autoScrollRef.current = true;
    setIntakeValues((previous) => {
      if (previous.name || previous.email || previous.phone) return previous;
      return {
        ...EMPTY_INTAKE,
        name: visitor?.name ?? storedLead?.name ?? "",
        email: visitor?.email ?? storedLead?.email ?? "",
        phone: visitor?.phone ?? storedLead?.phone ?? "",
      };
    });
    setIntakeError(null);
    setIntakeOpen(true);
  }, [hasIntakeFields, storedLead, visitor]);

  async function handleIntakeSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (intakeSubmitting) return;
    const validation = validateIntake(intakeValues, capture);
    if (!validation.ok) {
      setIntakeError(validation.error);
      return;
    }
    setIntakeError(null);
    const values: IntakeValues = {
      ...intakeValues,
      name: intakeValues.name.trim(),
      email: intakeValues.email.trim(),
      phone: intakeValues.phone.trim(),
      address: intakeValues.address.trim(),
      zipCode: intakeValues.zipCode.trim(),
    };

    setIntakeSubmitting(true);
    try {
      if (visitorSessionId && token && !preview) {
        const ok = await submitLead(values, visitorSessionId, token, "form");
        if (!ok) {
          setIntakeError("Could not save your details. Try again.");
          return;
        }
        setIntakeOpen(false);
        return;
      }

      setPendingLead(values);
      setIntakeOpen(false);
    } finally {
      setIntakeSubmitting(false);
    }
  }

  async function sendMessage(rawText: string) {
    const text = rawText.trim();
    if (!text || streaming || booting) return;
    if (!browserSessionId) {
      await startSession();
      return;
    }

    const historyMessages = messages.filter(
      (message) =>
        !message.isWelcome &&
        !message.error &&
        !message.streaming &&
        message.body.trim() &&
        (message.role === "user" || message.role === "assistant"),
    );
    const history = historyMessages.slice(-40).map((message) => ({
      role: message.role,
      content: message.body,
    }));

    const userMessage: ChatMessage = {
      id: crypto.randomUUID(),
      role: "user",
      body: text,
      origin: "VISITOR",
    };
    const tempAssistantId = crypto.randomUUID();
    const assistantPlaceholder: ChatMessage = {
      id: tempAssistantId,
      role: "assistant",
      body: "",
      origin: "AI",
      citations: [],
      streaming: true,
    };

    setMessages((previous) => {
      const base = previous.filter((message) => !message.isWelcome);
      return [...base, userMessage, assistantPlaceholder];
    });
    if (config.openUiEnabled) {
      if (EMERGENCY_PATTERN.test(text)) {
        setActiveCard({
          kind: "emergency",
          program: emergencyProgram(
            "If you smell gas, see sparks, or have active flooding, move to a safe place first. Call now or alert our on-call team.",
            config.emergencyPhone,
          ),
        });
      } else if (QUOTE_PATTERN.test(text)) {
        setActiveCard({ kind: "lead", program: leadProgram() });
      }
    }
    setInput("");
    autoScrollRef.current = true;
    setStreaming(true);

    const leadForChat = pendingLead ?? storedLead;
    const requestToken = token;
    const requestSessionId = browserSessionId;
    let activeAssistantId: string = tempAssistantId;
    let leadAttempted = false;

    try {
      const response = await fetch(`/api/widget/${publicKey}/chat`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(requestToken ? { Authorization: `Bearer ${requestToken}` } : {}),
          ...(hostname ? { "x-widget-hostname": hostname } : {}),
        },
        body: JSON.stringify({
          preview,
          sessionId: requestSessionId,
          interactionId: userMessage.id,
          visitorId,
          message: text,
          history,
          ...(leadForChat && (!captured || pendingLead)
            ? {
                leadInfo: {
                  name: leadForChat.name || null,
                  email: leadForChat.email || null,
                  phone: leadForChat.phone || null,
                },
              }
            : {}),
          hostname,
          metadata: { ...metadata, hostname },
        }),
      });

      if (!response.ok || !response.body) {
        const payload = (await response.json().catch(() => null)) as { error?: string } | null;
        throw new Error(payload?.error ?? "Could not reach the assistant.");
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      let receivedDone = false;

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const parts = buffer.split("\n\n");
        buffer = parts.pop() ?? "";

        for (const part of parts) {
          const line = part.split("\n").find((entry) => entry.startsWith("data:"));
          if (!line) continue;
          const rawJson = line.slice(5).trim();
          if (!rawJson) continue;
          let event: {
            type?: string;
            text?: string;
            message?: string;
            messageId?: string | null;
            citations?: Citation[];
            conversationId?: string;
            sessionId?: string | null;
            sessionToken?: string | null;
            handoff?: boolean;
            state?: string;
          };
          try {
            event = JSON.parse(rawJson) as typeof event;
          } catch {
            continue;
          }

          if (event.type === "meta") {
            if (event.sessionId && event.sessionToken) {
              setVisitorSessionId(event.sessionId);
              setToken(event.sessionToken);
              if (!preview) {
                writeStorage(storageKey, {
                  browserSessionId: requestSessionId,
                  token: event.sessionToken,
                  visitorId,
                });
              }
              if (!preview && pendingLead && !captured && !leadAttempted) {
                leadAttempted = true;
                void submitLead(
                  pendingLead,
                  event.sessionId,
                  event.sessionToken,
                  capture.triggerMode.toLowerCase(),
                );
              }
            }
            if (event.handoff)
              setHandoff({ state: "queued", label: "Connecting you with a teammate" });
          } else if (event.type === "delta" && event.text) {
            const delta = event.text;
            setMessages((previous) =>
              previous.map((message) =>
                message.id === activeAssistantId
                  ? { ...message, body: message.body + delta }
                  : message,
              ),
            );
          } else if (event.type === "handoff") {
            setHandoff(
              (previous) =>
                previous ?? {
                  state: event.state ?? "queued",
                  label: "Connecting you with a teammate",
                },
            );
          } else if (event.type === "done") {
            receivedDone = true;
            const nextMessageId = event.messageId ?? null;
            const citations = event.citations ?? [];
            setMessages((previous) =>
              previous.map((message) => {
                if (message.id !== activeAssistantId) return message;
                return {
                  ...message,
                  id: nextMessageId ?? message.id,
                  body: message.body.trim()
                    ? message.body
                    : "I couldn't generate a reply. Please try asking again.",
                  citations,
                  streaming: false,
                };
              }),
            );
            if (nextMessageId) activeAssistantId = nextMessageId;
            if (capture.triggerMode === "ON_FIRST_CONVO") {
              // Intake already handled before or inline.
            }
          } else if (event.type === "error") {
            receivedDone = true;
            throw new Error(event.message ?? "The assistant could not finish.");
          }
        }
      }

      if (!receivedDone) throw new Error("The connection was interrupted.");

      const nextUserTurns = historyMessages.filter((message) => message.role === "user").length + 1;
      if (!preview && hasIntakeFields && !capturedRef.current && !intakeOpenRef.current) {
        if (
          capture.triggerMode === "AFTER_N_MESSAGES" &&
          nextUserTurns >= capture.messageThreshold
        ) {
          openIntake();
        } else if (capture.triggerMode === "ON_INTENT") {
          const lowered = text.toLowerCase();
          const matched = capture.intentKeywords.find((keyword) =>
            lowered.includes(keyword.toLowerCase()),
          );
          if (matched) openIntake();
        }
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : "Something went wrong.";
      setMessages((previous) => {
        const hasThis = previous.some((entry) => entry.id === activeAssistantId);
        if (!hasThis) return previous;
        return previous.map((entry) =>
          entry.id === activeAssistantId
            ? {
                ...entry,
                streaming: false,
                error: true,
                body: entry.body.trim() ? `${entry.body}\n\n${message}` : message,
              }
            : entry,
        );
      });
    } finally {
      setStreaming(false);
    }
  }

  async function handleFileSelected(file: File | null) {
    if (!file || preview || !visitorSessionId || !token) return;
    setUploading(true);
    try {
      const form = new FormData();
      form.set("file", file);
      form.set("sessionId", visitorSessionId);
      const response = await fetch(`/api/widget/${publicKey}/upload`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          ...(hostname ? { "x-widget-hostname": hostname } : {}),
        },
        body: form,
      });
      const payload = (await response.json().catch(() => null)) as {
        error?: string;
        attachment?: { id: string; filename: string; mimeType: string; url: string };
      } | null;
      if (!response.ok || !payload?.attachment) {
        throw new Error(payload?.error ?? "Could not upload the file.");
      }
      const attachment = payload.attachment;
      setMessages((previous) => [
        ...previous,
        {
          id: `upload-${attachment.id}`,
          role: "user",
          origin: "VISITOR",
          body: `Attached ${attachment.filename}`,
          attachmentUrl: attachment.url,
          attachmentName: attachment.filename,
        },
      ]);
    } catch (error) {
      setMessages((previous) => [
        ...previous,
        {
          id: crypto.randomUUID(),
          role: "assistant",
          origin: "AI",
          body: error instanceof Error ? error.message : "Could not upload the file.",
          error: true,
        },
      ]);
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  }

  async function handleFeedback(
    message: ChatMessage,
    feedback: "positive" | "negative",
    reason?: string,
  ) {
    if (!message.id) return;
    setMessages((previous) =>
      previous.map((entry) =>
        entry.id === message.id
          ? {
              ...entry,
              feedback,
              feedbackReason: feedback === "negative" ? (reason ?? null) : null,
              showReasons: feedback === "negative" && !reason,
            }
          : entry,
      ),
    );
    if (preview || !visitorSessionId || !token || !browserSessionId) return;
    try {
      await fetch(`/api/widget/${publicKey}/feedback`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
          ...(hostname ? { "x-widget-hostname": hostname } : {}),
        },
        body: JSON.stringify({
          sessionId: browserSessionId,
          messageId: message.id,
          feedback,
          reason: feedback === "negative" ? (reason ?? null) : null,
        }),
      });
    } catch {
      // Feedback is best-effort.
    }
  }

  const submitCsat = useCallback(async () => {
    if (!pendingCsat || csatRating === null || csatSubmitting || preview) return;
    if (!visitorSessionId || !token) {
      setCsatError("Could not send feedback.");
      return;
    }
    setCsatSubmitting(true);
    setCsatError(null);
    try {
      const response = await fetch(`/api/widget/${publicKey}/csat`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
          ...(hostname ? { "x-widget-hostname": hostname } : {}),
        },
        body: JSON.stringify({
          sessionId: visitorSessionId,
          conversationId: pendingCsat.conversationId,
          rating: csatRating,
          comment: csatComment.trim() || null,
        }),
      });
      if (!response.ok) {
        const payload = (await response.json().catch(() => null)) as { error?: string } | null;
        throw new Error(payload?.error ?? "Could not send feedback.");
      }
      setCsatSubmittedFor(pendingCsat.conversationId);
      setPendingCsat(null);
      setCsatMessage("Thanks for the feedback.");
    } catch (error) {
      setCsatError(error instanceof Error ? error.message : "Could not send feedback.");
    } finally {
      setCsatSubmitting(false);
    }
  }, [
    csatComment,
    csatRating,
    csatSubmitting,
    hostname,
    pendingCsat,
    preview,
    publicKey,
    token,
    visitorSessionId,
  ]);

  function handleCardAction(event: {
    type: string;
    humanFriendlyMessage?: string;
    params?: Record<string, unknown>;
  }) {
    if (event.type === "cogni:open_intake") {
      if (captured || preview || !hasIntakeFields) {
        void sendMessage("I'd like to share my details for a quote.");
      } else {
        openIntake();
      }
      return;
    }
    if (event.type === "open_url") {
      const url = event.params?.url;
      if (typeof url === "string" && /^(https:|mailto:|tel:)/.test(url)) {
        window.open(url, "_blank", "noopener,noreferrer");
      }
      return;
    }
    if (event.humanFriendlyMessage?.trim()) {
      setActiveCard(null);
      void sendMessage(event.humanFriendlyMessage);
    }
  }

  function handleNewChat() {
    if (streaming || booting) return;
    setHandoff(null);
    setPendingLead(null);
    setActiveCard(null);
    setPendingCsat(null);
    setCsatSubmittedFor(null);
    setCsatDismissedFor(null);
    setCsatRating(null);
    setCsatComment("");
    setCsatSubmitting(false);
    setCsatError(null);
    setCsatMessage(null);
    autoScrollRef.current = true;
    void startSession({ newChat: true });
  }

  function handleClose() {
    setClosed(true);
    if (typeof window !== "undefined" && window.parent !== window) {
      window.parent.postMessage({ type: "cogni:widget:close" }, "*");
    }
  }

  const hasUserMessages = messages.some((message) => message.role === "user");
  const showStarterPrompts = !hasUserMessages && starts.length > 0 && !intakeOpen;
  const showWelcome = !hasUserMessages && messages.length === 0;
  const [isEmbedded, setIsEmbedded] = useState(embedded);

  useEffect(() => {
    if (embedded) {
      setIsEmbedded(true);
      return;
    }
    setIsEmbedded(typeof window !== "undefined" && window.parent !== window);
  }, [embedded]);

  useEffect(() => {
    if (!isEmbedded) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || event.defaultPrevented) return;
      setClosed(true);
      if (typeof window !== "undefined" && window.parent !== window) {
        window.parent.postMessage({ type: "cogni:widget:close" }, "*");
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isEmbedded]);

  if (closed) return null;

  return (
    <div
      className={cn("flex h-full min-h-0 w-full flex-col overflow-hidden", className)}
      style={
        {
          backgroundColor: config.backgroundColor || "#ffffff",
          color: config.textColor || "#121a36",
          fontFamily: `"${config.fontFamily}", ui-sans-serif, system-ui, sans-serif`,
          fontSize: config.fontSize || "14px",
          "--widget-primary": config.primaryColor,
          "--widget-primary-ink": headerInk,
        } as CSSProperties
      }
    >
      <header
        className="flex shrink-0 items-center gap-2 px-3 py-2"
        style={{ backgroundColor: config.primaryColor, color: headerInk }}
      >
        {config.avatarStyle === "LOGO" && config.logoUrl ? (
          <img src={config.logoUrl} alt="" className="size-9 shrink-0 rounded-xl object-cover" />
        ) : (
          <div className="size-9 shrink-0 overflow-hidden rounded-xl bg-white/15">
            <ClientAvatar
              seed={workspaceName || publicKey}
              imageUrl={null}
              alt=""
              size={36}
              variant={config.avatarVariant === "profiles" ? "profiles" : "bauhaus"}
            />
          </div>
        )}
        <div className="min-w-0 flex-1">
          <div className="truncate text-sm font-semibold">{config.agentName}</div>
          {handoff ? (
            <div className="truncate text-[11px] opacity-80">{handoff.label}</div>
          ) : (
            <div className="truncate text-[11px] opacity-70">{workspaceName}</div>
          )}
        </div>
        {config.emergencyPhone ? (
          <a
            href={`tel:${config.emergencyPhone.replace(/[^\d+]/g, "")}`}
            aria-label={`Call ${config.emergencyPhone}`}
            className="flex size-11 shrink-0 items-center justify-center rounded-xl transition-[background-color,transform] duration-150 ease-out hover:bg-white/15 focus-visible:ring-2 focus-visible:ring-current focus-visible:outline-none active:scale-[0.97]"
            style={{ color: headerInk }}
          >
            <Phone className="size-4" aria-hidden="true" />
          </a>
        ) : null}
        {!preview ? (
          <button
            type="button"
            onClick={handleNewChat}
            aria-label="Start a new conversation"
            className="flex size-11 shrink-0 items-center justify-center rounded-xl transition-[background-color,transform] duration-150 ease-out hover:bg-white/15 focus-visible:ring-2 focus-visible:ring-current focus-visible:outline-none active:scale-[0.97] disabled:pointer-events-none disabled:opacity-40"
            style={{ color: headerInk }}
            disabled={streaming || booting}
          >
            <RotateCcw className="size-4" aria-hidden="true" />
          </button>
        ) : null}
        {isEmbedded ? (
          <button
            type="button"
            onClick={handleClose}
            aria-label="Close chat"
            className="flex size-11 shrink-0 items-center justify-center rounded-xl transition-[background-color,transform] duration-150 ease-out hover:bg-white/15 focus-visible:ring-2 focus-visible:ring-current focus-visible:outline-none active:scale-[0.97]"
            style={{ color: headerInk }}
          >
            <X className="size-4" aria-hidden="true" />
          </button>
        ) : null}
      </header>

      <div
        ref={scrollContainerRef}
        onScroll={(event) => {
          const el = event.currentTarget;
          autoScrollRef.current = el.scrollHeight - el.scrollTop - el.clientHeight < 72;
        }}
        role="log"
        aria-live={streaming ? "off" : "polite"}
        aria-busy={streaming || booting}
        aria-label="Conversation"
        className="chat-scrollbar min-h-0 flex-1 space-y-3 overflow-y-auto px-3.5 py-4"
      >
        {booting ? (
          <div className="flex h-full items-center justify-center">
            <output className="flex items-center gap-1.5">
              <span className="sr-only">Loading chat…</span>
              <span
                aria-hidden="true"
                className="size-2 animate-pulse rounded-full bg-current/25"
              />
              <span
                aria-hidden="true"
                className="size-2 animate-pulse rounded-full bg-current/25 [animation-delay:120ms]"
              />
              <span
                aria-hidden="true"
                className="size-2 animate-pulse rounded-full bg-current/25 [animation-delay:240ms]"
              />
            </output>
          </div>
        ) : bootError ? (
          <div role="alert" className="rounded-2xl bg-current/5 px-3.5 py-3 text-sm">
            <p>{bootError}</p>
            <button
              type="button"
              onClick={() => void startSession()}
              className="mt-2 min-h-11 rounded-xl px-3 text-sm font-semibold transition-[opacity,transform] duration-150 ease-out hover:opacity-90 focus-visible:ring-2 focus-visible:ring-current focus-visible:outline-none active:scale-[0.97]"
              style={{ backgroundColor: config.primaryColor, color: headerInk }}
            >
              Try again
            </button>
          </div>
        ) : (
          <>
            {showWelcome ? (
              <div className="flex items-end gap-2">
                <div
                  className="max-w-[85%] rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed"
                  style={{
                    backgroundColor: config.botBubbleColor,
                    color: config.botBubbleTextColor,
                  }}
                >
                  <Streamdown className="widget-chat-md">{config.welcomeMessage}</Streamdown>
                </div>
              </div>
            ) : null}

            {showStarterPrompts && !activeCard && config.openUiEnabled && starts.length > 0 ? (
              <div className="space-y-2.5 pt-1">
                <OpenUiCard
                  card={{ kind: "triage", program: triageProgram(starts) }}
                  onAction={handleCardAction}
                />
                <OpenUiCard
                  card={{ kind: "area", program: areaProgram() }}
                  onAction={handleCardAction}
                />
              </div>
            ) : showStarterPrompts && !activeCard ? (
              <div className="flex flex-wrap gap-2 pt-1">
                {starts.map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    disabled={streaming || booting}
                    onClick={() => void sendMessage(prompt)}
                    className="min-h-11 max-w-full rounded-xl bg-current/[0.055] px-3 py-2 text-left text-[13px] leading-snug transition-[background-color,transform] duration-150 ease-out hover:bg-current/[0.09] focus-visible:ring-2 focus-visible:ring-current focus-visible:outline-none active:scale-[0.97] disabled:pointer-events-none disabled:opacity-50"
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            ) : null}

            {activeCard ? <OpenUiCard card={activeCard} onAction={handleCardAction} /> : null}

            {handoff ? (
              <div className="flex items-center justify-between gap-2 rounded-xl bg-current/[0.055] px-3 py-1.5 text-xs">
                <span className="min-w-0 font-medium">
                  {handoff.assigneeName
                    ? `Connected with ${handoff.assigneeName}`
                    : handoff.label || "Connecting you with a teammate"}
                </span>
                {config.emergencyPhone ? (
                  <a
                    href={`tel:${config.emergencyPhone.replace(/[^\d+]/g, "")}`}
                    className="inline-flex min-h-11 shrink-0 items-center px-1 font-semibold underline underline-offset-2 focus-visible:ring-2 focus-visible:ring-current focus-visible:outline-none sm:min-h-8"
                    style={{ color: config.primaryColor }}
                  >
                    Call
                  </a>
                ) : null}
              </div>
            ) : null}

            {messages.map((message) => (
              <div
                key={message.id}
                className={cn(
                  "flex flex-col",
                  message.role === "user" ? "items-end" : "items-start",
                )}
              >
                {message.role === "user" ? (
                  <div
                    className="max-w-[86%] rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed break-words whitespace-pre-wrap"
                    style={{
                      backgroundColor: config.userBubbleColor,
                      color: config.userBubbleTextColor,
                    }}
                  >
                    {message.attachmentUrl ? (
                      message.attachmentUrl.match(/\.(png|jpe?g|gif|webp)$/i) ? (
                        <img
                          src={message.attachmentUrl}
                          alt={message.attachmentName ?? "Uploaded attachment"}
                          className="mb-1.5 max-h-48 rounded-xl object-cover"
                        />
                      ) : (
                        <a
                          href={message.attachmentUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="mb-1 block underline underline-offset-2"
                        >
                          {message.attachmentName ?? "Attachment"}
                        </a>
                      )
                    ) : null}
                    {message.body}
                  </div>
                ) : (
                  <div className="max-w-[92%] min-w-0">
                    {message.origin === "TEAM" && message.authorName ? (
                      <div className="mb-1 px-1 text-[11px] font-medium opacity-60">
                        {message.authorName}
                      </div>
                    ) : null}
                    <div
                      className={cn(
                        "rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed break-words",
                        message.error && "bg-current/[0.06]",
                      )}
                      style={
                        message.error
                          ? undefined
                          : {
                              backgroundColor: config.botBubbleColor,
                              color: config.botBubbleTextColor,
                            }
                      }
                    >
                      {message.body ? (
                        <Streamdown className="widget-chat-md">{message.body}</Streamdown>
                      ) : message.streaming ? (
                        <output
                          className="inline-flex items-center gap-1 py-0.5"
                          aria-label="Assistant is typing"
                        >
                          <span
                            aria-hidden="true"
                            className="size-1.5 animate-bounce rounded-full bg-current opacity-50"
                          />
                          <span
                            aria-hidden="true"
                            className="size-1.5 animate-bounce rounded-full bg-current opacity-50 [animation-delay:120ms]"
                          />
                          <span
                            aria-hidden="true"
                            className="size-1.5 animate-bounce rounded-full bg-current opacity-50 [animation-delay:240ms]"
                          />
                        </output>
                      ) : null}
                    </div>

                    {message.citations && message.citations.length > 0 ? (
                      <div className="mt-1.5 flex flex-wrap gap-1.5">
                        {message.citations.map((citation) => {
                          const key = `${message.id}:${citation.documentId}`;
                          const expanded = expandedCitation === key;
                          const sourceUrl =
                            typeof citation.sourceUrl === "string" &&
                            /^https?:\/\//i.test(citation.sourceUrl)
                              ? citation.sourceUrl
                              : null;
                          return (
                            <div key={key} className="max-w-full">
                              <button
                                type="button"
                                aria-expanded={expanded}
                                onClick={() =>
                                  setExpandedCitation((previous) => (previous === key ? null : key))
                                }
                                className="inline-flex min-h-11 max-w-full items-center gap-1 rounded-lg bg-current/[0.055] px-2.5 py-1 text-left text-xs font-medium transition-[background-color,transform] duration-150 ease-out hover:bg-current/[0.09] focus-visible:ring-2 focus-visible:ring-current focus-visible:outline-none active:scale-[0.97] sm:min-h-8"
                              >
                                <span className="truncate">{citation.title}</span>
                                <ChevronDown
                                  aria-hidden="true"
                                  className={cn(
                                    "size-3 shrink-0 transition-transform duration-150 ease-out",
                                    expanded && "rotate-180",
                                  )}
                                />
                              </button>
                              {expanded ? (
                                <div className="mt-1 max-w-xs rounded-lg bg-current/[0.045] px-2.5 py-2 text-xs leading-relaxed opacity-85">
                                  <p>{citation.excerpt}</p>
                                  {sourceUrl ? (
                                    <a
                                      href={sourceUrl}
                                      target="_blank"
                                      rel="noreferrer"
                                      className="mt-1 inline-flex min-h-11 items-center underline underline-offset-2 focus-visible:ring-2 focus-visible:ring-current focus-visible:outline-none sm:min-h-8"
                                    >
                                      Open source
                                    </a>
                                  ) : null}
                                </div>
                              ) : null}
                            </div>
                          );
                        })}
                      </div>
                    ) : null}

                    {!preview &&
                    message.origin !== "TEAM" &&
                    !message.streaming &&
                    !message.error &&
                    message.id ? (
                      <div className="mt-1 flex flex-wrap items-center gap-0.5">
                        <button
                          type="button"
                          aria-label="Helpful"
                          aria-pressed={message.feedback === "positive"}
                          onClick={() => void handleFeedback(message, "positive")}
                          className={cn(
                            "flex size-11 items-center justify-center rounded-lg transition-[background-color,color,opacity,transform] duration-150 ease-out hover:bg-current/[0.05] focus-visible:ring-2 focus-visible:ring-current focus-visible:outline-none active:scale-[0.97] sm:size-8",
                            message.feedback === "positive"
                              ? "opacity-100"
                              : "opacity-55 hover:opacity-100",
                          )}
                          style={
                            message.feedback === "positive"
                              ? { color: config.primaryColor }
                              : undefined
                          }
                        >
                          <ThumbsUp className="size-4" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          aria-label="Not helpful"
                          aria-pressed={message.feedback === "negative"}
                          onClick={() => void handleFeedback(message, "negative")}
                          className={cn(
                            "flex size-11 items-center justify-center rounded-lg transition-[background-color,color,opacity,transform] duration-150 ease-out hover:bg-current/[0.05] focus-visible:ring-2 focus-visible:ring-current focus-visible:outline-none active:scale-[0.97] sm:size-8",
                            message.feedback === "negative"
                              ? "opacity-100"
                              : "opacity-55 hover:opacity-100",
                          )}
                          style={
                            message.feedback === "negative"
                              ? { color: config.primaryColor }
                              : undefined
                          }
                        >
                          <ThumbsDown className="size-4" aria-hidden="true" />
                        </button>
                        {message.feedback === "negative" ? (
                          <div className="flex w-full flex-wrap gap-1.5 pl-1 pt-0.5 sm:w-auto">
                            {NEGATIVE_REASONS.map((reason) => {
                              const selected = message.feedbackReason === reason.id;
                              return (
                                <button
                                  key={reason.id}
                                  type="button"
                                  aria-pressed={selected}
                                  onClick={() =>
                                    void handleFeedback(message, "negative", reason.id)
                                  }
                                  className={cn(
                                    "min-h-11 rounded-lg bg-current/[0.055] px-3 text-xs font-medium transition-[background-color,transform] duration-150 ease-out hover:bg-current/[0.09] focus-visible:ring-2 focus-visible:ring-current focus-visible:outline-none active:scale-[0.97] sm:min-h-8 sm:px-2",
                                    selected && "bg-current/[0.09]",
                                  )}
                                  style={selected ? { color: config.primaryColor } : undefined}
                                >
                                  {reason.label}
                                </button>
                              );
                            })}
                          </div>
                        ) : null}
                      </div>
                    ) : null}
                  </div>
                )}
              </div>
            ))}

            {!preview && intakeOpen && hasIntakeFields ? (
              <form
                ref={intakeRef}
                onSubmit={handleIntakeSubmit}
                aria-busy={intakeSubmitting}
                className="space-y-3 rounded-2xl bg-current/[0.045] p-3.5"
                noValidate
              >
                <div className="text-sm font-semibold">Your details</div>
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  {STANDARD_FIELDS.filter((field) => capture.fields[field.key]?.enabled).map(
                    (field) => (
                      <IntakeField
                        key={field.key}
                        field={{
                          key: field.key,
                          label: field.label,
                          type: field.type,
                          autoComplete: field.autoComplete,
                          placeholder: field.key === "phone" ? "+1 555 123 4567" : undefined,
                        }}
                        value={intakeValues[field.key]}
                        required={capture.fields[field.key]?.required ?? false}
                        onChange={(value) =>
                          setIntakeValues((previous) => ({ ...previous, [field.key]: value }))
                        }
                      />
                    ),
                  )}
                  {capture.customFields.map((field: VisitorCustomField) => (
                    <IntakeField
                      key={field.key}
                      field={{
                        key: field.key,
                        label: field.label,
                        type: field.type,
                        placeholder: field.placeholder,
                        options: field.options,
                      }}
                      value={intakeValues.custom[field.key] ?? ""}
                      required={field.required}
                      onChange={(value) =>
                        setIntakeValues((previous) => ({
                          ...previous,
                          custom: { ...previous.custom, [field.key]: value },
                        }))
                      }
                    />
                  ))}
                </div>
                {intakeError ? (
                  <p role="alert" className="text-xs font-medium text-red-700">
                    {intakeError}
                  </p>
                ) : null}
                <div className="flex items-center gap-2">
                  <button
                    type="submit"
                    disabled={intakeSubmitting}
                    className="flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-xl px-4 text-sm font-semibold transition-[opacity,transform] duration-150 ease-out hover:opacity-90 focus-visible:ring-2 focus-visible:ring-current focus-visible:outline-none active:scale-[0.97] disabled:pointer-events-none disabled:opacity-60"
                    style={{ backgroundColor: config.primaryColor, color: headerInk }}
                  >
                    {intakeSubmitting ? (
                      <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                    ) : null}
                    {intakeSubmitting ? "Saving…" : "Continue"}
                  </button>
                  {!Object.values(capture.fields).some((rule) => rule.enabled && rule.required) &&
                  !capture.customFields.some((field) => field.required) ? (
                    <button
                      type="button"
                      disabled={intakeSubmitting}
                      onClick={() => setIntakeOpen(false)}
                      className="min-h-11 rounded-xl px-3 text-sm font-medium opacity-65 transition-[opacity,transform] duration-150 ease-out hover:opacity-100 focus-visible:ring-2 focus-visible:ring-current focus-visible:outline-none active:scale-[0.97] disabled:pointer-events-none disabled:opacity-40"
                    >
                      Skip
                    </button>
                  ) : null}
                </div>
              </form>
            ) : null}

            {showCsatCard && pendingCsat ? (
              <CsatCard
                primaryColor={config.primaryColor}
                inkColor={headerInk}
                rating={csatRating}
                comment={csatComment}
                submitting={csatSubmitting}
                error={csatError}
                onRatingChange={(value) => {
                  setCsatRating(value);
                  setCsatError(null);
                }}
                onCommentChange={setCsatComment}
                onSubmit={() => void submitCsat()}
                onDismiss={() => {
                  setCsatDismissedFor(pendingCsat.conversationId);
                  setPendingCsat(null);
                  setCsatError(null);
                  setCsatRating(null);
                  setCsatComment("");
                }}
              />
            ) : null}
            {csatMessage && !preview ? (
              <output className="block px-1 text-xs font-medium opacity-70">{csatMessage}</output>
            ) : null}
          </>
        )}
      </div>

      <div className="shrink-0 px-3 pb-1 pt-1">
        <div className="flex items-end gap-1.5 rounded-2xl bg-current/[0.055] p-1.5 transition-[box-shadow] duration-150 ease-out focus-within:ring-2 focus-within:ring-current/30">
          {!preview && visitorSessionId && token ? (
            <>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/png,image/jpeg,image/gif,image/webp,application/pdf"
                className="hidden"
                onChange={(event) => void handleFileSelected(event.target.files?.[0] ?? null)}
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={uploading || streaming || booting}
                aria-label={uploading ? "Uploading file" : "Attach a photo or PDF"}
                className="flex size-11 shrink-0 items-center justify-center rounded-xl opacity-65 transition-[background-color,opacity,transform] duration-150 ease-out hover:bg-current/[0.06] hover:opacity-100 focus-visible:ring-2 focus-visible:ring-current focus-visible:outline-none active:scale-[0.97] disabled:pointer-events-none disabled:opacity-30"
              >
                {uploading ? (
                  <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                ) : (
                  <Upload className="size-4" aria-hidden="true" />
                )}
              </button>
            </>
          ) : null}
          <Textarea
            value={input}
            onChange={(event) => setInput(event.target.value)}
            onKeyDown={(event) => {
              if (event.nativeEvent.isComposing || event.keyCode === 229) return;
              if (event.key === "Enter" && !event.shiftKey) {
                event.preventDefault();
                if (!streaming && !booting) void sendMessage(input);
              }
            }}
            placeholder={config.inputPlaceholder || "Ask a question…"}
            rows={1}
            aria-label="Message"
            disabled={booting || Boolean(bootError)}
            className="chat-scrollbar max-h-32 min-h-11 w-auto min-w-0 flex-1 resize-none rounded-xl border-0 bg-transparent px-2.5 py-2.5 text-base text-inherit shadow-none placeholder:text-current/45 focus-visible:ring-0 disabled:opacity-50 sm:text-sm md:text-sm"
          />
          <button
            type="button"
            onClick={() => void sendMessage(input)}
            disabled={streaming || booting || !input.trim()}
            aria-label="Send message"
            className="flex size-11 shrink-0 items-center justify-center rounded-xl transition-[opacity,transform] duration-150 ease-out hover:opacity-90 focus-visible:ring-2 focus-visible:ring-current focus-visible:outline-none active:scale-[0.97] disabled:pointer-events-none disabled:opacity-35"
            style={{ backgroundColor: config.primaryColor, color: headerInk }}
          >
            <Send className="size-4" aria-hidden="true" />
          </button>
        </div>
        <div className="flex min-h-11 items-center justify-between px-1 text-[11px] opacity-60">
          <span>
            {config.showBranding ? (
              <a
                href="https://cogni.morrowoodstudio.dev"
                target="_blank"
                rel="noreferrer"
                className="inline-flex min-h-11 items-center rounded-md px-1 underline-offset-2 hover:underline focus-visible:ring-2 focus-visible:ring-current focus-visible:outline-none"
              >
                Powered by Cogni
              </a>
            ) : null}
          </span>
          {config.privacyPolicyUrl ? (
            <a
              href={config.privacyPolicyUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex min-h-11 items-center rounded-md px-1 underline-offset-2 hover:underline focus-visible:ring-2 focus-visible:ring-current focus-visible:outline-none"
            >
              Privacy
            </a>
          ) : null}
        </div>
      </div>
    </div>
  );
}
