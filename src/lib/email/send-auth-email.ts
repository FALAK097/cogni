import { getDb } from "@/lib/db/client";
import { sendPlatformEmail } from "@/lib/email/sender";
import { renderAuthOtpEmail, type AuthEmailType } from "@/lib/email/templates";

export type { AuthEmailType };

export type SendAuthEmailInput = {
  to: string;
  otp: string;
  type: AuthEmailType;
};

export async function sendAuthEmail({ to, otp, type }: SendAuthEmailInput): Promise<void> {
  const { subject, html, text } = renderAuthOtpEmail(type, otp);
  await sendPlatformEmail({
    db: getDb(),
    emailType: `auth.${type}`,
    to,
    subject,
    html,
    text,
    category: "transactional",
    throwOnFailure: true,
    devMeta: { otp, type },
  });
}
