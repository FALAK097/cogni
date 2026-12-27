import { X } from "@/components/icons";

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
    <section aria-label="Conversation feedback" className="rounded-2xl bg-black/[0.045] p-3.5">
      <div className="flex items-center justify-between gap-2">
        <div className="text-sm font-semibold">How did we do?</div>
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss feedback"
          className="flex size-11 shrink-0 items-center justify-center rounded-xl opacity-55 transition-[background-color,opacity,transform] duration-150 ease-out hover:bg-black/[0.06] hover:opacity-100 focus-visible:ring-2 focus-visible:ring-current active:scale-[0.95] sm:size-9"
        >
          <X className="size-4" />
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
              aria-label={`Rate ${value} out of 5`}
              aria-pressed={selected}
              onClick={() => onRatingChange(value)}
              className="flex size-11 items-center justify-center rounded-xl bg-black/[0.055] text-sm font-semibold transition-[background-color,color,transform] duration-150 ease-out hover:bg-black/[0.09] focus-visible:ring-2 focus-visible:ring-current active:scale-[0.95]"
              style={selected ? { backgroundColor: primaryColor, color: inkColor } : undefined}
            >
              {value}
            </button>
          );
        })}
      </fieldset>
      {rating !== null ? (
        <div className="mt-3 space-y-2">
          <textarea
            value={comment}
            onChange={(event) => onCommentChange(event.target.value)}
            placeholder="Add a comment (optional)"
            aria-label="Comment"
            rows={2}
            maxLength={1_000}
            className="chat-scrollbar min-h-11 w-full resize-none rounded-xl bg-white/80 px-3 py-2.5 text-base text-[#151b17] outline-none placeholder:text-black/35 focus-visible:ring-2 focus-visible:ring-current sm:text-sm"
            style={{ boxShadow: "none" }}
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
            className="min-h-11 w-full rounded-xl px-4 text-sm font-semibold transition-[opacity,transform] duration-150 ease-out hover:opacity-90 focus-visible:ring-2 focus-visible:ring-current active:scale-[0.98] disabled:opacity-50"
            style={{ backgroundColor: primaryColor, color: inkColor }}
          >
            {submitting ? "Sending…" : "Send feedback"}
          </button>
        </div>
      ) : null}
    </section>
  );
}
