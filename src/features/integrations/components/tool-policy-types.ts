export type ToolPolicyItem = {
  provider: string;
  toolName: string;
  label: string;
  description: string;
  riskLevel: string;
  requiresConnection: boolean;
  enabled: boolean;
  executionMode: "AUTO" | "APPROVAL";
};
