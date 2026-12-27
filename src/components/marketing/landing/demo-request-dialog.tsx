import { useState, type FormEvent } from "react";
import { toast } from "sonner";

import { CogniMascot } from "@/components/brand/cogni-mascot";
import { Loader2, X } from "@/components/icons";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { submitDemoRequest } from "@/features/demo-requests/server";
import { TRADE_VERTICALS, type TradeVertical } from "@/lib/brand";

const DEMO_TRADE_OPTIONS = TRADE_VERTICALS.map((value) => ({
  value,
  label: value
    .toLowerCase()
    .split("_")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" "),
}));

export function DemoRequestDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const [businessName, setBusinessName] = useState("");
  const [websiteUrl, setWebsiteUrl] = useState("");
  const [contactName, setContactName] = useState("");
  const [email, setEmail] = useState("");
  const [trade, setTrade] = useState<TradeVertical>("ROOFING");
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitting(true);
    try {
      const normalizedUrl = websiteUrl.trim().startsWith("http")
        ? websiteUrl.trim()
        : `https://${websiteUrl.trim()}`;
      const result = await submitDemoRequest({
        data: {
          businessName,
          websiteUrl: normalizedUrl,
          contactName,
          email,
          trade,
          notes: notes.trim() || undefined,
        },
      });
      toast.success(result.message);
      setBusinessName("");
      setWebsiteUrl("");
      setContactName("");
      setEmail("");
      setNotes("");
      onOpenChange(false);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not send request.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        showCloseButton={false}
        className="max-h-[calc(100dvh-2rem)] overflow-y-auto overscroll-contain border-0 bg-background shadow-none ring-0 sm:max-w-md"
      >
        <DialogClose
          render={
            <Button
              type="button"
              variant="ghost"
              size="icon-lg"
              className="absolute top-4 right-4 bg-secondary text-foreground transition-[background-color,transform] duration-150 ease-out hover:bg-surface-rail active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary motion-reduce:transition-none motion-reduce:active:scale-100"
            />
          }
        >
          <X size={18} />
          <span className="sr-only">Close</span>
        </DialogClose>
        <DialogHeader className="pr-10">
          <DialogTitle className="flex items-center gap-2 font-display">
            <CogniMascot size={24} mood="happy" trackCursor={false} />
            Request a walkthrough
          </DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="demo-business">Business name</Label>
            <Input
              id="demo-business"
              required
              autoComplete="organization"
              disabled={submitting}
              placeholder="Summit Roofing Co."
              className="min-h-11 border-0 bg-muted text-base sm:text-sm"
              value={businessName}
              onChange={(e) => setBusinessName(e.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="demo-website">Website</Label>
            <Input
              id="demo-website"
              required
              inputMode="url"
              autoComplete="url"
              autoCapitalize="none"
              spellCheck={false}
              disabled={submitting}
              placeholder="https://summitroofing.com"
              className="min-h-11 border-0 bg-muted text-base sm:text-sm"
              value={websiteUrl}
              onChange={(e) => setWebsiteUrl(e.target.value)}
            />
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="demo-name">Your name</Label>
              <Input
                id="demo-name"
                required
                autoComplete="name"
                disabled={submitting}
                placeholder="Alex Morgan"
                className="min-h-11 border-0 bg-muted text-base sm:text-sm"
                value={contactName}
                onChange={(e) => setContactName(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="demo-trade">Trade</Label>
              <Select
                value={trade}
                disabled={submitting}
                items={DEMO_TRADE_OPTIONS}
                onValueChange={(value) => {
                  if (typeof value === "string") setTrade(value as TradeVertical);
                }}
              >
                <SelectTrigger
                  id="demo-trade"
                  className="h-11 w-full min-w-0 rounded-xl border-0 bg-muted px-3 text-base shadow-none focus-visible:border-transparent focus-visible:ring-2 focus-visible:ring-ring data-[size=default]:h-11 sm:text-sm"
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="rounded-xl bg-popover shadow-none ring-0">
                  {DEMO_TRADE_OPTIONS.map((option) => (
                    <SelectItem key={option.value} value={option.value} className="min-h-11">
                      {option.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="demo-email">Email</Label>
            <Input
              id="demo-email"
              type="email"
              required
              autoComplete="email"
              inputMode="email"
              autoCapitalize="none"
              spellCheck={false}
              disabled={submitting}
              placeholder="alex@summitroofing.com"
              className="min-h-11 border-0 bg-muted text-base sm:text-sm"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="demo-notes">Notes</Label>
            <Textarea
              id="demo-notes"
              rows={2}
              disabled={submitting}
              placeholder="Jobber, Housecall Pro, emergency hours"
              className="border-0 bg-muted text-base sm:text-sm"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </div>
          <Button
            type="submit"
            className="min-h-11 w-full transition-[transform,background-color,color] duration-150 ease-out active:scale-[0.97]"
            disabled={submitting}
            aria-busy={submitting}
          >
            {submitting ? (
              <>
                <Loader2 className="size-4 animate-spin" />
                Sending…
              </>
            ) : (
              "Send request"
            )}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
