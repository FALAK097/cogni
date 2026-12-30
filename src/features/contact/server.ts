import { createServerFn } from "@tanstack/react-start";
import { getRequestHeaders } from "@tanstack/react-start/server";
import { z } from "zod";

import { deliverInquiry, normalizeWebsite } from "@/features/contact/delivery";
import { CONTACT_TOPICS } from "@/features/contact/topics";
import { sendContactInquiryEmails } from "@/lib/email/lifecycle";
import { checkRateLimits, getTrustedClientIp } from "@/lib/rate-limit/shared";

const contactInquirySchema = z.object({
  name: z.string().trim().min(2, "Enter your name.").max(120, "Name is too long."),
  email: z.string().trim().email("Enter a valid email address.").max(180),
  company: z.string().trim().max(140, "Business name is too long.").optional().default(""),
  website: z.string().trim().max(300, "Website URL is too long.").optional().default(""),
  topic: z.enum(CONTACT_TOPICS).default("Book a walkthrough"),
  message: z
    .string()
    .trim()
    .min(10, "Tell us a little more so we can help.")
    .max(3000, "Message is too long."),
});

export type ContactInquiryInput = z.input<typeof contactInquirySchema>;

export const submitContactInquiry = createServerFn({ method: "POST" })
  .validator(contactInquirySchema)
  .handler(async ({ data }): Promise<{ ok: true; message: string }> => {
    const headers = getRequestHeaders();
    const clientIp = getTrustedClientIp(headers) ?? "local";
    const rate = await checkRateLimits([
      { key: `contact-form:ip:${clientIp}`, limit: 8, windowMs: 10 * 60 * 1000 },
      { key: "contact-form:global", limit: 120, windowMs: 60 * 60 * 1000 },
    ]);
    if (!rate.allowed) {
      throw new Error("Too many messages from this connection. Please try again later.");
    }

    const normalizedWebsite = normalizeWebsite(data.website);
    if (data.website.trim() && !normalizedWebsite) {
      throw new Error("Enter a valid website URL.");
    }

    const delivery = await deliverInquiry({
      name: data.name,
      email: data.email.toLowerCase(),
      company: data.company,
      website: normalizedWebsite,
      topic: data.topic,
      message: data.message,
    });

    const emailOk = await sendContactInquiryEmails({
      name: data.name,
      email: data.email.toLowerCase(),
      company: data.company,
      website: normalizedWebsite,
      topic: data.topic,
      message: data.message,
    }).catch(() => false);

    if (!delivery.waitlyzeOk && !delivery.cairnOk && !emailOk) {
      throw new Error("Could not send your message right now. Please try again in a moment.");
    }

    return {
      ok: true,
      message: "Message received. We will reply to your email shortly.",
    };
  });
