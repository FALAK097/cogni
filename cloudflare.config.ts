import { bindings, defineConfig, exports, triggers } from "cf/config";

export default defineConfig(({ mode }) => {
  const isDev = mode === "development";

  return {
    accountId: "598a393819cd44e21ef2145dabea9a2f",
    worker: {
      name: "cogni",
      entrypoint: "./src/server.ts",
      compatibilityDate: "2026-11-08",
      compatibilityFlags: ["nodejs_compat"],
      limits: { cpuMs: 10_000 },
      observability: { enabled: true },
      domains: isDev ? undefined : ["cogni.morrowoodstudio.dev"],
      exports: {
        DOQueueHandler: exports.durableObject({ state: "deleted" }),
        DOShardedTagCache: exports.durableObject({ state: "deleted" }),
        ConversationRoomDO: exports.durableObject({ storage: "sqlite" }),
        OnboardingCrawlWorkflow: exports.workflow({
          name: isDev ? "cogni-onboarding-crawl-dev" : "cogni-onboarding-crawl",
        }),
        SourceSyncWorkflow: exports.workflow({
          name: isDev ? "cogni-source-sync-dev" : "cogni-source-sync",
        }),
      },
      env: {
        DB: bindings.d1({
          name: "cogni-db",
          id: "752d0d66-9897-4fb9-a8b2-fe40ca1a8071",
        }),
        UPLOADS: bindings.r2({
          name: isDev ? "widget-development" : "widget-prod-uploads",
        }),
        AI: bindings.ai(),
        VECTOR_INDEX: bindings.vectorize({
          name: isDev ? "cogni-kb-vectors-dev" : "cogni-kb-vectors",
        }),
        INGESTION_QUEUE: bindings.queue({
          name: isDev ? "cogni-ingestion-dev" : "cogni-ingestion",
        }),
        EMAIL: bindings.sendEmail(),
        CONVERSATION_ROOM: bindings.durableObject({
          worker: "cogni",
          exportName: "ConversationRoomDO",
        }),
        ONBOARDING_WORKFLOW: bindings.workflow({
          name: isDev ? "cogni-onboarding-crawl-dev" : "cogni-onboarding-crawl",
          worker: "cogni",
          exportName: "OnboardingCrawlWorkflow",
        }),
        SOURCE_SYNC_WORKFLOW: bindings.workflow({
          name: isDev ? "cogni-source-sync-dev" : "cogni-source-sync",
          worker: "cogni",
          exportName: "SourceSyncWorkflow",
        }),
        ENV: bindings.text(isDev ? "development" : "production"),
        BETTER_AUTH_URL: bindings.text(
          isDev ? "http://127.0.0.1:3000" : "https://cogni.morrowoodstudio.dev",
        ),
        APP_ROOT_DOMAIN: bindings.text("cogni.morrowoodstudio.dev"),
        ADMIN_ALLOWLIST_EMAILS: bindings.text("galafalak09@gmail.com"),
        ALLOW_INVITED_CLIENT_LOGIN: bindings.text(isDev ? "true" : "false"),
        SELF_HOSTED: bindings.text("false"),
        AUTH_EMAIL_FROM: bindings.text("Cogni <no-reply@cogni.morrowoodstudio.dev>"),
        PLATFORM_EMAIL_REPLY_TO: bindings.text("hello@morrowoodstudio.dev"),
        DODO_PAYMENTS_ENVIRONMENT: bindings.text(isDev ? "test_mode" : "live_mode"),
        OPENROUTER_FREE_MODEL: bindings.text("openrouter/free"),
        CLOUDFLARE_ACCOUNT_ID: bindings.text("598a393819cd44e21ef2145dabea9a2f"),
        R2_BUCKET_NAME: bindings.text(isDev ? "widget-development" : "widget-prod-uploads"),
        UPLOAD_STORAGE: bindings.text("r2"),
        BETTER_AUTH_SECRET: bindings.secret(),
        GOOGLE_CLIENT_ID: bindings.secret(),
        GOOGLE_CLIENT_SECRET: bindings.secret(),
        OPENAI_API_KEY: bindings.secret(),
        OPENROUTER_API_KEY: bindings.secret(),
        CLOUDFLARE_API_TOKEN: bindings.secret(),
        COMPOSIO_API_KEY: bindings.secret(),
        COMPOSIO_CONSUMER_API_KEY: bindings.secret(),
        COMPOSIO_WEBHOOK_SECRET: bindings.secret(),
        CRON_SECRET: bindings.secret(),
        RESEND_API_KEY: bindings.secret(),
        RESEND_FROM_EMAIL: bindings.secret(),
        RESEND_WEBHOOK_SECRET: bindings.secret(),
        INGESTION_SHARED_SECRET: bindings.secret(),
        // Optional Dodo Payments secrets (DODO_PAYMENTS_API_KEY, DODO_PAYMENTS_WEBHOOK_KEY,
        // and DODO_*_PRODUCT_ID) are read from Worker secrets when configured.
      },
      triggers: isDev
        ? []
        : [
            triggers.queue({
              name: "cogni-ingestion",
              maxBatchSize: 10,
              maxRetries: 5,
              retryDelay: 30,
              deadLetterQueue: "cogni-ingestion-dlq",
            }),
            triggers.scheduled({ schedule: "0 */6 * * *" }),
          ],
    },
  };
});
