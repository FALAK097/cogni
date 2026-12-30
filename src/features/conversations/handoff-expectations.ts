export type ConversationHandoffStatus = {
  state: "bot" | "queued" | "assigned" | "closed";
  label: string;
  description: string;
  isEscalated: boolean;
  isAiPaused: boolean;
  assigneeName: string | null;
};

export function getConversationHandoffStatus(conversation: {
  status?: string | null;
  aiPaused?: boolean | null;
  assigneeName?: string | null;
}): ConversationHandoffStatus {
  if (conversation.status === "CLOSED") {
    return {
      state: "closed",
      label: "Resolved",
      description: "Conversation has been closed.",
      isEscalated: false,
      isAiPaused: Boolean(conversation.aiPaused),
      assigneeName: conversation.assigneeName ?? null,
    };
  }

  const isEscalated = conversation.status === "ESCALATED";
  const isAiPaused = Boolean(conversation.aiPaused);

  if (isEscalated || isAiPaused) {
    if (conversation.assigneeName) {
      return {
        state: "assigned",
        label: `Assigned to ${conversation.assigneeName}`,
        description: `${conversation.assigneeName} is reviewing this conversation. Spark replies are paused.`,
        isEscalated,
        isAiPaused,
        assigneeName: conversation.assigneeName,
      };
    }
    return {
      state: "queued",
      label: "Human handoff requested",
      description: "Visitor requested a human teammate. Unassigned in queue.",
      isEscalated,
      isAiPaused,
      assigneeName: null,
    };
  }

  return {
    state: "bot",
    label: "Spark active",
    description: "Spark is responding to visitor inquiries using published knowledge.",
    isEscalated: false,
    isAiPaused: false,
    assigneeName: conversation.assigneeName ?? null,
  };
}
