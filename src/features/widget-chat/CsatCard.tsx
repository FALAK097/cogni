import { Loader2, X } from "@/components/icons";
import { Textarea } from "@/components/ui/textarea";

const RATINGS = [1, 2, 3, 4, 5] as const;

export function CsatCard({
  primaryColor,
  inkColor,
  rating,
  comment,
  submitting,
  error,
  onRatingChange,
  onCommentChange,
  onSubmit,
  onDismiss,
}: {
  primaryColor: string;
  inkColor: string;
  rating: number | null;
  comment: string;
  submitting: boolean;
  error: string | null;
  onRatingChange: (rating: number) => void;
  onCommentChange: (comment: string) => void;
  onSubmit: () => void;
  onDismiss: () => void;
}) {
  return (
    <section
      aria-label="Conversation feedback"
      aria-busy={submitting}
      className="rounded-2xl bg-current/[0.045] p-3.5"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="text-sm font-semibold">How did we do?</div>
        <button
          type="button"
          onClick={onDismiss}
          disabled={submitting}
          aria-label="Dismiss feedback"
          className="flex size-11 shrink-0 items-center justify-center rounded-xl opacity-60 transition-[background-color,opacity,transform] duration-150 ease-out hover:bg-current/[0.06] hover:opacity-100 focus-visible:ring-2 focus-visible:ring-current focus-visible:outline-none active:scale-[0.97] disabled:pointer-events-none disabled:opacity-40"
        >
          <X className="size-4" aria-hidden="true" />
        </button>
      </div>
      <fieldset
        className="m-0 mt-1 flex min-w-0 items-center gap-1.5 border-0 p-0"
        aria-label="Rate your conversation from 1 to 5"
      >
        {RATINGS.map((value) => {
          const selected = rating === value;
          return (
            <button
              key={value}
              type="button"
              disabled={submitting}
              aria-label={`Rate ${value} out of 5`}
              aria-pressed={selected}
              onClick={() => onRatingChange(value)}
              className="flex size-11 items-center justify-center rounded-xl bg-current/[0.055] text-sm font-semibold transition-[background-color,color,transform] duration-150 ease-out hover:bg-current/[0.09] focus-visible:ring-2 focus-visible:ring-current focus-visible:outline-none active:scale-[0.97] disabled:pointer-events-none disabled:opacity-60"
              style={selected ? { backgroundColor: primaryColor, color: inkColor } : undefined}
            >
              {value}
            </button>
          );
        })}
      </fieldset>
      {rating !== null ? (
        <div className="mt-3 space-y-2">
          <Textarea
            value={comment}
            disabled={submitting}
            onChange={(event) => onCommentChange(event.target.value)}
            placeholder="Add a comment (optional)"
            aria-label="Comment"
            rows={2}
            maxLength={1_000}
            className="chat-scrollbar min-h-11 w-full resize-none rounded-xl border-0 bg-white/85 px-3 py-2.5 text-base text-[#121a36] shadow-none placeholder:text-current/35 focus-visible:ring-2 focus-visible:ring-current sm:text-sm md:text-sm"
          />
          {error ? (
            <p role="alert" className="text-xs font-medium text-red-700">
              {error}
            </p>
          ) : null}
          <button
            type="button"
            onClick={onSubmit}
            disabled={submitting}
            className="flex min-h-11 w-full items-center justify-center gap-1.5 rounded-xl px-4 text-sm font-semibold transition-[opacity,transform] duration-150 ease-out hover:opacity-90 focus-visible:ring-2 focus-visible:ring-current focus-visible:outline-none active:scale-[0.97] disabled:pointer-events-none disabled:opacity-60"
            style={{ backgroundColor: primaryColor, color: inkColor }}
          >
            {submitting ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : null}
            {submitting ? "Sending…" : "Send feedback"}
          </button>
        </div>
      ) : null}
    </section>
  );
}
