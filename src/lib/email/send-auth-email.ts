import { readWorkerEnv } from "@/lib/cloudflare/bindings";
import { env } from "@/lib/env/server";

export type AuthEmailType = "email-verification" | "forget-password" | "sign-in" | "change-email";

export type SendAuthEmailInput = {
  to: string;
  otp: string;
  type: AuthEmailType;
};

const DEFAULT_FROM = "Cogni <no-reply@cogni.morrowoodstudio.dev>";
const OTP_EXPIRY_MINUTES = 10;

const SUBJECTS: Record<AuthEmailType, string> = {
  "email-verification": "Verify your Cogni email",
  "forget-password": "Reset your Cogni password",
  "sign-in": "Your Cogni sign-in code",
  "change-email": "Confirm your new Cogni email",
};

const HEADLINES: Record<AuthEmailType, string> = {
  "email-verification": "Verify your email address",
  "forget-password": "Reset your password",
  "sign-in": "Sign in to Cogni",
  "change-email": "Confirm your new email",
};

const INTROS: Record<AuthEmailType, string> = {
  "email-verification":
    "Enter this code to verify your email and finish creating your Cogni account.",
  "forget-password": "Enter this code to choose a new password for your Cogni account.",
  "sign-in": "Enter this code to sign in to your Cogni account.",
  "change-email": "Enter this code to confirm your new email address for Cogni.",
};

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function renderAuthEmailHtml(type: AuthEmailType, otp: string): string {
  const headline = escapeHtml(HEADLINES[type]);
  const intro = escapeHtml(INTROS[type]);
  const safeOtp = escapeHtml(otp);
  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>${escapeHtml(SUBJECTS[type])}</title>
  </head>
  <body style="margin:0;padding:0;background-color:#ffffff;color:#121a36;font-family:'Plus Jakarta Sans',Inter,-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;">
    <div style="display:none;max-height:0;overflow:hidden;opacity:0;">Your Cogni code is ${safeOtp}. It expires in ${OTP_EXPIRY_MINUTES} minutes.</div>
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#ffffff;">
      <tr>
        <td align="center" style="padding:32px 16px;">
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:520px;">
            <tr>
              <td style="padding-bottom:28px;">
                <span style="font-size:22px;font-weight:700;letter-spacing:-0.02em;color:#121a36;">Cogni</span><span style="font-size:22px;font-weight:700;color:#ff8a4c;">.</span>
              </td>
            </tr>
            <tr>
              <td>
                <h1 style="margin:0 0 12px;font-size:24px;line-height:1.25;font-weight:600;letter-spacing:-0.02em;color:#121a36;">${headline}</h1>
                <p style="margin:0 0 24px;font-size:15px;line-height:1.6;color:#666a73;">${intro}</p>
              </td>
            </tr>
            <tr>
              <td align="center" style="background-color:#f4f4f4;border-radius:16px;padding:22px 16px;">
                <div style="font-family:ui-monospace,SFMono-Regular,Menlo,Monaco,Consolas,monospace;font-size:32px;line-height:1.2;font-weight:600;letter-spacing:10px;color:#121a36;padding-left:10px;">${safeOtp}</div>
              </td>
            </tr>
            <tr>
              <td style="padding-top:20px;">
                <p style="margin:0 0 8px;font-size:14px;line-height:1.6;color:#121a36;font-weight:500;">This code expires in ${OTP_EXPIRY_MINUTES} minutes.</p>
                <p style="margin:0;font-size:13px;line-height:1.6;color:#666a73;">Never share this code with anyone. If you didn't request it, you can safely ignore this email.</p>
              </td>
            </tr>
            <tr>
              <td style="padding-top:28px;">
                <div style="height:2px;width:32px;background-color:#2f4bff;border-radius:2px;"></div>
                <p style="margin:14px 0 0;font-size:12px;line-height:1.6;color:#666a73;">Cogni · AI customer support for home-service teams</p>
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`;
}

function renderAuthEmailText(type: AuthEmailType, otp: string): string {
  return [
    "Cogni",
    "",
    HEADLINES[type],
    "",
    INTROS[type],
    "",
    `    ${otp}`,
    "",
    `This code expires in ${OTP_EXPIRY_MINUTES} minutes.`,
    "Never share this code with anyone. If you didn't request it, you can safely ignore this email.",
    "",
    "Cogni · AI customer support for home-service teams",
  ].join("\n");
}

export async function sendAuthEmail({ to, otp, type }: SendAuthEmailInput): Promise<void> {
  const isProduction = env.ENV === "production";
  const from = env.AUTH_EMAIL_FROM?.trim() || DEFAULT_FROM;
  const subject = SUBJECTS[type];
  const text = renderAuthEmailText(type, otp);
  const html = renderAuthEmailHtml(type, otp);
  const binding = readWorkerEnv()?.EMAIL;

  if (!binding) {
    if (!isProduction) {
      console.info("[auth-email:dev] EMAIL binding unavailable; logging email instead.", {
        from,
        to,
        subject,
        type,
        otp,
      });
      return;
    }
    console.error("[auth-email] EMAIL binding is not configured.");
    throw new Error("Email delivery is not configured. Please try again later.");
  }

  try {
    await binding.send({ from, to, subject, text, html });
    if (!isProduction) {
      console.info("[auth-email:dev] Email sent.", { from, to, subject, type, otp });
    }
  } catch (error) {
    console.error("[auth-email] Failed to send auth email.", {
      type,
      to,
      message: error instanceof Error ? error.message : "Unknown email error",
    });
    throw new Error("Could not send the email. Please try again.");
  }
}
