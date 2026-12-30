# Self-Hosting Cogni (MIT Open Source)

Cogni is open source under the **MIT License** and compiles into a single native **Cloudflare Worker**. Setting `SELF_HOSTED="true"` disables Dodo Payments billing checks and unlocks every workspace feature on your own Cloudflare account with zero license fees — including the website widget and remote MCP server.

Full web guide: https://cogni.morrowoodstudio.dev/guides/self-hosting-cogni

## One-command install

You need Node.js 22+, pnpm 11+ (the installer enables it through corepack when missing), a Cloudflare account with your domain managed in Cloudflare DNS, and an OpenAI API key (optional OpenRouter fallback key).

```bash
curl -fsSL https://cogni.morrowoodstudio.dev/install.sh | bash
```

The installer clones Cogni into `./cogni` (or updates an existing checkout), installs dependencies, then runs `scripts/self-host.mjs`. It prompts for your root domain, app hostname, email sending subdomain, admin email, reply-to email, Cloudflare account ID and API keys. Then it:

1. Logs in to Cloudflare with Wrangler if needed.
2. Creates D1 (`cogni-db`), R2 (`cogni-uploads`), Vectorize (`cogni-kb-vectors`, 1024 dimensions, cosine), and Queues (`cogni-ingestion` and `cogni-ingestion-dlq`) when they do not exist.
3. Configures Cloudflare Email Sending for your sending subdomain when the `cf` CLI is authenticated.
4. Writes your account, domain, sender and `SELF_HOSTED="true"` values into `wrangler.jsonc` and `cloudflare.config.ts`.
5. Sets `BETTER_AUTH_SECRET`, `OPENAI_API_KEY` and optional `OPENROUTER_API_KEY` as Worker secrets.
6. Applies Drizzle migrations to remote D1 and deploys with `pnpm deploy`.

Custom install directory: `COGNI_DIR=/path/to/cogni curl -fsSL https://cogni.morrowoodstudio.dev/install.sh | bash`

## After deploy

- Confirm Cloudflare Email Sending DNS is ready if emails do not arrive:
  ```bash
  npx cf email-sending subdomains list -z yourdomain.com
  npx cf email-sending subdomains dns status <SUBDOMAIN_ID> -z yourdomain.com
  ```
- Open `https://support.yourdomain.com` and sign in with your admin email using Email OTP.
- Optional Google OAuth: add `https://support.yourdomain.com/api/auth/callback/google` (and `http://localhost:3000/api/auth/callback/google` for local dev) in Google Cloud Console, then set `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` with `npx wrangler secret put`.
- Create an MCP token in Settings → MCP and connect any MCP client to `https://support.yourdomain.com/api/mcp`. Docs: https://cogni.morrowoodstudio.dev/mcp

## Updating later

```bash
cd cogni
git pull --ff-only
pnpm install
npx wrangler d1 migrations apply cogni-db --remote
pnpm deploy
```

Or rerun the one-command installer from the parent directory; it updates the existing checkout and runs the same setup flow.

## Manual setup reference

If you prefer to configure everything by hand, `scripts/self-host.mjs` is the readable reference for every step. The core resources are:

```bash
npx wrangler d1 create cogni-db
npx wrangler r2 bucket create cogni-uploads
npx wrangler vectorize create cogni-kb-vectors --dimensions=1024 --metric=cosine
npx wrangler queues create cogni-ingestion
npx wrangler queues create cogni-ingestion-dlq
npx cf email-sending subdomains create -z yourdomain.com --name mail.yourdomain.com
```

Set `SELF_HOSTED="true"`, `BETTER_AUTH_URL`, `APP_ROOT_DOMAIN`, `AUTH_EMAIL_FROM`, `PLATFORM_EMAIL_REPLY_TO`, `ADMIN_ALLOWLIST_EMAILS`, your account ID, D1 database ID and R2 bucket name in `wrangler.jsonc` and `cloudflare.config.ts`, then set secrets with `npx wrangler secret put` and run:

```bash
npx wrangler d1 migrations apply cogni-db --remote
pnpm deploy
```

## Troubleshooting

- **Emails not arriving**: verify `npx cf email-sending subdomains dns status <SUBDOMAIN_ID> -z yourdomain.com` shows `ready` and `AUTH_EMAIL_FROM` uses that exact subdomain.
- **Vectorize errors**: ensure `cogni-kb-vectors` was created with `--dimensions=1024 --metric=cosine`.
- **OAuth `redirect_uri_mismatch`**: check `BETTER_AUTH_URL` and your Google Cloud redirect URI match exactly.
- **Billing tab shows plans instead of self-hosted**: verify `SELF_HOSTED="true"` in both `wrangler.jsonc` and `cloudflare.config.ts` and redeploy.
