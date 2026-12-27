import { useState, type FormEvent } from "react";
import { toast } from "sonner";

import { CogniMascot } from "@/components/brand/cogni-mascot";
import { Check, Loader2, Mail, Send } from "@/components/icons";
import { Button } from "@/components/ui/button";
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
import { submitContactInquiry } from "@/features/contact/server";
import type { ContactTopic } from "@/features/contact/topics";
import { BRAND } from "@/lib/brand";

const TOPIC_OPTIONS: Array<{ value: ContactTopic; label: string }> = [
  { value: "Book a walkthrough", label: "Book a walkthrough" },
  { value: "Product question", label: "Product question" },
  { value: "Partnership", label: "Partnership" },
  { value: "Something else", label: "Something else" },
];

export function ContactSection() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [company, setCompany] = useState("");
  const [website, setWebsite] = useState("");
  const [topic, setTopic] = useState<ContactTopic>("Book a walkthrough");
  const [message, setMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const result = await submitContactInquiry({
        data: {
          name: name.trim(),
          email: email.trim(),
          company: company.trim() || undefined,
          website: website.trim() || undefined,
          topic,
          message: message.trim(),
        },
      });
      toast.success(result.message);
      setSuccessMessage(result.message);
      setName("");
      setEmail("");
      setCompany("");
      setWebsite("");
      setTopic("Book a walkthrough");
      setMessage("");
    } catch (err) {
      const text =
        err instanceof Error && err.message
          ? err.message
          : "Could not send your message. Please try again.";
      setError(text);
      toast.error(text);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section
      id="contact"
      aria-labelledby="contact-heading"
      className="scroll-mt-20 bg-paper py-16 sm:py-24"
    >
      <div className="mx-auto grid max-w-[1200px] grid-cols-1 gap-10 px-4 sm:px-6 lg:grid-cols-[minmax(0,0.82fr)_minmax(0,1.18fr)] lg:gap-16 lg:px-8">
        <div className="min-w-0 lg:pt-2">
          <h2
            id="contact-heading"
            className="font-display text-3xl leading-[1.04] font-semibold tracking-[-0.035em] text-foreground sm:text-4xl lg:text-5xl"
          >
            Contact
          </h2>
          <p className="mt-4 max-w-md text-base leading-relaxed text-muted-foreground sm:text-lg">
            Questions about Cogni, a walkthrough on your website, or a partnership idea? Send a note
            and a person will reply by email.
          </p>

          <div className="mt-8 rounded-[1.75rem] bg-background p-5 sm:p-6">
            <p className="text-sm font-semibold text-foreground">What happens after you send</p>
            <ul className="mt-3 space-y-2.5 text-[15px] leading-relaxed text-muted-foreground">
              <li className="flex gap-2.5">
                <Check size={16} className="mt-1 shrink-0 text-primary" />
                <span>A person reads your message and replies by email.</span>
              </li>
              <li className="flex gap-2.5">
                <Check size={16} className="mt-1 shrink-0 text-primary" />
                <span>
                  For a walkthrough, include your website so the reply can be specific to your
                  business.
                </span>
              </li>
              <li className="flex gap-2.5">
                <Check size={16} className="mt-1 shrink-0 text-primary" />
                <span>Choose a topic so your note reaches the right thread.</span>
              </li>
            </ul>
            <div className="mt-5 flex flex-col gap-1.5">
              <span className="text-sm text-muted-foreground">Prefer to email directly?</span>
              <a
                href={`mailto:${BRAND.adminEmail}`}
                className="inline-flex min-h-11 w-fit max-w-full items-center gap-2 text-sm font-medium text-primary transition-opacity duration-150 ease-out hover:opacity-80 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
              >
                <Mail size={16} className="shrink-0" />
                <span className="truncate">{BRAND.adminEmail}</span>
              </a>
            </div>
          </div>
        </div>

        <div className="min-w-0 rounded-[2rem] bg-background p-5 sm:p-8">
          {successMessage ? (
            <output
              aria-live="polite"
              className="flex min-h-[420px] flex-col items-start justify-center rounded-[1.5rem] bg-surface-subtle p-6 sm:p-10"
            >
              <CogniMascot size={40} mood="happy" trackCursor={false} />
              <h3 className="mt-4 font-display text-2xl font-semibold tracking-[-0.02em] text-foreground">
                Thanks for reaching out.
              </h3>
              <p className="mt-2 max-w-md text-[15px] leading-relaxed text-muted-foreground">
                {successMessage}
              </p>
              <Button
                type="button"
                variant="secondary"
                onClick={() => {
                  setSuccessMessage(null);
                  setError(null);
                }}
                className="mt-6 min-h-11 px-5"
              >
                Send another message
              </Button>
            </output>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-5">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="contact-name">Your name</Label>
                  <Input
                    id="contact-name"
                    name="name"
                    required
                    minLength={2}
                    maxLength={120}
                    autoComplete="name"
                    disabled={submitting}
                    placeholder="Alex Morgan"
                    className="min-h-11 border-0 bg-muted text-base sm:text-sm"
                    value={name}
                    onChange={(event) => setName(event.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="contact-email">Work email</Label>
                  <Input
                    id="contact-email"
                    name="email"
                    type="email"
                    required
                    maxLength={180}
                    autoComplete="email"
                    inputMode="email"
                    autoCapitalize="none"
                    spellCheck={false}
                    disabled={submitting}
                    placeholder="alex@summitroofing.com"
                    className="min-h-11 border-0 bg-muted text-base sm:text-sm"
                    value={email}
                    onChange={(event) => setEmail(event.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="contact-company">
                    Business name{" "}
                    <span className="font-normal text-muted-foreground">(optional)</span>
                  </Label>
                  <Input
                    id="contact-company"
                    name="company"
                    maxLength={140}
                    autoComplete="organization"
                    disabled={submitting}
                    placeholder="Summit Roofing Co."
                    className="min-h-11 border-0 bg-muted text-base sm:text-sm"
                    value={company}
                    onChange={(event) => setCompany(event.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="contact-website">
                    Website <span className="font-normal text-muted-foreground">(optional)</span>
                  </Label>
                  <Input
                    id="contact-website"
                    name="website"
                    inputMode="url"
                    autoComplete="url"
                    autoCapitalize="none"
                    spellCheck={false}
                    maxLength={300}
                    disabled={submitting}
                    placeholder="summitroofing.com"
                    className="min-h-11 border-0 bg-muted text-base sm:text-sm"
                    value={website}
                    onChange={(event) => setWebsite(event.target.value)}
                  />
                </div>
                <div className="space-y-1.5 sm:col-span-2">
                  <Label htmlFor="contact-topic">What can we help with?</Label>
                  <Select
                    value={topic}
                    disabled={submitting}
                    items={TOPIC_OPTIONS}
                    onValueChange={(value) => {
                      if (typeof value === "string") setTopic(value as ContactTopic);
                    }}
                  >
                    <SelectTrigger
                      id="contact-topic"
                      className="h-11 w-full min-w-0 rounded-xl border-0 bg-muted px-3 text-base shadow-none focus-visible:border-transparent focus-visible:ring-2 focus-visible:ring-ring data-[size=default]:h-11 sm:text-sm"
                    >
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent className="rounded-xl bg-popover shadow-none ring-0">
                      {TOPIC_OPTIONS.map((option) => (
                        <SelectItem key={option.value} value={option.value} className="min-h-11">
                          {option.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5 sm:col-span-2">
                  <Label htmlFor="contact-message">Message</Label>
                  <Textarea
                    id="contact-message"
                    name="message"
                    required
                    minLength={10}
                    maxLength={3000}
                    rows={5}
                    disabled={submitting}
                    placeholder="Tell us about your business, your website, and what you want to solve."
                    className="min-h-32 border-0 bg-muted text-base sm:text-sm"
                    value={message}
                    onChange={(event) => setMessage(event.target.value)}
                  />
                </div>
              </div>

              {error ? (
                <p
                  role="alert"
                  className="rounded-xl bg-destructive/10 px-4 py-3 text-sm leading-relaxed text-destructive"
                >
                  {error}
                </p>
              ) : null}

              <Button
                type="submit"
                className="h-12 w-full gap-2 px-6 text-base sm:w-auto"
                disabled={submitting}
                aria-busy={submitting}
              >
                {submitting ? (
                  <>
                    <Loader2 className="size-4 animate-spin" />
                    Sending…
                  </>
                ) : (
                  <>
                    Send message
                    <Send size={16} />
                  </>
                )}
              </Button>
            </form>
          )}
        </div>
      </div>
    </section>
  );
}
