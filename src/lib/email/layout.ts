import { BRAND } from "@/lib/brand";
import { env } from "@/lib/env/server";

export type BrandedEmailCta = {
  label: string;
  url: string;
};

export type BrandedEmailInput = {
  subject: string;
  preheader: string;
  headline: string;
  bodyHtml: string;
  bodyText: string;
  calloutHtml?: string;
  calloutText?: string;
  cta?: BrandedEmailCta;
  secondaryNote?: string;
  unsubscribeUrl?: string;
  category: "transactional" | "lifecycle";
};

export function escapeEmailHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

export function getAppBaseUrl(): string {
  const configured = env.BETTER_AUTH_URL?.trim();
  if (configured) return configured.replace(/\/+$/, "");
  return `https://${BRAND.domain}`;
}

export function buildAppUrl(path: string): string {
  if (/^https?:\/\//i.test(path)) return path;
  const normalized = path.startsWith("/") ? path : `/${path}`;
  return `${getAppBaseUrl()}${normalized}`;
}

async function computeUnsubscribeSignature(userId: string): Promise<string> {
  const secret = env.BETTER_AUTH_SECRET || "cogni-build-fixture-secret-not-for-runtime-2026";
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const signature = await crypto.subtle.sign("HMAC", key, encoder.encode(`unsubscribe:${userId}`));
  return Array.from(new Uint8Array(signature))
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
}

export async function createUnsubscribeUrl(userId: string): Promise<string> {
  const sig = await computeUnsubscribeSignature(userId);
  return buildAppUrl(
    `/api/email/unsubscribe?uid=${encodeURIComponent(userId)}&sig=${encodeURIComponent(sig)}`,
  );
}

export async function verifyUnsubscribeSignature(userId: string, sig: string): Promise<boolean> {
  if (!userId || !sig || !/^[0-9a-f]{64}$/i.test(sig)) return false;
  const expected = await computeUnsubscribeSignature(userId);
  const a = new TextEncoder().encode(expected.toLowerCase());
  const b = new TextEncoder().encode(sig.toLowerCase());
  if (a.length !== b.length) return false;
  let mismatch = 0;
  for (let index = 0; index < a.length; index += 1) {
    mismatch |= a[index]! ^ b[index]!;
  }
  return mismatch === 0;
}

export function renderBrandedEmail(input: BrandedEmailInput): { html: string; text: string } {
  const baseUrl = getAppBaseUrl();
  const privacyUrl = `${baseUrl}/privacy-policy`;
  const termsUrl = `${baseUrl}/terms`;
  const safeSubject = escapeEmailHtml(input.subject);
  const safePreheader = escapeEmailHtml(input.preheader);
  const safeHeadline = escapeEmailHtml(input.headline);

  const calloutSection = input.calloutHtml
    ? `<tr>
        <td style="padding:0 0 24px;font-size:15px;line-height:1.65;color:#4f566b;">
          ${input.calloutHtml}
        </td>
      </tr>`
    : "";

  const ctaSection = input.cta
    ? `<tr>
        <td style="padding:2px 0 28px;">
          <a href="${escapeEmailHtml(input.cta.url)}" style="display:inline-block;background-color:#2f4bff;color:#ffffff;font-size:14px;font-weight:600;line-height:1;text-decoration:none;padding:14px 22px;border-radius:12px;">${escapeEmailHtml(input.cta.label)}</a>
        </td>
      </tr>`
    : "";

  const secondaryNoteSection = input.secondaryNote
    ? `<tr>
        <td style="padding:0 0 24px;">
          <p style="margin:0;font-size:13px;line-height:1.6;color:#6b7280;">${escapeEmailHtml(input.secondaryNote)}</p>
        </td>
      </tr>`
    : "";

  const footerLinks = [
    `<a href="${escapeEmailHtml(baseUrl)}" style="color:#8a90a2;text-decoration:none;">Cogni</a>`,
    `<a href="${escapeEmailHtml(privacyUrl)}" style="color:#8a90a2;text-decoration:none;">Privacy</a>`,
    `<a href="${escapeEmailHtml(termsUrl)}" style="color:#8a90a2;text-decoration:none;">Terms</a>`,
  ];
  if (input.category === "lifecycle" && input.unsubscribeUrl) {
    footerLinks.push(
      `<a href="${escapeEmailHtml(input.unsubscribeUrl)}" style="color:#8a90a2;text-decoration:none;">Unsubscribe</a>`,
    );
  }

  const html = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>${safeSubject}</title>
  </head>
  <body style="margin:0;padding:0;background-color:#ffffff;color:#121a36;font-family:'Plus Jakarta Sans',Inter,-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;">
    <div style="display:none;max-height:0;overflow:hidden;opacity:0;">${safePreheader}</div>
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#ffffff;">
      <tr>
        <td align="center" style="padding:40px 20px 48px;">
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;">
            <tr>
              <td style="padding-bottom:36px;">
                <a href="${escapeEmailHtml(baseUrl)}" style="text-decoration:none;color:#121a36;">
                  <span style="font-size:20px;font-weight:700;letter-spacing:-0.02em;color:#121a36;">${escapeEmailHtml(BRAND.name)}</span><span style="font-size:20px;font-weight:700;color:#ff8a4c;">.</span>
                </a>
              </td>
            </tr>
            <tr>
              <td>
                <h1 style="margin:0 0 14px;font-size:22px;line-height:1.3;font-weight:600;letter-spacing:-0.02em;color:#121a36;">${safeHeadline}</h1>
                <div style="margin:0 0 24px;font-size:15px;line-height:1.65;color:#4f566b;">
                  ${input.bodyHtml}
                </div>
              </td>
            </tr>
            ${calloutSection}
            ${ctaSection}
            ${secondaryNoteSection}
            <tr>
              <td style="padding-top:24px;">
                <p style="margin:0;font-size:12px;line-height:1.7;color:#8a90a2;">
                  ${footerLinks.join(" &middot; ")}
                </p>
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`;

  const textParts = [BRAND.name, "", input.headline, "", input.bodyText];
  if (input.calloutText) {
    textParts.push("", input.calloutText);
  }
  if (input.cta) {
    textParts.push("", `${input.cta.label}: ${input.cta.url}`);
  }
  if (input.secondaryNote) {
    textParts.push("", input.secondaryNote);
  }
  const textFooter = [`Cogni: ${baseUrl}`, `Privacy: ${privacyUrl}`, `Terms: ${termsUrl}`];
  if (input.category === "lifecycle" && input.unsubscribeUrl) {
    textFooter.push(`Unsubscribe: ${input.unsubscribeUrl}`);
  }
  textParts.push("", "---", ...textFooter);

  return { html, text: textParts.join("\n") };
}
