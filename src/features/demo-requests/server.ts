import { createServerFn } from "@tanstack/react-start";
import { getRequestHeaders } from "@tanstack/react-start/server";
import { Resend } from "resend";
import { z } from "zod";

import { deliverInquiry, normalizeWebsite } from "@/features/contact/delivery";
import { BRAND, TRADE_VERTICALS } from "@/lib/brand";
import { env } from "@/lib/env/server";
import { checkRateLimits, getTrustedClientIp } from "@/lib/rate-limit/shared";

const demoRequestSchema = z.object({
  businessName: z.string().trim().min(2).max(120),
  websiteUrl: z
    .string()
    .trim()
    .url()
    .refine((value) => {
      try {
        const parsed = new URL(value);
        return parsed.protocol === "https:" || parsed.protocol === "http:";
      } catch {
        return false;
      }
    }, "Enter a valid http(s) website URL."),
  contactName: z.string().trim().min(2).max(100),
  email: z.string().trim().email().max(180),
  trade: z.enum(TRADE_VERTICALS).default("GENERAL_SERVICE"),
  notes: z.string().trim().max(1000).optional(),
});

export type DemoRequestInput = z.infer<typeof demoRequestSchema>;

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export const submitDemoRequest = createServerFn({ method: "POST" })
  .validator(demoRequestSchema)
  .handler(async ({ data }) => {
    const headers = getRequestHeaders();
    const clientIp = getTrustedClientIp(headers) ?? "local";

    const rate = await checkRateLimits([
      {
        key: `demo-request:${clientIp}`,
        limit: 5,
        windowMs: 60 * 60 * 1000,
      },
    ]);
    if (!rate.allowed) {
      throw new Error("Too many demo requests from this connection. Please try again later.");
    }

    const emailBodyHtml = `
      <div style="font-family:system-ui,sans-serif;color:#121a36;line-height:1.5">
        <h2 style="margin:0 0 12px">New Cogni Custom Demo Request</h2>
        <p><strong>Business:</strong> ${escapeHtml(data.businessName)}</p>
        <p><strong>Website:</strong> <a href="${escapeHtml(data.websiteUrl)}">${escapeHtml(data.websiteUrl)}</a></p>
        <p><strong>Trade:</strong> ${escapeHtml(data.trade)}</p>
        <p><strong>Contact:</strong> ${escapeHtml(data.contactName)} (${escapeHtml(data.email)})</p>
        ${data.notes ? `<p><strong>Notes:</strong> ${escapeHtml(data.notes)}</p>` : ""}
      </div>
    `;

    await deliverInquiry({
      name: data.contactName,
      email: data.email.toLowerCase(),
      company: data.businessName,
      website: normalizeWebsite(data.websiteUrl),
      topic: "Book a walkthrough",
      message:
        data.notes?.trim() ||
        `Custom demo requested for ${data.businessName} (${data.trade}). Website: ${data.websiteUrl}`,
    });

    if (env.RESEND_API_KEY && env.RESEND_FROM_EMAIL) {
      const resend = new Resend(env.RESEND_API_KEY);
      const sent = await resend.emails.send({
        from: env.RESEND_FROM_EMAIL,
        to: BRAND.adminEmail,
        replyTo: data.email,
        subject: `Cogni demo request: ${data.businessName} (${data.trade})`,
        html: emailBodyHtml,
      });

      if (sent.error) {
        console.error("Failed to send demo request email:", sent.error);
        throw new Error("Could not deliver your demo request right now. Please try again.");
      }
    } else {
      console.info("[Cogni Dev Demo Request]", {
        businessName: data.businessName,
        websiteUrl: data.websiteUrl,
        trade: data.trade,
        email: data.email,
      });
    }

    return {
      ok: true,
      message: "Request received. We will send your custom live demo link shortly.",
    };
  });
