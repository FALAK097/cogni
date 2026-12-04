import Image from "next/image";

/* oxlint-disable jsx-a11y/no-noninteractive-tabindex -- the logo rail is a scrollable region */

const INTEGRATION_LOGOS = [
  { name: "Brevo", src: "/assets/icons/brevo.svg" },
  { name: "Cal.com", src: "/assets/icons/cal-com.svg" },
  { name: "Calendly", src: "/assets/icons/calendly.png" },
  { name: "Discord", src: "/assets/icons/discord.svg" },
  { name: "Dropbox", src: "/assets/icons/dropbox.svg" },
  { name: "Facebook", src: "/assets/icons/facebook.png" },
  { name: "Gmail", src: "/assets/icons/gmail.svg" },
  { name: "Google", src: "/assets/icons/google.svg" },
  { name: "Google Calendar", src: "/assets/icons/google-calendar.svg" },
  { name: "Google Chat", src: "/assets/icons/google-chat.svg" },
  { name: "Google Drive", src: "/assets/icons/drive.svg" },
  { name: "HubSpot", src: "/assets/icons/hubspot.png" },
  { name: "Jotform", src: "/assets/icons/jotform.svg" },
  { name: "Mailchimp", src: "/assets/icons/mailchimp.jpeg" },
  { name: "Messenger", src: "/assets/icons/messenger.webp" },
  { name: "Meta", src: "/assets/icons/meta.png" },
  { name: "Microsoft OneDrive", src: "/assets/icons/microsoft-onedrive.svg" },
  { name: "Microsoft Teams", src: "/assets/icons/microsoft-teams.svg" },
  { name: "Pipedrive", src: "/assets/icons/pipedrive.png" },
  { name: "Polar", src: "/assets/icons/polar.svg" },
  { name: "Razorpay", src: "/assets/icons/razorpay.png" },
  { name: "Resend", src: "/assets/icons/resend-dark.svg" },
  { name: "Salesforce", src: "/assets/icons/salesforce.svg" },
  { name: "SendGrid", src: "/assets/icons/sendgrid.webp" },
  { name: "Slack", src: "/assets/icons/slack.svg" },
  { name: "Stripe", src: "/assets/icons/stripe.svg" },
  { name: "Tally", src: "/assets/icons/tally.jpeg" },
  { name: "Telegram", src: "/assets/icons/telegram.svg" },
  { name: "Typeform", src: "/assets/icons/typeform.svg" },
  { name: "WhatsApp", src: "/assets/icons/whatsapp.svg" },
  { name: "Zapier", src: "/assets/icons/zapier.webp" },
  { name: "Zoho", src: "/assets/icons/zoho.png" },
] as const;

export function IntegrationLogoStrip() {
  return (
    <section aria-labelledby="footer-integrations-heading" className="border-b border-border py-8">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:gap-8">
        <div className="shrink-0">
          <h2 id="footer-integrations-heading" className="text-sm font-medium text-foreground">
            Works with 2,000+ apps
          </h2>
          <p className="mt-1 text-xs text-muted-foreground">
            Connect the tools your customers already use.
          </p>
        </div>

        {/* Focusable so keyboard users can scroll the logo rail. */}
        <section
          aria-label="Integration logos"
          tabIndex={0}
          className="min-w-0 flex-1 overflow-x-auto overscroll-x-contain pb-2 [scrollbar-color:var(--border)_transparent] [scrollbar-width:thin] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring"
        >
          <ul className="flex w-max items-center gap-8 pr-6">
            {INTEGRATION_LOGOS.map((logo) => (
              <li key={logo.src} className="flex h-8 shrink-0 items-center">
                <Image
                  src={logo.src}
                  alt={logo.name}
                  width={96}
                  height={32}
                  unoptimized
                  className="h-6 w-auto max-w-28 object-contain opacity-70 transition-opacity duration-150 hover:opacity-100"
                />
              </li>
            ))}
          </ul>
        </section>
      </div>
    </section>
  );
}
