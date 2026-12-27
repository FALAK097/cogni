import { formatLeadStatus, formatLeadUrgency, isUrgentLevel } from "@/features/leads/constants";
import { cn } from "@/lib/utils";

export function LeadStatusPill({ status, className }: { status: string; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-md bg-muted px-2 py-0.5 text-[11px] font-medium text-foreground",
        className,
      )}
    >
      {formatLeadStatus(status)}
    </span>
  );
}

export function LeadUrgencyPill({ urgency, className }: { urgency: string; className?: string }) {
  const urgent = isUrgentLevel(urgency);
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-md px-2 py-0.5 text-[11px] font-medium",
        urgent ? "bg-tag-bg text-tag-fg" : "bg-muted text-muted-foreground",
        className,
      )}
    >
      {formatLeadUrgency(urgency)}
    </span>
  );
}
