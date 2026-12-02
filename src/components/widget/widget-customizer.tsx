"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { Eye } from "@/components/icons";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/components/ui/use-toast";
import type { DashboardWidgetConfig } from "@/hooks/query";
import { useWidgetConfig, useSaveWidgetConfig, usePublishWidgetConfig } from "@/hooks/query";
import { isValidDomain, sanitizeDomain } from "@/lib/domain-validation";
import { normalizeFontFamily, normalizeFontSize, normalizeLogoUrl } from "@/features/widget/domain";
import { WIDGET_PREVIEW_RESPONSE_TIMEOUT_MS } from "@/features/widget/agent-timeouts";
import { getWidgetSettingsLoadState } from "@/features/widget/widget-settings-state";
import { WidgetKnowledgeManager } from "@/components/workspace/widget-knowledge-manager";
import { cn } from "@/lib/utils";
import { APP_PAGES, AGENT_TABS, agentHref, type AgentTab } from "@/features/navigation/app-routes";
import { getAgentPublicationReadiness } from "@/features/widget/agent-readiness";
import { useAgentTestCases } from "@/hooks/query/use-widget";

import { toSavePayload, type WidgetCustomizerConfig } from "./widget-settings-payload";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

import { useAgentPublishCheck } from "./use-agent-publish-check";
import { isPreviewEvidence, WidgetPreviewPanel } from "./widget-preview-panel";
import { WidgetTestPanel, type WidgetPreviewEvidence } from "./widget-test-panel";
import {
  APPEARANCE_DEFAULTS,
  getAppearanceDefaults,
  WidgetAgentPanel,
  WidgetAppearancePanel,
  WidgetBehaviourPanel,
  WidgetConversationStarterPanel,
  WidgetInstallationPanel,
  WidgetVersionHistory,
  WidgetSuggestedQuestionsPanel,
  type AppearanceConfig,
} from "./widget-settings-panels";

const NAV_ITEMS: {
  id: AgentTab;
  label: string;
}[] = [
  { id: "build", label: "Setup" },
  { id: "test", label: "Test" },
  { id: "deploy", label: "Install" },
];

const WIDGET_CARD_CLASS = "bg-transparent";

const WIDGET_SETTINGS_CARD_CLASS = `${WIDGET_CARD_CLASS} overflow-hidden`;

function isRejectedPublishCheck(error: unknown) {
  if (!(error instanceof Error)) return false;
  return (
    error.message.includes("before publishing") ||
    error.message.includes("after comparison") ||
    error.message.includes("current saved suite")
  );
}

async function waitForPreviewWidget(
  prompt: string,
  binding?: { runId: string; caseId: string },
): Promise<WidgetPreviewEvidence | null> {
  for (let attempt = 0; attempt < 50; attempt += 1) {
    const sendPreviewMessage = window.Widget?.sendPreviewMessage;
    if (sendPreviewMessage) {
      return new Promise((resolve) => {
        let resolved = false;
        let sendFinished = false;
        let sendSucceeded = false;
        let receivedEvidence: WidgetPreviewEvidence | null = null;
        let timeoutId: number | null = null;

        const finish = (evidence: WidgetPreviewEvidence | null) => {
          if (resolved) return;
          resolved = true;
          window.removeEventListener("cogni:widget-preview-evidence", onEvidence);
          if (timeoutId !== null) window.clearTimeout(timeoutId);
          resolve(evidence);
        };
        const finishWhenReady = () => {
          if (!sendFinished) return;
          if (!sendSucceeded || receivedEvidence) finish(receivedEvidence);
        };
        const onEvidence = (event: Event) => {
          const detail = (event as CustomEvent<unknown>).detail;
          if (
            !isPreviewEvidence(detail) ||
            detail.prompt !== prompt ||
            (binding && (detail.runId !== binding.runId || detail.caseId !== binding.caseId))
          ) {
            return;
          }
          receivedEvidence = detail;
          finishWhenReady();
        };

        window.addEventListener("cogni:widget-preview-evidence", onEvidence);
        timeoutId = window.setTimeout(() => finish(null), WIDGET_PREVIEW_RESPONSE_TIMEOUT_MS);
        void sendPreviewMessage(prompt, binding?.runId, binding?.caseId).then(
          (sent) => {
            sendFinished = true;
            sendSucceeded = sent;
            finishWhenReady();
          },
          () => {
            sendFinished = true;
            finishWhenReady();
          },
        );
      });
    }
    await new Promise<void>((resolve) => window.setTimeout(resolve, 100));
  }
  return null;
}

function mergeWidgetConfig(
  server: DashboardWidgetConfig,
  overrides: Partial<WidgetCustomizerConfig>,
  workspaceId: string,
): WidgetCustomizerConfig {
  const merged = {
    ...server,
    workspaceId,
    ...overrides,
  };

  return {
    ...merged,
    logoUrl: normalizeLogoUrl(merged.logoUrl) ?? null,
    secondaryTextColor: overrides.secondaryTextColor ?? server.botBubbleTextColor,
    linkColor: overrides.linkColor ?? merged.primaryColor,
    borderColor: merged.borderColor || APPEARANCE_DEFAULTS.borderColor,
    fontFamily: normalizeFontFamily(merged.fontFamily || APPEARANCE_DEFAULTS.fontFamily),
    fontSize: normalizeFontSize(merged.fontSize || APPEARANCE_DEFAULTS.fontSize),
  };
}

function valuesEqual(a: unknown, b: unknown) {
  return JSON.stringify(a) === JSON.stringify(b);
}

function getPendingConfigOverrides(
  current: Partial<WidgetCustomizerConfig>,
  saved: Partial<WidgetCustomizerConfig>,
): Partial<WidgetCustomizerConfig> {
  const next: Partial<WidgetCustomizerConfig> = {};

  for (const key of Object.keys(current) as (keyof WidgetCustomizerConfig)[]) {
    const savedValue = saved[key];
    const currentValue = current[key];

    if (savedValue === undefined || !valuesEqual(currentValue, savedValue)) {
      setConfigOverride(next, key, currentValue);
    }
  }

  return next;
}

function setConfigOverride<K extends keyof WidgetCustomizerConfig>(
  target: Partial<WidgetCustomizerConfig>,
  key: K,
  value: WidgetCustomizerConfig[K] | undefined,
) {
  target[key] = value;
}

export function WidgetCustomizerSkeleton() {
  return (
    <output
      aria-busy="true"
      aria-label="Loading Agent setup"
      className="flex h-full min-h-0 w-full flex-col overflow-hidden bg-background"
    >
      <div
        aria-hidden="true"
        className="flex shrink-0 flex-wrap items-center gap-2 border-b border-border px-4 py-3 sm:px-6"
      >
        <Skeleton className="h-7 w-16 rounded" />
        <Skeleton className="h-9 w-24 rounded-lg lg:hidden" />
        <span className="ml-auto flex items-center gap-3">
          <Skeleton className="h-4 w-20 rounded" />
          <Skeleton className="h-9 w-28 rounded-full" />
        </span>
      </div>

      <div className="flex min-h-0 min-w-0 flex-1 flex-col lg:flex-row">
        <div
          aria-hidden="true"
          className={cn(
            WIDGET_SETTINGS_CARD_CLASS,
            "flex h-full min-h-0 min-w-0 flex-1 flex-col overflow-hidden lg:border-r lg:border-border",
          )}
        >
          <div
            aria-hidden="true"
            className="flex h-12 shrink-0 items-center gap-3 border-b border-border px-4 sm:px-6"
          >
            <Skeleton className="h-6 w-14 rounded-md" />
            <Skeleton className="h-6 w-12 rounded-md" />
            <Skeleton className="h-6 w-14 rounded-md" />
          </div>
          <div aria-hidden="true" className="min-h-0 flex-1 overflow-y-auto px-4 py-6 sm:px-6">
            <Skeleton className="h-5 w-24 rounded" />
            <div className="mt-6 space-y-5">
              {Array.from({ length: 5 }).map((_, index) => (
                <Skeleton key={index} className="h-12 w-full rounded-lg" />
              ))}
            </div>
          </div>
        </div>

        <div
          aria-hidden="true"
          className={cn(
            WIDGET_CARD_CLASS,
            "hidden h-[360px] min-h-0 w-full shrink-0 flex-col overflow-hidden sm:h-[420px] lg:flex lg:h-full lg:w-[380px] xl:w-[420px]",
          )}
        >
          <div
            aria-hidden="true"
            className="flex h-12 shrink-0 items-center gap-2 border-b border-border px-4"
          >
            <Skeleton className="h-7 w-28 rounded-full" />
            <Skeleton className="ml-auto h-4 w-14 rounded" />
            <Skeleton className="h-7 w-14 rounded-md" />
          </div>
          <div className="flex min-h-0 flex-1 overflow-hidden bg-muted/30 p-4">
            <Skeleton className="h-full min-h-0 w-full rounded-2xl" />
          </div>
        </div>
      </div>
    </output>
  );
}

export function WidgetCustomizer({
  workspaceId,
  canManage,
}: {
  workspaceId?: string | null;
  canManage: boolean;
}) {
  const activeWorkspaceId = workspaceId || "";
  const { toast } = useToast();
  const [activeTab, setActiveTab] = useState<AgentTab>("build");
  const [showMobilePreview, setShowMobilePreview] = useState(false);
  const [previewEvidence, setPreviewEvidence] = useState<WidgetPreviewEvidence | null>(null);
  const [sendingTestPrompt, setSendingTestPrompt] = useState<string | null>(null);
  const [previewTestFailed, setPreviewTestFailed] = useState(false);
  const [lastPreviewPrompt, setLastPreviewPrompt] = useState<string | null>(null);
  const mobileTestResultRef = useRef<HTMLElement | null>(null);
  const [copied, setCopied] = useState(false);
  const [publicationError, setPublicationError] = useState<string | null>(null);
  const [publishCheckId, setPublishCheckId] = useState<string | null>(null);
  const [pendingSectionId, setPendingSectionId] = useState<string | null>(null);
  const [domainInput, setDomainInput] = useState("");
  const [configOverrides, setConfigOverrides] = useState<Partial<WidgetCustomizerConfig>>({});
  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isSavingRef = useRef(false);
  const pendingSaveRef = useRef(false);
  const savedOverridesRef = useRef<Partial<WidgetCustomizerConfig>>({});
  const configOverridesRef = useRef(configOverrides);
  const widgetConfigRef = useRef<DashboardWidgetConfig | undefined>(undefined);
  const draftEditGenerationRef = useRef(0);

  useEffect(() => {
    configOverridesRef.current = configOverrides;
  }, [configOverrides]);

  useEffect(() => {
    const syncTabFromHash = () => {
      const hash = window.location.hash.replace(/^#/, "");
      if (AGENT_TABS.includes(hash as AgentTab)) {
        setPendingSectionId(null);
        setActiveTab(hash as AgentTab);
      } else if (hash === "knowledge") {
        setActiveTab("build");
        setPendingSectionId("knowledge");
      } else if (hash === "saved-tests-heading") {
        setActiveTab("test");
        setPendingSectionId("saved-tests-heading");
      }
    };
    syncTabFromHash();
    window.addEventListener("hashchange", syncTabFromHash);
    return () => window.removeEventListener("hashchange", syncTabFromHash);
  }, []);

  const widgetConfigQuery = useWidgetConfig(activeWorkspaceId);
  const testCasesQuery = useAgentTestCases();
  const { data: widgetConfigData, isLoading } = widgetConfigQuery;

  useEffect(() => {
    if (!pendingSectionId || isLoading) return;

    const scrollToSection = () => {
      const target = document.getElementById(pendingSectionId);
      if (!target) return false;
      target.scrollIntoView({ block: "start" });
      setPendingSectionId(null);
      return true;
    };

    if (scrollToSection()) return;
    const observer = new MutationObserver(() => {
      if (scrollToSection()) observer.disconnect();
    });
    observer.observe(document.body, { childList: true, subtree: true });
    return () => observer.disconnect();
  }, [activeTab, isLoading, pendingSectionId]);

  const saveWidgetConfigMutation = useSaveWidgetConfig();
  const publishWidgetConfigMutation = usePublishWidgetConfig();
  const saveWidgetConfig = saveWidgetConfigMutation.mutateAsync;
  const publishWidgetMutateAsync = publishWidgetConfigMutation.mutateAsync;
  const publication = widgetConfigData?.publication;
  const hasLocalDraftChanges = Object.keys(configOverrides).length > 0;
  const isSavingDraft = saveWidgetConfigMutation.isPending || hasLocalDraftChanges;
  const draftStatus = saveWidgetConfigMutation.isPending
    ? "Saving…"
    : saveWidgetConfigMutation.isError
      ? "Save failed"
      : hasLocalDraftChanges
        ? "Unsaved"
        : publication?.current
          ? publication.hasUnpublishedChanges
            ? `v${publication.current.version} · Draft`
            : `v${publication.current.version} · Live`
          : "Not published";
  const savedTestCases = useMemo(
    () => testCasesQuery.data?.cases ?? [],
    [testCasesQuery.data?.cases],
  );
  const testCasesCount = savedTestCases.length;
  const requiresPublishCheck = !testCasesQuery.isSuccess || testCasesCount > 0;
  const canPublishChanges =
    canManage &&
    (!requiresPublishCheck || Boolean(publishCheckId)) &&
    Boolean(publication?.hasUnpublishedChanges) &&
    !isSavingDraft &&
    !publishWidgetConfigMutation.isPending;

  const tryPreviewPrompt = useCallback(
    (
      prompt: string,
      binding?: { runId: string; caseId: string },
      options?: { openMobilePreview?: boolean },
    ) => {
      const shouldOpenMobilePreview = options?.openMobilePreview ?? true;
      setPreviewEvidence(null);
      setPreviewTestFailed(false);
      setLastPreviewPrompt(prompt);
      setSendingTestPrompt(prompt);
      if (shouldOpenMobilePreview) {
        setShowMobilePreview(true);
      }
      return waitForPreviewWidget(prompt, binding)
        .then((evidence) => {
          setPreviewTestFailed(evidence === null);
          if (shouldOpenMobilePreview && window.matchMedia("(max-width: 1023px)").matches) {
            window.requestAnimationFrame(() =>
              mobileTestResultRef.current?.focus({ preventScroll: true }),
            );
          }
          return evidence;
        })
        .finally(() => setSendingTestPrompt(null));
    },
    [],
  );

  const resetPreview = useCallback(async () => {
    setPreviewEvidence(null);
    setPreviewTestFailed(false);
    setLastPreviewPrompt(null);
    try {
      return Boolean(await window.Widget?.resetPreview?.());
    } catch {
      return false;
    }
  }, []);

  const publishChanges = useCallback(
    async (restoreVersion?: number, explicitPublishCheckId?: string) => {
      if (!activeWorkspaceId) return;
      setPublicationError(null);
      const checkIdToUse = explicitPublishCheckId ?? publishCheckId;
      try {
        await publishWidgetMutateAsync({
          workspaceId: activeWorkspaceId,
          ...(restoreVersion ? { restoreVersion } : {}),
          ...(!restoreVersion && checkIdToUse ? { publishCheckId: checkIdToUse } : {}),
        });
        if (!restoreVersion) setPublishCheckId(null);
      } catch (error: unknown) {
        if (!restoreVersion && checkIdToUse && isRejectedPublishCheck(error)) {
          setPublishCheckId(null);
        }
        setPublicationError(
          error instanceof Error ? error.message : "Couldn't publish these agent changes.",
        );
      }
    },
    [activeWorkspaceId, publishCheckId, publishWidgetMutateAsync],
  );

  const getDraftEditGeneration = useCallback(() => draftEditGenerationRef.current, []);

  const publishCheck = useAgentPublishCheck({
    canManage,
    savedCases: savedTestCases,
    tryPreviewPrompt,
    resetPreview,
    onPublishCheckComplete: setPublishCheckId,
    onPublishedReady: async (checkId) => {
      await publishChanges(undefined, checkId);
    },
    onVerifyFailed: () => {
      setActiveTab("test");
      setShowMobilePreview(false);
    },
    getDraftEditGeneration,
    isIndividualPromptPending: sendingTestPrompt !== null,
  });

  useEffect(() => {
    widgetConfigRef.current = widgetConfigData;
  }, [widgetConfigData]);

  const isReady = Boolean(activeWorkspaceId) && Boolean(widgetConfigData) && !isLoading;

  const config = useMemo(() => {
    if (!isReady || !widgetConfigData) return null;
    return mergeWidgetConfig(widgetConfigData, configOverrides, activeWorkspaceId);
  }, [activeWorkspaceId, configOverrides, isReady, widgetConfigData]);

  const updateConfig = useCallback(
    <Key extends keyof WidgetCustomizerConfig>(key: Key, value: WidgetCustomizerConfig[Key]) => {
      if (!canManage) return;
      const next = { ...configOverridesRef.current, [key]: value };
      draftEditGenerationRef.current += 1;
      setPublishCheckId(null);
      configOverridesRef.current = next;
      setConfigOverrides(next);
    },
    [canManage],
  );

  const updateConfigBatch = useCallback(
    (updates: Partial<WidgetCustomizerConfig>) => {
      if (!canManage) return;
      const next = { ...configOverridesRef.current, ...updates };
      draftEditGenerationRef.current += 1;
      setPublishCheckId(null);
      configOverridesRef.current = next;
      setConfigOverrides(next);
    },
    [canManage],
  );

  const handleTabChange = (value: string | number) => {
    if (typeof value !== "string" || !AGENT_TABS.includes(value as AgentTab)) return;
    setActiveTab(value as AgentTab);
    if (window.location.hash.replace(/^#/, "") !== value) {
      window.history.replaceState(null, "", agentHref(value));
    }
  };

  const handleArrayChange = (
    key: "suggestions" | "previewMessages" | "leadCaptureKeywords",
    value: string,
  ) => {
    updateConfig(key, value.split("\n"));
  };

  const handleBehaviourUpdate = (
    key:
      | "inputPlaceholder"
      | "autoShowPreviewDelay"
      | "hideSuggestionsOnInteract"
      | "enableLeadCapture"
      | "leadCaptureMinutesThreshold"
      | "leadCaptureMessageThreshold"
      | "enableBrochure"
      | "brochureSuggestionText"
      | "privacyPolicyUrl",
    value: string | number | boolean,
  ) => {
    updateConfig(key, value as WidgetCustomizerConfig[typeof key]);
  };

  const buildSavePayload = useCallback(() => {
    const savedConfig = widgetConfigRef.current;
    if (!savedConfig) return {};
    const merged = mergeWidgetConfig(savedConfig, configOverridesRef.current, activeWorkspaceId);
    return toSavePayload(merged);
  }, [activeWorkspaceId]);

  const persistConfigRef = useRef<(options?: { silent?: boolean }) => void>(() => {});

  const persistConfig = useCallback(
    (options?: { silent?: boolean }) => {
      if (!canManage) return;
      if (!activeWorkspaceId || !widgetConfigData) {
        if (!activeWorkspaceId && !options?.silent) {
          toast({
            title: "Error",
            description: "Workspace ID is required to save configuration.",
            variant: "destructive",
          });
        }
        return;
      }

      if (isSavingRef.current) {
        pendingSaveRef.current = true;
        return;
      }

      const submittedOverrides = { ...configOverridesRef.current };
      savedOverridesRef.current = submittedOverrides;
      isSavingRef.current = true;

      void saveWidgetConfig({
        workspaceId: activeWorkspaceId,
        body: buildSavePayload(),
      }).then(
        (savedConfig) => {
          widgetConfigRef.current = savedConfig;
          isSavingRef.current = false;
          const pendingOverrides = getPendingConfigOverrides(
            configOverridesRef.current,
            submittedOverrides,
          );
          configOverridesRef.current = pendingOverrides;
          if (Object.keys(pendingOverrides).length === 0) {
            savedOverridesRef.current = {};
          }
          setConfigOverrides(pendingOverrides);
          if (pendingSaveRef.current) {
            pendingSaveRef.current = false;
            persistConfigRef.current({ silent: true });
          }
          if (!options?.silent) {
            toast({
              title: "Configuration saved",
              description: "Your widget configuration has been saved.",
            });
          }
        },
        (error: unknown) => {
          isSavingRef.current = false;
          pendingSaveRef.current = false;
          savedOverridesRef.current = {};
          if (!options?.silent) {
            toast({
              title: "Error saving configuration",
              description:
                error instanceof Error
                  ? error.message
                  : "Failed to save configuration. Please try again.",
              variant: "destructive",
            });
          }
        },
      );
    },
    [activeWorkspaceId, buildSavePayload, canManage, saveWidgetConfig, toast, widgetConfigData],
  );

  useEffect(() => {
    persistConfigRef.current = persistConfig;
  }, [persistConfig]);

  useEffect(() => {
    if (!isReady) return;
    if (Object.keys(configOverrides).length === 0) return;

    if (saveTimerRef.current) {
      clearTimeout(saveTimerRef.current);
    }

    saveTimerRef.current = setTimeout(() => {
      saveTimerRef.current = null;
      persistConfig({ silent: true });
    }, 800);

    return () => {
      if (saveTimerRef.current) {
        clearTimeout(saveTimerRef.current);
        saveTimerRef.current = null;
      }
    };
  }, [configOverrides, isReady, persistConfig]);

  useEffect(
    () => () => {
      if (saveTimerRef.current) {
        clearTimeout(saveTimerRef.current);
        saveTimerRef.current = null;
      }

      if (valuesEqual(configOverridesRef.current, savedOverridesRef.current)) return;
      if (isSavingRef.current) {
        pendingSaveRef.current = true;
        return;
      }
      persistConfigRef.current({ silent: true });
    },
    [],
  );

  const handleResetAppearance = () => {
    if (!canManage) return;
    const defaults = getAppearanceDefaults();
    const next = {
      ...configOverridesRef.current,
      ...defaults,
      userBubbleTextColor: APPEARANCE_DEFAULTS.userBubbleTextColor,
      headerGradientTo: defaults.headerGradientFrom,
    };
    configOverridesRef.current = next;
    setConfigOverrides(next);
  };

  const liveConfig = useMemo(() => {
    if (!config) return null;

    return {
      workspaceId: config.workspaceId,
      publicKey: config.publicKey,
      agentName: config.agentName,
      welcomeMessage: config.welcomeMessage,
      logoUrl: normalizeLogoUrl(config.logoUrl),
      primaryColor: config.primaryColor,
      backgroundColor: config.backgroundColor,
      textColor: config.textColor,
      userBubbleColor: config.userBubbleColor,
      userBubbleTextColor: config.userBubbleTextColor,
      botBubbleColor: config.botBubbleColor,
      botBubbleTextColor: config.secondaryTextColor,
      headerGradientFrom: config.headerGradientFrom,
      headerGradientTo: config.headerGradientTo,
      position: config.position,
      theme: config.theme,
      launcherSize: config.launcherSize,
      borderRadius: config.borderRadius,
      shadowSize: config.shadowSize,
      borderColor: config.borderColor,
      fontFamily: config.fontFamily,
      fontSize: config.fontSize,
      inputPlaceholder: config.inputPlaceholder,
      suggestions: config.suggestions,
      hideSuggestionsOnInteract: config.hideSuggestionsOnInteract,
      previewMessages: config.previewMessages,
      autoShowPreviewDelay: config.autoShowPreviewDelay,
      showBranding: config.showBranding,
      privacyPolicyUrl: config.privacyPolicyUrl,
      enableLeadCapture: config.enableLeadCapture,
      leadCaptureKeywords: config.leadCaptureKeywords,
      leadCaptureMinutesThreshold: config.leadCaptureMinutesThreshold,
      leadCaptureMessageThreshold: config.leadCaptureMessageThreshold,
      enableBrochure: config.enableBrochure,
      brochureSuggestionText: config.brochureSuggestionText,
      allowedDomains: config.allowedDomains,
    };
  }, [config]);

  const settingsLoadState = getWidgetSettingsLoadState({
    hasData: Boolean(widgetConfigData),
    isError: widgetConfigQuery.isError,
  });

  if (settingsLoadState === "error") {
    return (
      <EmptyState
        mode="error"
        title="Couldn't load agent settings"
        titleAs="h2"
        description="Try again to load your workspace's configuration."
        className="p-6"
      >
        <Button
          className="min-h-11 sm:min-h-9"
          disabled={widgetConfigQuery.isFetching}
          onClick={() => void widgetConfigQuery.refetch()}
        >
          {widgetConfigQuery.isFetching ? "Retrying…" : "Try again"}
        </Button>
      </EmptyState>
    );
  }

  if (!isReady || !config || !liveConfig) {
    return <WidgetCustomizerSkeleton />;
  }

  const handleAddDomain = () => {
    const sanitized = sanitizeDomain(domainInput);
    if (!sanitized || !isValidDomain(domainInput)) {
      toast({
        title: "Invalid domain",
        description: "Please enter a valid domain name (e.g., example.com)",
        variant: "destructive",
      });
      return;
    }

    const existingDomains = config.allowedDomains || [];
    if (existingDomains.includes(sanitized)) {
      toast({
        title: "Domain already exists",
        description: "This domain is already in your allowed list",
        variant: "destructive",
      });
      return;
    }

    updateConfig("allowedDomains", [...existingDomains, sanitized]);
    setDomainInput("");
  };

  const handleRemoveDomain = (domain: string) => {
    updateConfig(
      "allowedDomains",
      config.allowedDomains.filter((item) => item !== domain),
    );
  };

  const generateScript = () => {
    const publicKey = config.publicKey ?? "";
    return `<script src="${typeof window !== "undefined" ? window.location.origin : ""}/widget.bundle.js" data-widget-key="${publicKey}" async></script>`;
  };

  const copyScript = async () => {
    try {
      await navigator.clipboard.writeText(generateScript());
      setCopied(true);
      toast({
        title: "Copied to clipboard",
        description: "Embed code has been copied to your clipboard.",
      });
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
      toast({
        title: "Couldn't copy embed code",
        description: "Select and copy the code manually if clipboard access is blocked.",
        variant: "destructive",
      });
    }
  };

  const launchReadiness =
    widgetConfigQuery.data?.readiness?.publicationReadiness ??
    getAgentPublicationReadiness({
      isEnabled: config.isEnabled,
      hasPublishedVersion: Boolean(publication?.current),
      hasUnpublishedChanges: Boolean(publication?.hasUnpublishedChanges),
      authorizedDomainCount: config.allowedDomains.length,
      isSavingConfiguration: isSavingDraft,
    });

  const appearanceConfig: AppearanceConfig = {
    logoUrl: config.logoUrl ?? "",
    primaryColor: config.primaryColor,
    backgroundColor: config.backgroundColor,
    headerGradientFrom: config.headerGradientFrom,
    userBubbleColor: config.userBubbleColor,
    botBubbleColor: config.botBubbleColor,
    textColor: config.textColor,
    secondaryTextColor: config.secondaryTextColor,
    borderColor: config.borderColor,
    linkColor: config.linkColor,
    position: config.position,
    theme: config.theme,
    showBranding: config.showBranding,
    welcomeMessage: config.welcomeMessage,
    fontFamily: config.fontFamily,
    fontSize: config.fontSize,
  };

  const handleAppearanceUpdate = <K extends keyof AppearanceConfig>(
    key: K,
    value: AppearanceConfig[K],
  ) => {
    if (key === "secondaryTextColor") {
      updateConfigBatch({
        secondaryTextColor: value as string,
        botBubbleTextColor: value as string,
      });
      return;
    }
    updateConfig(
      key as keyof WidgetCustomizerConfig,
      value as WidgetCustomizerConfig[keyof WidgetCustomizerConfig],
    );
  };

  const handleAppearanceBatchUpdate = (updates: Partial<AppearanceConfig>) => {
    const batch: Partial<WidgetCustomizerConfig> = { ...updates };
    if (updates.headerGradientFrom) {
      batch.headerGradientTo = updates.headerGradientFrom;
    }
    updateConfigBatch(batch);
  };

  return (
    <div className="flex h-full min-h-0 w-full flex-col overflow-hidden bg-background">
      {widgetConfigQuery.isError ? (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-4 py-2.5 sm:px-6"
        >
          <p className="text-sm text-muted-foreground">
            Agent settings couldn&apos;t refresh. Showing the last loaded settings.
          </p>
          <Button
            variant="outline"
            size="sm"
            onClick={() => void widgetConfigQuery.refetch()}
            disabled={widgetConfigQuery.isFetching}
          >
            {widgetConfigQuery.isFetching ? "Retrying…" : "Retry"}
          </Button>
        </div>
      ) : null}

      <div className="flex shrink-0 flex-wrap items-center gap-2 border-b border-border px-4 py-3 sm:px-6">
        <h1 className="text-xl font-semibold tracking-tight text-foreground">
          {APP_PAGES.agent.label}
        </h1>
        <button
          type="button"
          onClick={() => setShowMobilePreview((open) => !open)}
          className={cn(
            "inline-flex h-9 items-center gap-1.5 rounded-lg border border-border bg-card px-3 text-sm font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground active:scale-[0.96] motion-reduce:transition-none motion-reduce:active:scale-100 lg:hidden",
            showMobilePreview && "border-[var(--widget-accent)] text-[var(--widget-accent)]",
          )}
          aria-label={
            showMobilePreview && activeTab === "test"
              ? "Return to test scenarios"
              : showMobilePreview
                ? "Hide preview"
                : "Show preview"
          }
          aria-pressed={showMobilePreview}
        >
          <Eye className="size-4" strokeWidth={2} />
          {showMobilePreview && activeTab === "test" ? "Back to tests" : "Preview"}
        </button>
        <output
          className="ml-auto flex min-w-0 flex-wrap items-center justify-end gap-2 text-xs text-muted-foreground tabular-nums"
          aria-live="polite"
          aria-busy={
            isSavingDraft ||
            publishWidgetConfigMutation.isPending ||
            publishCheck.isPublishCheckBusy
          }
        >
          <span>{draftStatus}</span>
          {publishCheck.publishCheckStage ? (
            <span className="sr-only">{publishCheck.publishCheckStage}</span>
          ) : null}
          {saveWidgetConfigMutation.isError && (
            <Button variant="outline" size="sm" onClick={() => persistConfig()}>
              Retry save
            </Button>
          )}
        </output>
        {canManage ? (
          testCasesCount > 0 && !publishCheckId && publication?.hasUnpublishedChanges ? (
            <Button
              id="agent-publish"
              type="button"
              size="sm"
              className="h-9 rounded-full px-4"
              disabled={
                isSavingDraft ||
                sendingTestPrompt !== null ||
                publishCheck.isPublishCheckBusy ||
                publishWidgetConfigMutation.isPending ||
                !testCasesQuery.isSuccess
              }
              onClick={() => void publishCheck.compareSuiteForPublish({ autoPublish: true })}
            >
              {publishCheck.isPublishCheckBusy
                ? publishCheck.publishCheckStage === "Checking live agent"
                  ? "Checking live…"
                  : "Testing…"
                : "Test & publish"}
            </Button>
          ) : (
            <Button
              id="agent-publish"
              type="button"
              size="sm"
              className="h-9 rounded-full px-4"
              disabled={!canPublishChanges || publishCheck.isPublishCheckBusy}
              onClick={() => void publishChanges()}
            >
              {publishWidgetConfigMutation.isPending &&
              !publishWidgetConfigMutation.variables?.restoreVersion
                ? "Publishing…"
                : publication?.current
                  ? "Publish changes"
                  : "Publish agent"}
            </Button>
          )
        ) : null}
      </div>

      {publicationError ? (
        <p
          role="alert"
          className="shrink-0 border-b border-border px-4 py-2 text-sm text-destructive sm:px-6"
        >
          {publicationError}
        </p>
      ) : null}

      {!canManage ? (
        <output className="shrink-0 border-b border-border px-4 py-2 text-sm text-muted-foreground sm:px-6">
          Only workspace owners can edit agent settings or authorized domains.
        </output>
      ) : null}

      <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
        <div
          className={cn(
            WIDGET_SETTINGS_CARD_CLASS,
            "@container flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden lg:border-r lg:border-border",
            showMobilePreview ? "hidden lg:flex" : "flex",
          )}
        >
          <Tabs
            value={activeTab}
            onValueChange={handleTabChange}
            className="flex min-h-0 min-w-0 flex-1 flex-col gap-0"
          >
            <TabsList
              variant="line"
              aria-label="Agent workspace tabs"
              className="h-12 w-full shrink-0 justify-start gap-1 rounded-none border-b border-border bg-transparent px-4 sm:px-6"
            >
              {NAV_ITEMS.map(({ id, label }) => (
                <TabsTrigger key={id} value={id} className="h-10 flex-none gap-2 px-3">
                  {label}
                </TabsTrigger>
              ))}
            </TabsList>
            <div className="min-h-0 flex-1 overflow-y-auto px-4 py-6 sm:px-6">
              <TabsContent value="build" keepMounted={false} className="space-y-8">
                <fieldset disabled={!canManage} className="min-w-0 space-y-6 border-0 p-0">
                  <legend className="sr-only">Agent behavior settings</legend>
                  <WidgetAgentPanel
                    agentName={config.agentName}
                    instructions={config.instructions}
                    escalationKeywords={config.escalationKeywords}
                    modelProvider={config.modelProvider}
                    modelName={config.modelName}
                    onUpdate={(key, value) => updateConfig(key, value)}
                  />
                </fieldset>
                <section
                  id="knowledge"
                  aria-labelledby="knowledge-heading"
                  className="scroll-mt-4 space-y-3 border-t border-border pt-6"
                >
                  <h2 id="knowledge-heading" className="text-base font-semibold tracking-tight">
                    Knowledge
                  </h2>
                  <WidgetKnowledgeManager canManage={canManage} />
                </section>
                <details className="group/appearance border-t border-border pt-4">
                  <summary className="flex min-h-10 cursor-pointer list-none items-center justify-between text-sm font-semibold text-foreground [&::-webkit-details-marker]:hidden">
                    Appearance &amp; messages
                    <span aria-hidden="true" className="text-muted-foreground">
                      +
                    </span>
                  </summary>
                  <div className="pt-5">
                    <fieldset disabled={!canManage} className="min-w-0 space-y-8 border-0 p-0">
                      <legend className="sr-only">Widget appearance and messages</legend>
                      <WidgetConversationStarterPanel
                        mode="welcome"
                        welcomeMessage={config.welcomeMessage}
                        previewMessages={config.previewMessages}
                        onUpdateWelcome={(value) => updateConfig("welcomeMessage", value)}
                        onPreviewMessagesChange={(value) =>
                          handleArrayChange("previewMessages", value)
                        }
                      />
                      <WidgetSuggestedQuestionsPanel
                        suggestions={config.suggestions}
                        onChange={(value) => handleArrayChange("suggestions", value)}
                      />
                      <WidgetAppearancePanel
                        config={appearanceConfig}
                        onUpdate={handleAppearanceUpdate}
                        onBatchUpdate={handleAppearanceBatchUpdate}
                        onReset={handleResetAppearance}
                      />
                      <details className="border-t border-border pt-4">
                        <summary className="flex min-h-10 cursor-pointer list-none items-center justify-between text-sm font-medium text-foreground [&::-webkit-details-marker]:hidden">
                          Advanced options
                          <span aria-hidden="true" className="text-muted-foreground">
                            +
                          </span>
                        </summary>
                        <div className="space-y-6 pt-4">
                          <WidgetBehaviourPanel
                            inputPlaceholder={config.inputPlaceholder}
                            autoShowPreviewDelay={config.autoShowPreviewDelay}
                            hideSuggestionsOnInteract={config.hideSuggestionsOnInteract}
                            enableLeadCapture={config.enableLeadCapture}
                            leadCaptureMinutesThreshold={config.leadCaptureMinutesThreshold}
                            leadCaptureMessageThreshold={config.leadCaptureMessageThreshold}
                            leadCaptureKeywords={config.leadCaptureKeywords}
                            enableBrochure={config.enableBrochure}
                            brochureSuggestionText={config.brochureSuggestionText}
                            privacyPolicyUrl={config.privacyPolicyUrl}
                            onUpdate={handleBehaviourUpdate}
                            onKeywordsChange={(value) =>
                              handleArrayChange("leadCaptureKeywords", value)
                            }
                          />
                          <WidgetConversationStarterPanel
                            mode="preview"
                            welcomeMessage={config.welcomeMessage}
                            previewMessages={config.previewMessages}
                            onUpdateWelcome={(value) => updateConfig("welcomeMessage", value)}
                            onPreviewMessagesChange={(value) =>
                              handleArrayChange("previewMessages", value)
                            }
                          />
                        </div>
                      </details>
                    </fieldset>
                  </div>
                </details>
              </TabsContent>

              <TabsContent value="test" keepMounted={false}>
                <WidgetTestPanel
                  escalationKeywords={config.escalationKeywords}
                  suggestions={config.suggestions}
                  evidence={previewEvidence}
                  sendingPrompt={sendingTestPrompt}
                  canManage={canManage}
                  onTryPrompt={tryPreviewPrompt}
                  onResetPreview={resetPreview}
                  onPublishCheckComplete={setPublishCheckId}
                  tryError={publishCheck.tryError}
                  setTryError={publishCheck.setTryError}
                  batchProgress={publishCheck.batchProgress}
                  batchResults={publishCheck.batchResults}
                  baselineBatchResults={publishCheck.baselineBatchResults}
                  publishCheckStage={publishCheck.publishCheckStage}
                  publishCheckMessage={publishCheck.publishCheckMessage}
                  publishBaselineAvailable={publishCheck.publishBaselineAvailable}
                  isPublishCheckBusy={publishCheck.isPublishCheckBusy}
                  isRecordingRun={publishCheck.isRecordingRun}
                  onClearSuiteResults={publishCheck.clearSuiteResults}
                  onRunAllCases={publishCheck.runAllCases}
                />
              </TabsContent>

              <TabsContent value="deploy" keepMounted={false} className="space-y-8">
                <WidgetInstallationPanel
                  readiness={launchReadiness}
                  onReadinessAction={(action) => {
                    if (action === "resume") updateConfig("isEnabled", true);
                    if (action === "publish") {
                      setActiveTab("build");
                      window.requestAnimationFrame(() => {
                        document.getElementById("agent-publish")?.focus({ preventScroll: true });
                      });
                    }
                  }}
                  isEnabled={config.isEnabled}
                  currentPublication={publication?.current ?? null}
                  allowedDomains={config.allowedDomains}
                  domainInput={domainInput}
                  copied={copied}
                  embedScript={generateScript()}
                  onDomainInputChange={setDomainInput}
                  onAddDomain={handleAddDomain}
                  onRemoveDomain={handleRemoveDomain}
                  onCopyScript={copyScript}
                  onEnabledChange={(value) => updateConfig("isEnabled", value)}
                  canManage={canManage}
                />
                <WidgetVersionHistory
                  versions={publication?.versions ?? []}
                  currentVersion={publication?.current?.version ?? null}
                  canManage={canManage}
                  restoringVersion={
                    publishWidgetConfigMutation.isPending
                      ? (publishWidgetConfigMutation.variables?.restoreVersion ?? null)
                      : null
                  }
                  onRestore={publishChanges}
                />
              </TabsContent>
            </div>
          </Tabs>
        </div>

        <div
          className={cn(
            WIDGET_CARD_CLASS,
            "flex min-h-0 w-full shrink-0 flex-col",
            showMobilePreview && activeTab === "test"
              ? "flex-1 overflow-y-auto lg:overflow-hidden lg:h-full lg:w-[380px] xl:w-[420px]"
              : showMobilePreview
                ? "h-[min(70vh,520px)] flex-1 overflow-hidden lg:h-full lg:w-[380px] xl:w-[420px]"
                : "hidden overflow-hidden lg:flex lg:h-full lg:w-[380px] xl:w-[420px]",
          )}
        >
          <div
            className={cn(
              "min-h-0 flex-1",
              showMobilePreview && activeTab === "test"
                ? "h-[min(58vh,460px)] min-h-[320px] shrink-0 lg:h-full lg:min-h-0 lg:shrink"
                : "h-full",
            )}
          >
            <WidgetPreviewPanel
              liveConfig={liveConfig}
              testMode={activeTab === "test"}
              busy={
                sendingTestPrompt !== null ||
                publishCheck.batchProgress !== null ||
                publishCheck.isPublishCheckBusy
              }
              onEvidenceChange={setPreviewEvidence}
            />
          </div>
          {showMobilePreview && activeTab === "test" ? (
            <section
              ref={mobileTestResultRef}
              tabIndex={-1}
              aria-labelledby="mobile-latest-test-result"
              aria-live="polite"
              aria-busy={sendingTestPrompt !== null}
              className="shrink-0 border-t border-border bg-card p-4 outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset lg:hidden"
            >
              <h2 id="mobile-latest-test-result" className="text-sm font-semibold">
                Latest response
              </h2>
              {sendingTestPrompt ? (
                <p className="mt-1 text-sm text-muted-foreground">
                  Checking &ldquo;{sendingTestPrompt}&rdquo;…
                </p>
              ) : previewTestFailed ? (
                <div
                  role="alert"
                  className="mt-1 flex flex-wrap items-center justify-between gap-2"
                >
                  <p className="text-sm text-destructive">Preview request failed.</p>
                  {lastPreviewPrompt ? (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => void tryPreviewPrompt(lastPreviewPrompt)}
                    >
                      Retry
                    </Button>
                  ) : null}
                </div>
              ) : previewEvidence ? (
                <div className="mt-1 space-y-1">
                  <p className="text-sm text-foreground">
                    {previewEvidence.outcome === "handoff"
                      ? "Handoff triggered"
                      : previewEvidence.outcome === "error"
                        ? "Preview request failed."
                        : previewEvidence.grounded && previewEvidence.sources.length > 0
                          ? `Grounded (${previewEvidence.sources.length})`
                          : "No matching source found"}
                  </p>
                  {previewEvidence.sources.length > 0 ? (
                    <ul className="space-y-1 text-xs text-muted-foreground">
                      {previewEvidence.sources.map((source) => (
                        <li key={source.title} className="break-words">
                          {source.title}
                        </li>
                      ))}
                    </ul>
                  ) : null}
                </div>
              ) : (
                <p className="mt-1 text-sm text-muted-foreground">
                  Send a message in the preview to inspect sources or handoff.
                </p>
              )}
            </section>
          ) : null}
        </div>
      </div>
    </div>
  );
}
