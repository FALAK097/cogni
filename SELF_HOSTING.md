# Self-Hosting Cogni (MIT Open Source)

Cogni is open source under the **MIT License** and compiles into a single native **Cloudflare Worker**. Setting `SELF_HOSTED="true"` disables Dodo Payments billing checks and unlocks all workspace features on your own Cloudflare account with zero license fees.

Full web guide: https://cogni.morrowoodstudio.dev/guides/self-hosting-cogni

## Prerequisites

- A Cloudflare account with a domain managed in Cloudflare DNS
- Node.js 22+ and pnpm 11+
- An OpenAI API key (primary AI provider) and optional OpenRouter API key (fallback)

## 1. Clone, install, and authenticate

```bash
git clone https://github.com/FALAK097/cogni.git
cd cogni
pnpm install
npx wrangler login
npx cf auth login
```

## 2. Provision Cloudflare resources

Vectorize **must** use `--dimensions=1024 --metric=cosine` to match `@cf/baai/bge-m3`.

```bash
npx wrangler d1 create cogni-db
npx wrangler r2 bucket create cogni-uploads
npx wrangler vectorize create cogni-kb-vectors --dimensions=1024 --metric=cosine
npx wrangler queues create cogni-ingestion
npx wrangler queues create cogni-ingestion-dlq
```

## 3. Onboard Cloudflare Email Sending via `cf` CLI

Cogni sends OTP verification, password reset, welcome, invite, 3 onboarding drip emails, and 3-day / 7-day inactive-widget nudges using the native `EMAIL` binding.

```bash
npx cf email-sending subdomains create -z yourdomain.com --name mail.yourdomain.com
npx cf email-sending subdomains list -z yourdomain.com
npx cf email-sending subdomains dns status <SUBDOMAIN_ID> -z yourdomain.com
```

Verify that DNS status reports `"ready"` before testing live email delivery.

## 4. Update `wrangler.jsonc` and `cloudflare.config.ts`

Replace `account_id`, custom domain route, D1 `database_id`, R2 `bucket_name`, and set:

```jsonc
"vars": {
  "ENV": "production",
  "SELF_HOSTED": "true",
  "BETTER_AUTH_URL": "https://support.yourdomain.com",
  "APP_ROOT_DOMAIN": "support.yourdomain.com",
  "AUTH_EMAIL_FROM": "Cogni <no-reply@mail.yourdomain.com>",
  "PLATFORM_EMAIL_REPLY_TO": "hello@yourdomain.com",
  "ADMIN_ALLOWLIST_EMAILS": "you@yourdomain.com",
  "OPENROUTER_FREE_MODEL": "openrouter/free"
}
```

## 5. Set Worker secrets

Dodo Payments keys are **not** required when `SELF_HOSTED="true"`.

```bash
npx wrangler secret put BETTER_AUTH_SECRET
npx wrangler secret put OPENAI_API_KEY
# Optional AI fallback & Browser Rendering crawl token
npx wrangler secret put OPENROUTER_API_KEY
npx wrangler secret put CLOUDFLARE_API_TOKEN
# Optional Google OAuth
npx wrangler secret put GOOGLE_CLIENT_ID
npx wrangler secret put GOOGLE_CLIENT_SECRET
```

If enabling Google OAuth, add these authorized redirect URIs in Google Cloud Console:

- Production: `https://support.yourdomain.com/api/auth/callback/google`
- Local dev: `http://localhost:3000/api/auth/callback/google`

## 6. Migrate D1 and deploy

```bash
pnpm db:migrate:remote
pnpm deploy
```

## Updating later

```bash
git pull origin main
pnpm install
pnpm db:migrate:remote
pnpm deploy
```

## Troubleshooting

- **Emails not arriving**: verify `npx cf email-sending subdomains dns status <SUBDOMAIN_ID> -z yourdomain.com` shows `ready` and `AUTH_EMAIL_FROM` matches that exact domain/subdomain.
- **Vectorize errors**: ensure `cogni-kb-vectors` was created with `--dimensions=1024 --metric=cosine`.
- **OAuth `redirect_uri_mismatch`**: check `BETTER_AUTH_URL` and your Google Cloud redirect URI match exactly.
- **Billing tab shows plans instead of self-hosted**: verify `SELF_HOSTED="true"` is set in both `wrangler.jsonc` and `cloudflare.config.ts` and redeploy.
