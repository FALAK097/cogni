import { formatLeadStatus, formatLeadUrgency, isUrgentLevel } from "@/features/leads/constants";
import { cn } from "@/lib/utils";

const STATUS_TONES: Record<string, string> = {
  NEW: "bg-accent text-primary",
  CONTACTED: "bg-muted text-foreground",
  BOOKED: "bg-success-muted text-success",
  WON: "bg-success-muted text-success",
  LOST: "bg-muted text-muted-foreground",
};

export function LeadStatusPill({ status, className }: { status: string; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-md px-2 py-0.5 text-[11px] font-medium whitespace-nowrap",
        STATUS_TONES[status] ?? "bg-muted text-foreground",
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
        "inline-flex items-center rounded-md px-2 py-0.5 text-[11px] font-medium whitespace-nowrap",
        urgent ? "bg-tag-bg text-tag-fg" : "bg-muted text-muted-foreground",
        className,
      )}
    >
      {formatLeadUrgency(urgency)}
    </span>
  );
}
