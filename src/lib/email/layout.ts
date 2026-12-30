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
  const refundUrl = `${baseUrl}/refund-policy`;
  const safeSubject = escapeEmailHtml(input.subject);
  const safePreheader = escapeEmailHtml(input.preheader);
  const safeHeadline = escapeEmailHtml(input.headline);

  const calloutSection = input.calloutHtml
    ? `<tr>
        <td style="padding:0 0 22px;">
          <div style="background-color:#f4f4f4;border-radius:16px;padding:20px 18px;">
            ${input.calloutHtml}
          </div>
        </td>
      </tr>`
    : "";

  const ctaSection = input.cta
    ? `<tr>
        <td style="padding:4px 0 24px;">
          <a href="${escapeEmailHtml(input.cta.url)}" style="display:inline-block;background-color:#2f4bff;color:#ffffff;font-size:14px;font-weight:600;line-height:1;text-decoration:none;padding:14px 24px;border-radius:999px;">${escapeEmailHtml(input.cta.label)}</a>
        </td>
      </tr>`
    : "";

  const secondaryNoteSection = input.secondaryNote
    ? `<tr>
        <td style="padding:0 0 20px;">
          <p style="margin:0;font-size:13px;line-height:1.6;color:#4f566b;">${escapeEmailHtml(input.secondaryNote)}</p>
        </td>
      </tr>`
    : "";

  const unsubscribeHtml =
    input.category === "lifecycle" && input.unsubscribeUrl
      ? ` &middot; <a href="${escapeEmailHtml(input.unsubscribeUrl)}" style="color:#4f566b;text-decoration:underline;">Unsubscribe</a>`
      : "";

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
        <td align="center" style="padding:32px 16px;">
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;">
            <tr>
              <td style="padding-bottom:28px;">
                <a href="${escapeEmailHtml(baseUrl)}" style="text-decoration:none;color:#121a36;">
                  <span style="font-size:22px;font-weight:700;letter-spacing:-0.02em;color:#121a36;">${escapeEmailHtml(BRAND.name)}</span><span style="font-size:22px;font-weight:700;color:#ff8a4c;">.</span>
                </a>
              </td>
            </tr>
            <tr>
              <td>
                <h1 style="margin:0 0 12px;font-size:24px;line-height:1.25;font-weight:600;letter-spacing:-0.02em;color:#121a36;">${safeHeadline}</h1>
                <div style="margin:0 0 22px;font-size:15px;line-height:1.65;color:#4f566b;">
                  ${input.bodyHtml}
                </div>
              </td>
            </tr>
            ${calloutSection}
            ${ctaSection}
            ${secondaryNoteSection}
            <tr>
              <td style="padding-top:24px;">
                <div style="height:2px;width:32px;background-color:#2f4bff;border-radius:2px;"></div>
                <p style="margin:14px 0 0;font-size:12px;line-height:1.7;color:#4f566b;">
                  ${escapeEmailHtml(BRAND.name)} &middot; AI support desk for local businesses
                  <br />
                  <a href="${escapeEmailHtml(baseUrl)}" style="color:#4f566b;text-decoration:underline;">Website</a>
                  &middot; <a href="${escapeEmailHtml(refundUrl)}" style="color:#4f566b;text-decoration:underline;">Refund Policy</a>
                  &middot; <a href="${escapeEmailHtml(privacyUrl)}" style="color:#4f566b;text-decoration:underline;">Privacy</a>
                  &middot; <a href="${escapeEmailHtml(termsUrl)}" style="color:#4f566b;text-decoration:underline;">Terms</a>${unsubscribeHtml}
                  <br />
                  Questions? <a href="mailto:hello@morrowoodstudio.dev" style="color:#4f566b;text-decoration:underline;">hello@morrowoodstudio.dev</a>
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
  textParts.push(
    "",
    `---`,
    `${BRAND.name} · AI support desk for local businesses`,
    `Website: ${baseUrl}`,
    `Refund Policy: ${refundUrl}`,
    `Privacy: ${privacyUrl}`,
    `Terms: ${termsUrl}`,
    `Support: hello@morrowoodstudio.dev`,
  );
  if (input.category === "lifecycle" && input.unsubscribeUrl) {
    textParts.push(`Unsubscribe: ${input.unsubscribeUrl}`);
  }

  return { html, text: textParts.join("\n") };
}
