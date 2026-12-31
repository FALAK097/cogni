export type MetricComparison = {
  value: number;
  previousValue: number;
  changePercent: number | null;
};

export type FormattedMetricComparison = MetricComparison & {
  formatted: string;
  previousFormatted?: string;
};

export type DashboardDateRange = {
  /** Inclusive calendar dates (YYYY-MM-DD) in the workspace timezone. */
  start: string;
  end: string;
};

export type TimeSeriesPoint = {
  date: string;
  count: number;
};

export type OutcomeTimeSeriesPoint = {
  date: string;
  sparkResolved: number;
  escalated: number;
  open: number;
  teamOnly: number;
  noReply: number;
  resolutionRate: number | null;
};

export type ResponseTimePoint = {
  date: string;
  medianMs: number | null;
  samples: number;
};

export type ResolutionFunnel = {
  confirmedResolved: number;
  assumedResolved: number;
  handedOff: number;
  inProgress: number;
  teamOnly: number;
  noReply: number;
  total: number;
};

export type OpenBacklogSummary = {
  total: number;
  urgent: number;
  high: number;
  unassigned: number;
};

export type PeakActivityCell = {
  /** 0 = Mon ... 6 = Sun */
  dayOfWeek: number;
  /** 0 = 12a–4a, 1 = 4a–8a, 2 = 8a–12p, 3 = 12p–4p, 4 = 4p–8p, 5 = 8p–12a */
  blockIndex: number;
  count: number;
};

export type PeakActivityHeatmap = {
  cells: PeakActivityCell[];
  maxCount: number;
  peakLabel: string | null;
};

export type BreakdownItem = {
  label: string;
  count: number;
  percentage: number;
};

export type TopQuestion = {
  question: string;
  count: number;
  conversationId: string;
};

export type SatisfactionPoint = {
  date: string;
  score: number | null;
  responses: number;
};

export type NegativeFeedbackItem = {
  conversationId: string;
  question: string;
  response: string;
  reason: string | null;
  feedbackAt: string;
};

export type FeedbackBreakdown = {
  positive: number;
  negative: number;
  reasons: BreakdownItem[];
};

export type UnansweredQuestionItem = {
  conversationId: string;
  question: string;
  askedAt: string;
  count: number;
};

export type KnowledgeGapReviewStatus = "OPEN" | "RESOLVED" | "IGNORED";

export type KnowledgeGapSignal = "UNANSWERED" | "NO_SOURCE_MATCH";

export type KnowledgeGapItem = UnansweredQuestionItem & {
  status: KnowledgeGapReviewStatus;
  signals: KnowledgeGapSignal[];
};

export type KnowledgeGapSummary = {
  open: KnowledgeGapItem[];
  resolved: KnowledgeGapItem[];
  ignored: KnowledgeGapItem[];
  counts: { open: number; resolved: number; ignored: number };
};

export type TopicPerformanceItem = {
  topic: string;
  label: string;
  count: number;
  percentage: number;
  sparkResolutionRate: number | null;
  avgHelpfulness: number | null;
  lowScoreCount: number;
};

export type QaQualitySummary = {
  evaluatedCount: number;
  avgHelpfulness: number | null;
  avgGrounding: number | null;
  lowScoreCount: number;
  lowScoreRate: number | null;
  sentiment: BreakdownItem[];
  escalationOutcomes: BreakdownItem[];
  reasonCodes: BreakdownItem[];
  topics: TopicPerformanceItem[];
};

export type CsatHandlerItem = {
  label: string;
  positiveRate: number;
  average: number;
  total: number;
};

export type CsatSummaryData = {
  average: number | null;
  positiveRate: number | null;
  total: number;
  distribution: { 1: number; 2: number; 3: number; 4: number; 5: number };
  comments: Array<{
    id: string;
    rating: number;
    comment: string;
    createdAt: string;
  }>;
  byHandler: CsatHandlerItem[];
};

export type CitedSourceItem = {
  documentId: string;
  title: string;
  citations: number;
  conversations: number;
  positiveFeedback: number;
  negativeFeedback: number;
  handoffRate: number;
};

export type ToolActionsSummary = {
  total: number;
  approved: number;
  rejected: number;
  pending: number;
  autoExecuted: number;
  failed: number;
};

export type KnowledgeInventorySummary = {
  readySources: number;
  totalSources: number;
  enabledQaPairs: number;
  totalQaPairs: number;
};

export type DashboardAnalytics = {
  dateRange: DashboardDateRange;
  previousDateRange: DashboardDateRange;
  kpis: {
    totalConversations: MetricComparison;
    uniqueUsers: MetricComparison;
    closedConversations: MetricComparison;
    aiResolutionRate: FormattedMetricComparison & { eligible: number; resolved: number };
    aiInvolvementRate: FormattedMetricComparison & { involved: number; total: number };
    escalationRate: FormattedMetricComparison & { escalated: number; eligible: number };
    avgAiResponseTime: FormattedMetricComparison & { samples: number };
    medianAiResponseTime: FormattedMetricComparison & {
      p95Ms: number;
      p95Formatted: string;
      samples: number;
    };
    teamFirstResponseTime: FormattedMetricComparison & {
      p95Ms: number;
      p95Formatted: string;
      samples: number;
    };
    medianResolutionTime: FormattedMetricComparison & { resolvedCount: number };
    leadsCaptured: MetricComparison & { conversionRate: number; formattedRate: string };
    groundedAnswerRate: FormattedMetricComparison & {
      grounded: number;
      noMatch: number;
      totalEvaluated: number;
    };
    satisfactionScore: FormattedMetricComparison & { max: number; responses: number };
    csatScore: FormattedMetricComparison & {
      average: number | null;
      positiveRate: number | null;
      total: number;
    };
  };
  conversationsOverTime: TimeSeriesPoint[];
  outcomesOverTime: OutcomeTimeSeriesPoint[];
  responseTimeOverTime: ResponseTimePoint[];
  resolutionFunnel: ResolutionFunnel;
  conversationsBySource: BreakdownItem[];
  conversationsByHandler: BreakdownItem[];
  conversationsByStatus: BreakdownItem[];
  conversationsByPriority: BreakdownItem[];
  openBacklog: OpenBacklogSummary;
  peakActivity: PeakActivityHeatmap;
  topQuestions: TopQuestion[];
  negativeFeedback: NegativeFeedbackItem[];
  feedbackBreakdown: FeedbackBreakdown;
  knowledgeGaps: KnowledgeGapSummary;
  qaQuality: QaQualitySummary;
  csatSummary: CsatSummaryData;
  topCitedSources: CitedSourceItem[];
  toolActions: ToolActionsSummary;
  knowledgeInventory: KnowledgeInventorySummary;
  userEngagement: {
    messagesSent: MetricComparison;
    messagesReceived: MetricComparison;
    engagementRate: FormattedMetricComparison;
    conversationsPerUser: FormattedMetricComparison;
  };
  satisfactionOverTime: SatisfactionPoint[];
};
