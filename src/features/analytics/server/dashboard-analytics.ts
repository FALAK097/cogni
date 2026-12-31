import { eachDayOfInterval, format, parseISO } from "date-fns";
import { formatInTimeZone } from "date-fns-tz";
import { and, desc, eq, gte, inArray, lt, sql } from "drizzle-orm";

import type { MessageJson } from "@/features/conversations/server/conversation-service";
import { aggregateSatisfactionByCohort } from "@/features/analytics/aggregation";
import {
  averageAiResponseTimeMs,
  collectAiResponseTimeSamplesMs,
  collectTeamFirstResponseTimeMs,
  percentileMs,
} from "@/features/analytics/response-time";
import { collectNegativeFeedbackItems } from "@/features/analytics/negative-feedback";
import { collectUnansweredQuestions } from "@/features/analytics/unanswered-questions";
import { collectNoSourceMatchQuestions } from "@/features/analytics/no-source-answers";
import {
  aggregateKnowledgeGaps,
  buildKnowledgeGapSummary,
  type KnowledgeGapObservation,
} from "@/features/analytics/knowledge-gaps";
import { resolveAnalyticsDateRange } from "@/features/analytics/date-range";
import { normalizeTimezone } from "@/features/conversations/snooze-schedule";
import { getWidgetConversationCond } from "@/features/widget/server/widget-data-filters";
import type { Db } from "@/lib/db/client";
import {
  approvalRequest,
  contact,
  conversation,
  conversationQaEvaluation,
  csatResponse,
  document,
  integrationAction,
  qaPair,
} from "@/lib/db/schema";
import type {
  BreakdownItem,
  CitedSourceItem,
  CsatHandlerItem,
  CsatSummaryData,
  DashboardAnalytics,
  FeedbackBreakdown,
  KnowledgeInventorySummary,
  MetricComparison,
  NegativeFeedbackItem,
  OpenBacklogSummary,
  OutcomeTimeSeriesPoint,
  PeakActivityCell,
  PeakActivityHeatmap,
  QaQualitySummary,
  ResolutionFunnel,
  ResponseTimePoint,
  SatisfactionPoint,
  TimeSeriesPoint,
  ToolActionsSummary,
  TopicPerformanceItem,
  TopQuestion,
} from "@/features/analytics/types";

type ConversationRow = {
  id: string;
  status: string;
  priority: string;
  aiPaused: boolean;
  assignedMemberId: string | null;
  createdAt: Date;
  updatedAt: Date;
  lastMessageAt: Date;
  closedAt: Date | null;
  contactId: string;
  visitorSessionId: string | null;
  messages: string;
  visitorSession: {
    referrer: string | null;
    hostname: string | null;
  } | null;
};

type CsatsRow = {
  id: string;
  rating: number;
  comment: string | null;
  createdAt: string;
  conversationId: string;
  messages: string;
};

type QaEvalRow = {
  conversationId: string;
  version: number;
  helpfulness: number | null;
  grounding: number | null;
  sentiment: string | null;
  topics: string[];
  escalationOutcome: string | null;
  reasonCodes: string[];
  lowScore: boolean | null;
};

const DAY_LABELS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"] as const;
const BLOCK_LABELS = ["12a–4a", "4a–8a", "8a–12p", "12p–4p", "4p–8p", "8p–12a"] as const;

const PRIORITY_LABELS: Record<string, string> = {
  URGENT: "Urgent",
  HIGH: "High",
  NORMAL: "Normal",
  LOW: "Low",
};

const PRIORITY_ORDER = ["Urgent", "High", "Normal", "Low"] as const;

const REASON_CODE_LABELS: Record<string, string> = {
  ANSWER_UNCLEAR: "Answer unclear",
  FACT_UNSUPPORTED: "Unsupported fact",
  QUESTION_UNANSWERED: "Unanswered question",
  ESCALATION_MISSED: "Missed escalation",
  TONE_MISMATCH: "Tone mismatch",
  GOOD_RESOLUTION: "Good resolution",
  INSUFFICIENT_CONTEXT: "Insufficient context",
};

const ESCALATION_LABELS: Record<string, string> = {
  NONE: "Not needed",
  RESOLVED: "Resolved cleanly",
  PENDING: "Pending handoff",
  MISSED: "Missed handoff",
  NOT_APPLICABLE: "Not applicable",
};

const SENTIMENT_LABELS: Record<string, string> = {
  positive: "Positive",
  neutral: "Neutral",
  mixed: "Mixed",
  negative: "Negative",
};

const TOPIC_LABELS: Record<string, string> = {
  account_access: "Account access",
  billing: "Billing",
  integrations: "Integrations",
  pricing: "Pricing",
  product_usage: "Product usage",
  technical_issue: "Technical issue",
  cancellation: "Cancellation",
  other: "Other",
};

function humanizeCode(raw: string, lookup: Record<string, string>): string {
  const mapped = lookup[raw];
  if (mapped) return mapped;
  const spaced = raw.trim().replace(/[_-]+/g, " ").toLowerCase();
  return spaced ? spaced.charAt(0).toUpperCase() + spaced.slice(1) : "Other";
}

function parseMessages(raw: string): MessageJson[] {
  try {
    return JSON.parse(raw || "[]") as MessageJson[];
  } catch {
    return [];
  }
}

function computeChangePercent(value: number, previousValue: number): number | null {
  if (previousValue === 0) {
    return value === 0 ? 0 : null;
  }
  return ((value - previousValue) / previousValue) * 100;
}

function toMetric(value: number, previousValue: number): MetricComparison {
  return {
    value,
    previousValue,
    changePercent: computeChangePercent(value, previousValue),
  };
}

function formatDuration(ms: number): string {
  if (ms <= 0) return "0s";
  if (ms < 1000) return `${Math.round(ms)}ms`;
  const seconds = ms / 1000;
  if (seconds < 60) return `${seconds.toFixed(1)}s`;
  const minutes = Math.floor(seconds / 60);
  const remainingSeconds = Math.round(seconds % 60);
  if (minutes < 60) return `${minutes}m ${remainingSeconds}s`;
  const hours = Math.floor(minutes / 60);
  const remainingMinutes = minutes % 60;
  return `${hours}h ${remainingMinutes}m`;
}

function formatPercent(value: number): string {
  return `${value.toFixed(1)}%`;
}

function formatDecimal(value: number, digits = 1): string {
  return value.toFixed(digits);
}

function categorizeSource(referrer: string | null, hostname: string | null): string {
  if (!referrer || referrer.trim() === "") return "Direct";

  const lower = referrer.toLowerCase();

  if (
    lower.includes("facebook.com") ||
    lower.includes("twitter.com") ||
    lower.includes("x.com") ||
    lower.includes("instagram.com") ||
    lower.includes("linkedin.com") ||
    lower.includes("tiktok.com") ||
    lower.includes("youtube.com") ||
    lower.includes("pinterest.com")
  ) {
    return "Social Media";
  }

  if (hostname) {
    try {
      const referrerHost = new URL(referrer).hostname.replace(/^www\./, "");
      const sessionHost = hostname.replace(/^www\./, "");
      if (referrerHost === sessionHost) return "Website";
    } catch {
      // ignore invalid referrer URLs
    }
  }

  if (lower.includes("google.") || lower.includes("bing.") || lower.includes("duckduckgo.")) {
    return "Referral";
  }

  return "Other";
}

function normalizeQuestion(text: string): string {
  return text.trim().replace(/\s+/g, " ");
}

function classifyHandler(
  messages: readonly MessageJson[],
): "Spark only" | "Spark and team" | "Team only" | "No public reply" {
  const hasAi = messages.some((m) => m.authorType === "AI");
  const hasTeam = messages.some((m) => m.authorType === "TEAM");
  if (hasAi) return hasTeam ? "Spark and team" : "Spark only";
  return hasTeam ? "Team only" : "No public reply";
}

function aggregatePeriod(
  conversations: ConversationRow[],
  timezone: string,
  csatPositiveConvIds: ReadonlySet<string>,
) {
  const uniqueUsers = new Set<string>();
  let closedConversations = 0;
  let aiHandledConversations = 0;
  let aiResolvedConversations = 0;
  let aiEscalatedConversations = 0;
  let confirmedResolved = 0;
  let assumedResolved = 0;
  let handedOff = 0;
  let inProgress = 0;
  let teamOnly = 0;
  let noReply = 0;
  let messagesSent = 0;
  let messagesReceived = 0;
  let engagedConversations = 0;
  let feedbackPositive = 0;
  let feedbackNegative = 0;
  let groundedReplies = 0;
  let noMatchReplies = 0;

  const allAiResponseTimes: number[] = [];
  const teamFirstResponseTimes: number[] = [];
  const resolutionTimesMs: number[] = [];
  const dailyAiResponseSamples = new Map<string, number[]>();
  const satisfactionResponses: { cohortDate: string; rating: "positive" | "negative" }[] = [];
  const sourceCounts = new Map<string, number>();
  const handlingCounts = new Map<string, number>();
  const statusCounts = new Map<string, number>();
  const priorityCounts = new Map<string, number>();
  const feedbackReasonCounts = new Map<string, number>();
  const questionCounts = new Map<string, { count: number; conversationId: string }>();
  const negativeFeedback: NegativeFeedbackItem[] = [];
  const knowledgeGapObservations: KnowledgeGapObservation[] = [];
  const dailyCounts = new Map<string, number>();
  const dailyOutcomes = new Map<
    string,
    {
      sparkResolved: number;
      escalated: number;
      open: number;
      teamOnly: number;
      noReply: number;
      aiEligible: number;
    }
  >();
  const heatmapCounts = new Map<string, number>();
  const sparkResolvedByConvId = new Map<string, boolean>();
  const sourceStats = new Map<
    string,
    {
      documentId: string;
      title: string;
      citations: number;
      conversations: Set<string>;
      positiveFeedback: number;
      negativeFeedback: number;
      handedOffConvs: Set<string>;
    }
  >();

  for (const conv of conversations) {
    const messages = parseMessages(conv.messages).filter(
      (message) => message.visibility !== "INTERNAL",
    );
    const visitorMessages = messages.filter((message) => message.authorType === "VISITOR");
    const aiMessages = messages.filter((message) => message.authorType === "AI");
    const human = messages.some((message) => message.authorType === "TEAM");
    const hasAi = aiMessages.length > 0;
    const isClosed = conv.status === "CLOSED";
    const isEscalatedState = conv.status === "ESCALATED" || conv.aiPaused;

    const hasPositiveAiFeedback = aiMessages.some((m) => m.feedback === "positive");
    const hasNegativeAiFeedback = aiMessages.some((m) => m.feedback === "negative");

    const dayKey = formatInTimeZone(conv.createdAt, timezone, "yyyy-MM-dd");
    const dayOutcome = dailyOutcomes.get(dayKey) ?? {
      sparkResolved: 0,
      escalated: 0,
      open: 0,
      teamOnly: 0,
      noReply: 0,
      aiEligible: 0,
    };

    const sparkResolved = hasAi && isClosed && !human;
    if (hasAi) {
      sparkResolvedByConvId.set(conv.id, sparkResolved);
      aiHandledConversations += 1;
      dayOutcome.aiEligible += 1;
      if (sparkResolved) {
        aiResolvedConversations += 1;
        dayOutcome.sparkResolved += 1;
        const explicitlyConfirmed =
          (hasPositiveAiFeedback || csatPositiveConvIds.has(conv.id)) && !hasNegativeAiFeedback;
        if (explicitlyConfirmed) confirmedResolved += 1;
        else assumedResolved += 1;
      } else if (human || isEscalatedState) {
        aiEscalatedConversations += 1;
        handedOff += 1;
        dayOutcome.escalated += 1;
      } else {
        inProgress += 1;
        dayOutcome.open += 1;
      }
    } else if (human) {
      teamOnly += 1;
      dayOutcome.teamOnly += 1;
    } else if (isClosed) {
      noReply += 1;
      dayOutcome.noReply += 1;
    } else {
      inProgress += 1;
      dayOutcome.open += 1;
    }
    dailyOutcomes.set(dayKey, dayOutcome);

    const handling = hasAi
      ? human
        ? "Spark and team"
        : "Spark only"
      : human
        ? "Team only"
        : "No public reply";
    handlingCounts.set(handling, (handlingCounts.get(handling) ?? 0) + 1);
    messagesSent += visitorMessages.length;
    messagesReceived += aiMessages.length;

    if (visitorMessages.length >= 2) engagedConversations++;
    if (conv.visitorSessionId) uniqueUsers.add(conv.visitorSessionId);
    if (isClosed) {
      closedConversations++;
      const closedAtMs = conv.closedAt
        ? conv.closedAt.getTime()
        : Math.max(conv.updatedAt.getTime(), conv.lastMessageAt.getTime());
      const resMs = closedAtMs - conv.createdAt.getTime();
      if (Number.isFinite(resMs) && resMs >= 0) resolutionTimesMs.push(resMs);
    }

    const source = categorizeSource(
      conv.visitorSession?.referrer ?? null,
      conv.visitorSession?.hostname ?? null,
    );
    sourceCounts.set(source, (sourceCounts.get(source) ?? 0) + 1);

    const statusLabel =
      conv.status === "CLOSED"
        ? "Closed"
        : conv.status === "OPEN" || conv.status === "ASSIGNED"
          ? "In Progress"
          : "Unresolved";
    statusCounts.set(statusLabel, (statusCounts.get(statusLabel) ?? 0) + 1);

    const priorityLabel = PRIORITY_LABELS[conv.priority] ?? "Normal";
    priorityCounts.set(priorityLabel, (priorityCounts.get(priorityLabel) ?? 0) + 1);

    dailyCounts.set(dayKey, (dailyCounts.get(dayKey) ?? 0) + 1);

    // Peak activity bucket in workspace timezone
    const isoDow = Number(formatInTimeZone(conv.createdAt, timezone, "i")); // 1=Mon..7=Sun
    const hour = Number(formatInTimeZone(conv.createdAt, timezone, "H")); // 0..23
    const dayOfWeek = Math.max(0, Math.min(6, isoDow - 1));
    const blockIndex = Math.max(0, Math.min(5, Math.floor(hour / 4)));
    const heatKey = `${dayOfWeek}:${blockIndex}`;
    heatmapCounts.set(heatKey, (heatmapCounts.get(heatKey) ?? 0) + 1);

    const firstVisitorMessage = visitorMessages[0];
    if (firstVisitorMessage?.body) {
      const question = normalizeQuestion(firstVisitorMessage.body);
      if (question.length > 0) {
        const current = questionCounts.get(question);
        questionCounts.set(question, {
          count: (current?.count ?? 0) + 1,
          conversationId: current?.conversationId ?? conv.id,
        });
      }
    }

    const responseTimes = collectAiResponseTimeSamplesMs(messages);
    allAiResponseTimes.push(...responseTimes);
    if (responseTimes.length > 0) {
      const bucket = dailyAiResponseSamples.get(dayKey) ?? [];
      bucket.push(...responseTimes);
      dailyAiResponseSamples.set(dayKey, bucket);
    }

    const teamFrt = collectTeamFirstResponseTimeMs(messages);
    if (teamFrt !== null) teamFirstResponseTimes.push(teamFrt);

    const convHandedOff = hasAi && (human || isEscalatedState);
    for (const message of aiMessages) {
      if (message.feedback === "positive") {
        feedbackPositive += 1;
        satisfactionResponses.push({ cohortDate: dayKey, rating: "positive" });
      } else if (message.feedback === "negative") {
        feedbackNegative += 1;
        satisfactionResponses.push({ cohortDate: dayKey, rating: "negative" });
        const reasonLabel = message.feedbackReason
          ? humanizeCode(message.feedbackReason, {})
          : "Unspecified";
        feedbackReasonCounts.set(reasonLabel, (feedbackReasonCounts.get(reasonLabel) ?? 0) + 1);
      }

      if (message.retrievalOutcome === "SOURCES_FOUND") groundedReplies += 1;
      else if (message.retrievalOutcome === "NO_MATCH") noMatchReplies += 1;

      if (Array.isArray(message.citations) && message.citations.length > 0) {
        for (const citation of message.citations) {
          const docId = citation.documentId?.trim();
          const title = citation.title?.trim();
          if (!docId || !title) continue;
          let entry = sourceStats.get(docId);
          if (!entry) {
            entry = {
              documentId: docId,
              title,
              citations: 0,
              conversations: new Set<string>(),
              positiveFeedback: 0,
              negativeFeedback: 0,
              handedOffConvs: new Set<string>(),
            };
            sourceStats.set(docId, entry);
          }
          entry.citations += 1;
          entry.conversations.add(conv.id);
          if (message.feedback === "positive") entry.positiveFeedback += 1;
          if (message.feedback === "negative") entry.negativeFeedback += 1;
          if (convHandedOff) entry.handedOffConvs.add(conv.id);
        }
      }
    }

    negativeFeedback.push(...collectNegativeFeedbackItems(conv.id, messages));
    knowledgeGapObservations.push(
      ...collectUnansweredQuestions(conv.id, conv.status, messages).map((item) => ({
        ...item,
        signal: "UNANSWERED" as const,
      })),
      ...collectNoSourceMatchQuestions(conv.id, messages),
    );
  }

  const totalConversations = conversations.length;
  const uniqueUserCount = uniqueUsers.size;
  const aiResponseSamples = allAiResponseTimes.length;
  const avgAiResponseTimeMs = averageAiResponseTimeMs(allAiResponseTimes) ?? 0;
  const medianAiResponseTimeMs = percentileMs(allAiResponseTimes, 50) ?? 0;
  const p95AiResponseTimeMs = percentileMs(allAiResponseTimes, 95) ?? 0;
  const teamFrtSamples = teamFirstResponseTimes.length;
  const medianTeamFrtMs = percentileMs(teamFirstResponseTimes, 50) ?? 0;
  const p95TeamFrtMs = percentileMs(teamFirstResponseTimes, 95) ?? 0;
  const medianResolutionTimeMs = percentileMs(resolutionTimesMs, 50) ?? 0;
  const satisfaction = aggregateSatisfactionByCohort(satisfactionResponses);

  const feedbackTotal = satisfaction.positive + satisfaction.negative;
  const satisfactionScore = feedbackTotal > 0 ? (satisfaction.positive / feedbackTotal) * 5 : 0;

  const engagementRate =
    totalConversations > 0 ? (engagedConversations / totalConversations) * 100 : 0;
  const conversationsPerUser = uniqueUserCount > 0 ? totalConversations / uniqueUserCount : 0;

  const topQuestions: TopQuestion[] = [...questionCounts.entries()]
    .sort((a, b) => b[1].count - a[1].count)
    .slice(0, 8)
    .map(([question, value]) => ({ question, ...value }));

  const topCitedSources: CitedSourceItem[] = [...sourceStats.values()]
    .map((entry) => {
      const convCount = entry.conversations.size;
      return {
        documentId: entry.documentId,
        title: entry.title,
        citations: entry.citations,
        conversations: convCount,
        positiveFeedback: entry.positiveFeedback,
        negativeFeedback: entry.negativeFeedback,
        handoffRate: convCount > 0 ? (entry.handedOffConvs.size / convCount) * 100 : 0,
      };
    })
    .sort((a, b) => b.citations - a.citations || b.conversations - a.conversations)
    .slice(0, 15);

  const funnel: ResolutionFunnel = {
    confirmedResolved,
    assumedResolved,
    handedOff,
    inProgress,
    teamOnly,
    noReply,
    total: totalConversations,
  };

  return {
    totalConversations,
    uniqueUserCount,
    closedConversations,
    aiHandledConversations,
    aiResolvedConversations,
    aiEscalatedConversations,
    funnel,
    avgAiResponseTimeMs,
    medianAiResponseTimeMs,
    p95AiResponseTimeMs,
    aiResponseSamples,
    medianTeamFrtMs,
    p95TeamFrtMs,
    teamFrtSamples,
    medianResolutionTimeMs,
    resolutionSamples: resolutionTimesMs.length,
    satisfactionScore,
    feedbackTotal,
    feedbackPositive,
    feedbackNegative,
    feedbackReasonCounts,
    groundedReplies,
    noMatchReplies,
    messagesSent,
    messagesReceived,
    engagementRate,
    conversationsPerUser,
    sourceCounts,
    statusCounts,
    handlingCounts,
    priorityCounts,
    dailyCounts,
    dailyOutcomes,
    dailyAiResponseSamples,
    dailySatisfaction: satisfaction.daily,
    heatmapCounts,
    sparkResolvedByConvId,
    topQuestions,
    topCitedSources,
    negativeFeedback: negativeFeedback
      .sort((a, b) => b.feedbackAt.localeCompare(a.feedbackAt))
      .slice(0, 8),
    unansweredQuestions: aggregateKnowledgeGaps(knowledgeGapObservations),
  };
}

function toBreakdown(counts: Map<string, number>, fixedOrder?: readonly string[]): BreakdownItem[] {
  const total = [...counts.values()].reduce((sum, count) => sum + count, 0);
  const entries = [...counts.entries()];
  if (fixedOrder) {
    entries.sort((a, b) => {
      const ia = fixedOrder.indexOf(a[0]);
      const ib = fixedOrder.indexOf(b[0]);
      if (ia >= 0 && ib >= 0) return ia - ib;
      if (ia >= 0) return -1;
      if (ib >= 0) return 1;
      return b[1] - a[1];
    });
  } else {
    entries.sort((a, b) => b[1] - a[1]);
  }
  return entries.map(([label, count]) => ({
    label,
    count,
    percentage: total > 0 ? (count / total) * 100 : 0,
  }));
}

function buildTimeSeries(
  startDate: string,
  endDate: string,
  dailyCounts: Map<string, number>,
): TimeSeriesPoint[] {
  return eachDayOfInterval({ start: parseISO(startDate), end: parseISO(endDate) }).map((day) => {
    const key = format(day, "yyyy-MM-dd");
    return {
      date: key,
      count: dailyCounts.get(key) ?? 0,
    };
  });
}

function buildOutcomesSeries(
  startDate: string,
  endDate: string,
  dailyOutcomes: Map<
    string,
    {
      sparkResolved: number;
      escalated: number;
      open: number;
      teamOnly: number;
      noReply: number;
      aiEligible: number;
    }
  >,
): OutcomeTimeSeriesPoint[] {
  return eachDayOfInterval({ start: parseISO(startDate), end: parseISO(endDate) }).map((day) => {
    const key = format(day, "yyyy-MM-dd");
    const entry = dailyOutcomes.get(key) ?? {
      sparkResolved: 0,
      escalated: 0,
      open: 0,
      teamOnly: 0,
      noReply: 0,
      aiEligible: 0,
    };
    return {
      date: key,
      sparkResolved: entry.sparkResolved,
      escalated: entry.escalated,
      open: entry.open,
      teamOnly: entry.teamOnly,
      noReply: entry.noReply,
      resolutionRate:
        entry.aiEligible > 0 ? Math.round((entry.sparkResolved / entry.aiEligible) * 100) : null,
    };
  });
}

function buildResponseTimeSeries(
  startDate: string,
  endDate: string,
  dailySamples: Map<string, number[]>,
): ResponseTimePoint[] {
  return eachDayOfInterval({ start: parseISO(startDate), end: parseISO(endDate) }).map((day) => {
    const key = format(day, "yyyy-MM-dd");
    const samples = dailySamples.get(key) ?? [];
    return {
      date: key,
      medianMs: percentileMs(samples, 50),
      samples: samples.length,
    };
  });
}

function buildSatisfactionSeries(
  startDate: string,
  endDate: string,
  dailySatisfaction: Map<string, { positive: number; negative: number }>,
): SatisfactionPoint[] {
  return eachDayOfInterval({ start: parseISO(startDate), end: parseISO(endDate) }).map((day) => {
    const key = format(day, "yyyy-MM-dd");
    const entry = dailySatisfaction.get(key);
    if (!entry) return { date: key, score: null, responses: 0 };

    const responses = entry.positive + entry.negative;
    return {
      date: key,
      score: responses > 0 ? (entry.positive / responses) * 5 : null,
      responses,
    };
  });
}

function buildPeakActivity(heatmapCounts: Map<string, number>): PeakActivityHeatmap {
  const cells: PeakActivityCell[] = [];
  let maxCount = 0;
  let peakCell: PeakActivityCell | null = null;
  for (let dayOfWeek = 0; dayOfWeek < 7; dayOfWeek++) {
    for (let blockIndex = 0; blockIndex < 6; blockIndex++) {
      const count = heatmapCounts.get(`${dayOfWeek}:${blockIndex}`) ?? 0;
      const cell = { dayOfWeek, blockIndex, count };
      cells.push(cell);
      if (count > maxCount) {
        maxCount = count;
        peakCell = cell;
      }
    }
  }
  const peakLabel =
    peakCell && maxCount > 0
      ? `${DAY_LABELS[peakCell.dayOfWeek] ?? "Day"} ${BLOCK_LABELS[peakCell.blockIndex] ?? ""}`
      : null;
  return { cells, maxCount, peakLabel };
}

function buildCsatSummary(rows: readonly CsatsRow[]): CsatSummaryData {
  const distribution: CsatSummaryData["distribution"] = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
  const byHandlerMap = new Map<string, { sum: number; positive: number; total: number }>();
  let total = 0;
  let sum = 0;
  let positive = 0;

  for (const row of rows) {
    if (!Number.isInteger(row.rating) || row.rating < 1 || row.rating > 5) continue;
    const rating = row.rating as 1 | 2 | 3 | 4 | 5;
    distribution[rating] += 1;
    total += 1;
    sum += rating;
    const isPos = rating >= 4;
    if (isPos) positive += 1;

    const handler = classifyHandler(
      parseMessages(row.messages).filter((m) => m.visibility !== "INTERNAL"),
    );
    const entry = byHandlerMap.get(handler) ?? { sum: 0, positive: 0, total: 0 };
    entry.sum += rating;
    entry.total += 1;
    if (isPos) entry.positive += 1;
    byHandlerMap.set(handler, entry);
  }

  const byHandler: CsatHandlerItem[] = [...byHandlerMap.entries()]
    .map(([label, stats]) => ({
      label,
      positiveRate: stats.total > 0 ? Math.round((stats.positive / stats.total) * 100) : 0,
      average: stats.total > 0 ? Math.round((stats.sum / stats.total) * 10) / 10 : 0,
      total: stats.total,
    }))
    .sort((a, b) => b.total - a.total);

  const comments = rows
    .filter((row) => row.comment !== null && row.comment.trim() !== "")
    .slice(0, 10)
    .map((row) => ({
      id: row.id,
      rating: row.rating,
      comment: (row.comment ?? "").trim(),
      createdAt: row.createdAt,
    }));

  return {
    average: total > 0 ? Math.round((sum / total) * 100) / 100 : null,
    positiveRate: total > 0 ? Math.round((positive / total) * 100) : null,
    total,
    distribution,
    comments,
    byHandler,
  };
}

function buildQaQuality(
  rows: readonly QaEvalRow[],
  sparkResolvedByConvId: ReadonlyMap<string, boolean>,
): QaQualitySummary {
  // Deduplicate to latest version per conversationId
  const latestByConv = new Map<string, QaEvalRow>();
  for (const row of rows) {
    const existing = latestByConv.get(row.conversationId);
    if (!existing || row.version > existing.version) {
      latestByConv.set(row.conversationId, row);
    }
  }
  const deduped = [...latestByConv.values()];
  if (deduped.length === 0) {
    return {
      evaluatedCount: 0,
      avgHelpfulness: null,
      avgGrounding: null,
      lowScoreCount: 0,
      lowScoreRate: null,
      sentiment: [],
      escalationOutcomes: [],
      reasonCodes: [],
      topics: [],
    };
  }

  let helpfulnessSum = 0;
  let helpfulnessCount = 0;
  let groundingSum = 0;
  let groundingCount = 0;
  let lowScoreCount = 0;
  const sentimentCounts = new Map<string, number>();
  const escalationCounts = new Map<string, number>();
  const reasonCounts = new Map<string, number>();
  const topicStats = new Map<
    string,
    {
      count: number;
      resolvedCount: number;
      eligibleCount: number;
      helpSum: number;
      helpCount: number;
      lowCount: number;
    }
  >();

  for (const row of deduped) {
    if (typeof row.helpfulness === "number") {
      helpfulnessSum += row.helpfulness;
      helpfulnessCount += 1;
    }
    if (typeof row.grounding === "number") {
      groundingSum += row.grounding;
      groundingCount += 1;
    }
    if (row.lowScore) lowScoreCount += 1;

    if (row.sentiment) {
      const label = humanizeCode(row.sentiment, SENTIMENT_LABELS);
      sentimentCounts.set(label, (sentimentCounts.get(label) ?? 0) + 1);
    }
    if (row.escalationOutcome && row.escalationOutcome !== "NOT_APPLICABLE") {
      const label = humanizeCode(row.escalationOutcome, ESCALATION_LABELS);
      escalationCounts.set(label, (escalationCounts.get(label) ?? 0) + 1);
    }
    for (const code of Array.isArray(row.reasonCodes) ? row.reasonCodes : []) {
      const label = humanizeCode(code, REASON_CODE_LABELS);
      reasonCounts.set(label, (reasonCounts.get(label) ?? 0) + 1);
    }

    const resolvedState = sparkResolvedByConvId.get(row.conversationId);
    for (const topic of Array.isArray(row.topics) ? row.topics : []) {
      const entry = topicStats.get(topic) ?? {
        count: 0,
        resolvedCount: 0,
        eligibleCount: 0,
        helpSum: 0,
        helpCount: 0,
        lowCount: 0,
      };
      entry.count += 1;
      if (resolvedState !== undefined) {
        entry.eligibleCount += 1;
        if (resolvedState) entry.resolvedCount += 1;
      }
      if (typeof row.helpfulness === "number") {
        entry.helpSum += row.helpfulness;
        entry.helpCount += 1;
      }
      if (row.lowScore) entry.lowCount += 1;
      topicStats.set(topic, entry);
    }
  }

  const evaluatedCount = deduped.length;
  const totalTopicMentions = [...topicStats.values()].reduce((acc, s) => acc + s.count, 0);
  const topics: TopicPerformanceItem[] = [...topicStats.entries()]
    .map(([topic, stats]) => ({
      topic,
      label: humanizeCode(topic, TOPIC_LABELS),
      count: stats.count,
      percentage: totalTopicMentions > 0 ? (stats.count / totalTopicMentions) * 100 : 0,
      sparkResolutionRate:
        stats.eligibleCount > 0
          ? Math.round((stats.resolvedCount / stats.eligibleCount) * 100)
          : null,
      avgHelpfulness:
        stats.helpCount > 0 ? Math.round((stats.helpSum / stats.helpCount) * 10) / 10 : null,
      lowScoreCount: stats.lowCount,
    }))
    .sort((a, b) => b.count - a.count);

  return {
    evaluatedCount,
    avgHelpfulness:
      helpfulnessCount > 0 ? Math.round((helpfulnessSum / helpfulnessCount) * 10) / 10 : null,
    avgGrounding: groundingCount > 0 ? Math.round((groundingSum / groundingCount) * 10) / 10 : null,
    lowScoreCount,
    lowScoreRate: Math.round((lowScoreCount / evaluatedCount) * 100),
    sentiment: toBreakdown(sentimentCounts, ["Positive", "Neutral", "Mixed", "Negative"]),
    escalationOutcomes: toBreakdown(escalationCounts),
    reasonCodes: toBreakdown(reasonCounts).slice(0, 8),
    topics,
  };
}

async function fetchWidgetConversations(
  db: Db,
  workspaceId: string,
  start: Date,
  endBefore: Date,
): Promise<ConversationRow[]> {
  const startIso = start.toISOString();
  const endBeforeIso = endBefore.toISOString();

  const rows = await db.query.conversation.findMany({
    where: (fields, { and: andOp, gte: gteOp, lt: ltOp }) =>
      andOp(
        getWidgetConversationCond(fields as typeof conversation, workspaceId),
        gteOp(fields.createdAt, startIso),
        ltOp(fields.createdAt, endBeforeIso),
      ),
    columns: {
      id: true,
      status: true,
      priority: true,
      aiPaused: true,
      assignedMemberId: true,
      createdAt: true,
      updatedAt: true,
      lastMessageAt: true,
      closedAt: true,
      contactId: true,
      visitorSessionId: true,
      messages: true,
    },
    orderBy: [desc(conversation.createdAt), desc(conversation.id)],
    with: {
      visitorSession: {
        columns: {
          referrer: true,
          hostname: true,
        },
      },
    },
  });

  return rows.map((row) => ({
    id: row.id,
    status: row.status,
    priority: row.priority,
    aiPaused: row.aiPaused,
    assignedMemberId: row.assignedMemberId,
    createdAt: new Date(row.createdAt),
    updatedAt: new Date(row.updatedAt),
    lastMessageAt: new Date(row.lastMessageAt),
    closedAt: row.closedAt ? new Date(row.closedAt) : null,
    contactId: row.contactId,
    visitorSessionId: row.visitorSessionId,
    messages: row.messages,
    visitorSession: row.visitorSession,
  }));
}

export async function getDashboardAnalytics(
  db: Db,
  workspaceId: string,
  startDateInput?: string | null,
  endDateInput?: string | null,
  timezone?: string | null,
): Promise<DashboardAnalytics> {
  const validTimezone = normalizeTimezone(timezone);
  const range = resolveAnalyticsDateRange(startDateInput, endDateInput, validTimezone);
  const startIso = range.startAt.toISOString();
  const endBeforeIso = range.endBefore.toISOString();
  const prevStartIso = range.previousStartAt.toISOString();
  const prevEndBeforeIso = range.previousEndBefore.toISOString();

  const isApprovalLinkedExpr = sql<number>`CASE WHEN substr(${integrationAction.idempotencyKey}, 1, 9) = 'approval:' THEN 1 ELSE 0 END`;

  const [
    currentConversations,
    previousConversations,
    gapReviews,
    currentCsatRows,
    previousCsatRows,
    qaEvalRows,
    currentLeadsRows,
    previousLeadsRows,
    currentConvertedLeadsRows,
    approvalRows,
    actionRows,
    docStatusRows,
    qaPairStatusRows,
    openBacklogRows,
  ] = await Promise.all([
    fetchWidgetConversations(db, workspaceId, range.startAt, range.endBefore),
    fetchWidgetConversations(db, workspaceId, range.previousStartAt, range.previousEndBefore),
    db.query.knowledgeGapReview.findMany({
      where: (fields, { eq: eqOp }) => eqOp(fields.workspaceId, workspaceId),
      columns: { questionHash: true, status: true, updatedAt: true },
    }),
    db
      .select({
        id: csatResponse.id,
        rating: csatResponse.rating,
        comment: csatResponse.comment,
        createdAt: csatResponse.createdAt,
        conversationId: csatResponse.conversationId,
        messages: conversation.messages,
      })
      .from(csatResponse)
      .innerJoin(conversation, eq(conversation.id, csatResponse.conversationId))
      .where(
        and(
          eq(csatResponse.workspaceId, workspaceId),
          gte(csatResponse.createdAt, startIso),
          lt(csatResponse.createdAt, endBeforeIso),
          getWidgetConversationCond(conversation, workspaceId),
        ),
      )
      .orderBy(desc(csatResponse.createdAt)),
    db
      .select({
        rating: csatResponse.rating,
      })
      .from(csatResponse)
      .innerJoin(conversation, eq(conversation.id, csatResponse.conversationId))
      .where(
        and(
          eq(csatResponse.workspaceId, workspaceId),
          gte(csatResponse.createdAt, prevStartIso),
          lt(csatResponse.createdAt, prevEndBeforeIso),
          getWidgetConversationCond(conversation, workspaceId),
        ),
      ),
    db
      .select({
        conversationId: conversationQaEvaluation.conversationId,
        version: conversationQaEvaluation.version,
        helpfulness: conversationQaEvaluation.helpfulness,
        grounding: conversationQaEvaluation.grounding,
        sentiment: conversationQaEvaluation.sentiment,
        topics: conversationQaEvaluation.topics,
        escalationOutcome: conversationQaEvaluation.escalationOutcome,
        reasonCodes: conversationQaEvaluation.reasonCodes,
        lowScore: conversationQaEvaluation.lowScore,
      })
      .from(conversationQaEvaluation)
      .innerJoin(conversation, eq(conversation.id, conversationQaEvaluation.conversationId))
      .where(
        and(
          eq(conversationQaEvaluation.workspaceId, workspaceId),
          eq(conversationQaEvaluation.status, "COMPLETED"),
          gte(conversationQaEvaluation.createdAt, startIso),
          lt(conversationQaEvaluation.createdAt, endBeforeIso),
          getWidgetConversationCond(conversation, workspaceId),
        ),
      ),
    db
      .select({ count: sql<number>`count(distinct ${contact.id})` })
      .from(contact)
      .where(
        and(
          eq(contact.workspaceId, workspaceId),
          eq(contact.source, "WIDGET"),
          gte(contact.capturedAt, startIso),
          lt(contact.capturedAt, endBeforeIso),
        ),
      ),
    db
      .select({ count: sql<number>`count(distinct ${contact.id})` })
      .from(contact)
      .where(
        and(
          eq(contact.workspaceId, workspaceId),
          eq(contact.source, "WIDGET"),
          gte(contact.capturedAt, prevStartIso),
          lt(contact.capturedAt, prevEndBeforeIso),
        ),
      ),
    db
      .select({ count: sql<number>`count(distinct ${contact.id})` })
      .from(contact)
      .innerJoin(
        conversation,
        and(eq(conversation.contactId, contact.id), eq(conversation.workspaceId, workspaceId)),
      )
      .where(
        and(
          eq(contact.workspaceId, workspaceId),
          eq(contact.source, "WIDGET"),
          gte(contact.capturedAt, startIso),
          lt(contact.capturedAt, endBeforeIso),
          getWidgetConversationCond(conversation, workspaceId),
          gte(conversation.createdAt, startIso),
          lt(conversation.createdAt, endBeforeIso),
        ),
      ),
    db
      .select({ status: approvalRequest.status, count: sql<number>`count(*)` })
      .from(approvalRequest)
      .where(
        and(
          eq(approvalRequest.workspaceId, workspaceId),
          gte(approvalRequest.createdAt, startIso),
          lt(approvalRequest.createdAt, endBeforeIso),
        ),
      )
      .groupBy(approvalRequest.status),
    db
      .select({
        status: integrationAction.status,
        isApprovalLinked: isApprovalLinkedExpr,
        count: sql<number>`count(*)`,
      })
      .from(integrationAction)
      .where(
        and(
          eq(integrationAction.workspaceId, workspaceId),
          gte(integrationAction.createdAt, startIso),
          lt(integrationAction.createdAt, endBeforeIso),
        ),
      )
      .groupBy(integrationAction.status, isApprovalLinkedExpr),
    db
      .select({ status: document.status, count: sql<number>`count(*)` })
      .from(document)
      .where(eq(document.workspaceId, workspaceId))
      .groupBy(document.status),
    db
      .select({ enabled: qaPair.enabled, count: sql<number>`count(*)` })
      .from(qaPair)
      .where(eq(qaPair.workspaceId, workspaceId))
      .groupBy(qaPair.enabled),
    db
      .select({
        priority: conversation.priority,
        assignedMemberId: conversation.assignedMemberId,
      })
      .from(conversation)
      .where(
        and(
          getWidgetConversationCond(conversation, workspaceId),
          inArray(conversation.status, ["OPEN", "ASSIGNED", "ESCALATED"]),
        ),
      ),
  ]);

  const csatPositiveConvIds = new Set(
    currentCsatRows.filter((r) => r.rating >= 4).map((r) => r.conversationId),
  );
  const current = aggregatePeriod(currentConversations, validTimezone, csatPositiveConvIds);
  const previous = aggregatePeriod(previousConversations, validTimezone, new Set());
  const knowledgeGaps = buildKnowledgeGapSummary(current.unansweredQuestions, gapReviews, 25);

  const currentResolutionRate =
    current.aiHandledConversations > 0
      ? (current.aiResolvedConversations / current.aiHandledConversations) * 100
      : 0;
  const previousResolutionRate =
    previous.aiHandledConversations > 0
      ? (previous.aiResolvedConversations / previous.aiHandledConversations) * 100
      : 0;

  const currentInvolvementRate =
    current.totalConversations > 0
      ? (current.aiHandledConversations / current.totalConversations) * 100
      : 0;
  const previousInvolvementRate =
    previous.totalConversations > 0
      ? (previous.aiHandledConversations / previous.totalConversations) * 100
      : 0;

  const currentEscalationRate =
    current.aiHandledConversations > 0
      ? (current.aiEscalatedConversations / current.aiHandledConversations) * 100
      : 0;
  const previousEscalationRate =
    previous.aiHandledConversations > 0
      ? (previous.aiEscalatedConversations / previous.aiHandledConversations) * 100
      : 0;

  const currentGroundedTotal = current.groundedReplies + current.noMatchReplies;
  const previousGroundedTotal = previous.groundedReplies + previous.noMatchReplies;
  const currentGroundedRate =
    currentGroundedTotal > 0 ? (current.groundedReplies / currentGroundedTotal) * 100 : 0;
  const previousGroundedRate =
    previousGroundedTotal > 0 ? (previous.groundedReplies / previousGroundedTotal) * 100 : 0;

  const currentLeads = Number(currentLeadsRows[0]?.count ?? 0);
  const previousLeads = Number(previousLeadsRows[0]?.count ?? 0);
  const currentConvertedLeads = Number(currentConvertedLeadsRows[0]?.count ?? 0);
  const leadConversionRate =
    current.totalConversations > 0
      ? Math.min(100, (currentConvertedLeads / current.totalConversations) * 100)
      : 0;

  const csatSummary = buildCsatSummary(currentCsatRows);
  const currentCsatValid = currentCsatRows.filter(
    (r) => Number.isInteger(r.rating) && r.rating >= 1 && r.rating <= 5,
  );
  const currentCsatPositiveRate =
    currentCsatValid.length > 0
      ? (currentCsatValid.filter((r) => r.rating >= 4).length / currentCsatValid.length) * 100
      : 0;
  const prevCsatValid = previousCsatRows.filter(
    (r) => Number.isInteger(r.rating) && r.rating >= 1 && r.rating <= 5,
  );
  const prevCsatPositiveRate =
    prevCsatValid.length > 0
      ? (prevCsatValid.filter((r) => r.rating >= 4).length / prevCsatValid.length) * 100
      : 0;

  const qaQuality = buildQaQuality(qaEvalRows, current.sparkResolvedByConvId);

  const openBacklog: OpenBacklogSummary = {
    total: openBacklogRows.length,
    urgent: openBacklogRows.filter((r) => r.priority === "URGENT").length,
    high: openBacklogRows.filter((r) => r.priority === "HIGH").length,
    unassigned: openBacklogRows.filter((r) => r.assignedMemberId === null).length,
  };

  let approvedCount = 0;
  let rejectedCount = 0;
  let pendingCount = 0;
  for (const row of approvalRows) {
    const c = Number(row.count);
    if (row.status === "APPROVED") approvedCount += c;
    else if (row.status === "REJECTED") rejectedCount += c;
    else if (row.status === "PENDING") pendingCount += c;
  }
  let actionFailed = 0;
  let actionTotal = 0;
  let autoActionTotal = 0;
  let autoExecuted = 0;
  for (const row of actionRows) {
    const c = Number(row.count);
    const isApprovalLinked = Number(row.isApprovalLinked) === 1;
    actionTotal += c;
    if (row.status === "FAILED") actionFailed += c;
    if (!isApprovalLinked) {
      autoActionTotal += c;
      if (row.status === "COMPLETED") autoExecuted += c;
    }
  }
  const approvalTotal = approvedCount + rejectedCount + pendingCount;
  const toolActions: ToolActionsSummary = {
    total: Math.max(actionTotal, autoActionTotal + approvalTotal),
    approved: approvedCount,
    rejected: rejectedCount,
    pending: pendingCount,
    autoExecuted,
    failed: actionFailed,
  };

  let totalSources = 0;
  let readySources = 0;
  for (const row of docStatusRows) {
    const c = Number(row.count);
    totalSources += c;
    if (row.status === "READY") readySources += c;
  }
  let totalQaPairs = 0;
  let enabledQaPairs = 0;
  for (const row of qaPairStatusRows) {
    const c = Number(row.count);
    totalQaPairs += c;
    if (row.enabled) enabledQaPairs += c;
  }
  const knowledgeInventory: KnowledgeInventorySummary = {
    readySources,
    totalSources,
    enabledQaPairs,
    totalQaPairs,
  };

  const feedbackBreakdown: FeedbackBreakdown = {
    positive: current.feedbackPositive,
    negative: current.feedbackNegative,
    reasons: toBreakdown(current.feedbackReasonCounts),
  };

  return {
    dateRange: {
      start: range.startDate,
      end: range.endDate,
    },
    previousDateRange: {
      start: range.previousStartDate,
      end: range.previousEndDate,
    },
    kpis: {
      totalConversations: toMetric(current.totalConversations, previous.totalConversations),
      uniqueUsers: toMetric(current.uniqueUserCount, previous.uniqueUserCount),
      closedConversations: toMetric(current.closedConversations, previous.closedConversations),
      aiResolutionRate: {
        ...toMetric(currentResolutionRate, previousResolutionRate),
        changePercent:
          current.aiHandledConversations > 0 && previous.aiHandledConversations > 0
            ? toMetric(currentResolutionRate, previousResolutionRate).changePercent
            : null,
        eligible: current.aiHandledConversations,
        resolved: current.aiResolvedConversations,
        formatted:
          current.aiHandledConversations > 0 ? `${Math.round(currentResolutionRate)}%` : "—",
        previousFormatted:
          previous.aiHandledConversations > 0 ? `${Math.round(previousResolutionRate)}%` : "—",
      },
      aiInvolvementRate: {
        ...toMetric(currentInvolvementRate, previousInvolvementRate),
        changePercent:
          current.totalConversations > 0 && previous.totalConversations > 0
            ? toMetric(currentInvolvementRate, previousInvolvementRate).changePercent
            : null,
        involved: current.aiHandledConversations,
        total: current.totalConversations,
        formatted: current.totalConversations > 0 ? `${Math.round(currentInvolvementRate)}%` : "—",
        previousFormatted:
          previous.totalConversations > 0 ? `${Math.round(previousInvolvementRate)}%` : "—",
      },
      escalationRate: {
        ...toMetric(currentEscalationRate, previousEscalationRate),
        changePercent:
          current.aiHandledConversations > 0 && previous.aiHandledConversations > 0
            ? toMetric(currentEscalationRate, previousEscalationRate).changePercent
            : null,
        escalated: current.aiEscalatedConversations,
        eligible: current.aiHandledConversations,
        formatted:
          current.aiHandledConversations > 0 ? `${Math.round(currentEscalationRate)}%` : "—",
        previousFormatted:
          previous.aiHandledConversations > 0 ? `${Math.round(previousEscalationRate)}%` : "—",
      },
      avgAiResponseTime: {
        ...toMetric(current.avgAiResponseTimeMs, previous.avgAiResponseTimeMs),
        samples: current.aiResponseSamples,
        formatted:
          current.aiResponseSamples > 0 ? formatDuration(current.avgAiResponseTimeMs) : "—",
        previousFormatted:
          previous.aiResponseSamples > 0 ? formatDuration(previous.avgAiResponseTimeMs) : "—",
        changePercent:
          current.aiResponseSamples > 0 && previous.aiResponseSamples > 0
            ? toMetric(current.avgAiResponseTimeMs, previous.avgAiResponseTimeMs).changePercent
            : null,
      },
      medianAiResponseTime: {
        ...toMetric(current.medianAiResponseTimeMs, previous.medianAiResponseTimeMs),
        samples: current.aiResponseSamples,
        p95Ms: current.p95AiResponseTimeMs,
        p95Formatted:
          current.aiResponseSamples > 0 ? formatDuration(current.p95AiResponseTimeMs) : "—",
        formatted:
          current.aiResponseSamples > 0 ? formatDuration(current.medianAiResponseTimeMs) : "—",
        previousFormatted:
          previous.aiResponseSamples > 0 ? formatDuration(previous.medianAiResponseTimeMs) : "—",
        changePercent:
          current.aiResponseSamples > 0 && previous.aiResponseSamples > 0
            ? toMetric(current.medianAiResponseTimeMs, previous.medianAiResponseTimeMs)
                .changePercent
            : null,
      },
      teamFirstResponseTime: {
        ...toMetric(current.medianTeamFrtMs, previous.medianTeamFrtMs),
        samples: current.teamFrtSamples,
        p95Ms: current.p95TeamFrtMs,
        p95Formatted: current.teamFrtSamples > 0 ? formatDuration(current.p95TeamFrtMs) : "—",
        formatted: current.teamFrtSamples > 0 ? formatDuration(current.medianTeamFrtMs) : "—",
        previousFormatted:
          previous.teamFrtSamples > 0 ? formatDuration(previous.medianTeamFrtMs) : "—",
        changePercent:
          current.teamFrtSamples > 0 && previous.teamFrtSamples > 0
            ? toMetric(current.medianTeamFrtMs, previous.medianTeamFrtMs).changePercent
            : null,
      },
      medianResolutionTime: {
        ...toMetric(current.medianResolutionTimeMs, previous.medianResolutionTimeMs),
        resolvedCount: current.resolutionSamples,
        formatted:
          current.resolutionSamples > 0 ? formatDuration(current.medianResolutionTimeMs) : "—",
        previousFormatted:
          previous.resolutionSamples > 0 ? formatDuration(previous.medianResolutionTimeMs) : "—",
        changePercent:
          current.resolutionSamples > 0 && previous.resolutionSamples > 0
            ? toMetric(current.medianResolutionTimeMs, previous.medianResolutionTimeMs)
                .changePercent
            : null,
      },
      leadsCaptured: {
        ...toMetric(currentLeads, previousLeads),
        conversionRate: leadConversionRate,
        formattedRate: current.totalConversations > 0 ? `${Math.round(leadConversionRate)}%` : "—",
      },
      groundedAnswerRate: {
        ...toMetric(currentGroundedRate, previousGroundedRate),
        grounded: current.groundedReplies,
        noMatch: current.noMatchReplies,
        totalEvaluated: currentGroundedTotal,
        formatted: currentGroundedTotal > 0 ? `${Math.round(currentGroundedRate)}%` : "—",
        previousFormatted: previousGroundedTotal > 0 ? `${Math.round(previousGroundedRate)}%` : "—",
        changePercent:
          currentGroundedTotal > 0 && previousGroundedTotal > 0
            ? toMetric(currentGroundedRate, previousGroundedRate).changePercent
            : null,
      },
      satisfactionScore: {
        ...toMetric(current.satisfactionScore, previous.satisfactionScore),
        formatted: current.feedbackTotal > 0 ? formatDecimal(current.satisfactionScore, 1) : "—",
        changePercent:
          current.feedbackTotal > 0 && previous.feedbackTotal > 0
            ? toMetric(current.satisfactionScore, previous.satisfactionScore).changePercent
            : null,
        max: 5,
        responses: current.feedbackTotal,
      },
      csatScore: {
        ...toMetric(currentCsatPositiveRate, prevCsatPositiveRate),
        average: csatSummary.average,
        positiveRate: csatSummary.positiveRate,
        total: csatSummary.total,
        formatted: csatSummary.positiveRate !== null ? `${csatSummary.positiveRate}%` : "—",
        previousFormatted: prevCsatValid.length > 0 ? `${Math.round(prevCsatPositiveRate)}%` : "—",
        changePercent:
          currentCsatValid.length > 0 && prevCsatValid.length > 0
            ? toMetric(currentCsatPositiveRate, prevCsatPositiveRate).changePercent
            : null,
      },
    },
    conversationsOverTime: buildTimeSeries(range.startDate, range.endDate, current.dailyCounts),
    outcomesOverTime: buildOutcomesSeries(range.startDate, range.endDate, current.dailyOutcomes),
    responseTimeOverTime: buildResponseTimeSeries(
      range.startDate,
      range.endDate,
      current.dailyAiResponseSamples,
    ),
    resolutionFunnel: current.funnel,
    conversationsByHandler: toBreakdown(current.handlingCounts),
    conversationsBySource: toBreakdown(current.sourceCounts),
    conversationsByStatus: toBreakdown(current.statusCounts),
    conversationsByPriority: toBreakdown(current.priorityCounts, PRIORITY_ORDER),
    openBacklog,
    peakActivity: buildPeakActivity(current.heatmapCounts),
    topQuestions: current.topQuestions,
    negativeFeedback: current.negativeFeedback,
    feedbackBreakdown,
    knowledgeGaps,
    qaQuality,
    csatSummary,
    topCitedSources: current.topCitedSources,
    toolActions,
    knowledgeInventory,
    userEngagement: {
      messagesSent: toMetric(current.messagesSent, previous.messagesSent),
      messagesReceived: toMetric(current.messagesReceived, previous.messagesReceived),
      engagementRate: {
        ...toMetric(current.engagementRate, previous.engagementRate),
        formatted: formatPercent(current.engagementRate),
      },
      conversationsPerUser: {
        ...toMetric(current.conversationsPerUser, previous.conversationsPerUser),
        formatted: formatDecimal(current.conversationsPerUser, 1),
      },
    },
    satisfactionOverTime: buildSatisfactionSeries(
      range.startDate,
      range.endDate,
      current.dailySatisfaction,
    ),
  };
}
