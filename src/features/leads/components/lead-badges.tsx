import { Badge } from "@/components/ui/badge";
import { formatLeadStatus, formatLeadUrgency, isUrgentLevel } from "@/features/leads/constants";
import { cn } from "@/lib/utils";

const STATUS_VARIANTS: Record<string, "info" | "secondary" | "success"> = {
  NEW: "info",
  CONTACTED: "secondary",
  BOOKED: "success",
  WON: "success",
  LOST: "secondary",
};

export function LeadStatusPill({ status, className }: { status: string; className?: string }) {
  return (
    <Badge
      variant={STATUS_VARIANTS[status] ?? "secondary"}
      className={cn(status === "LOST" && "text-muted-foreground", className)}
    >
      {formatLeadStatus(status)}
    </Badge>
  );
}

export function LeadUrgencyPill({ urgency, className }: { urgency: string; className?: string }) {
  const urgent = isUrgentLevel(urgency);
  return (
    <Badge
      variant={urgent ? "warning" : "secondary"}
      className={cn(!urgent && "text-muted-foreground", className)}
    >
      {formatLeadUrgency(urgency)}
    </Badge>
  );
}
