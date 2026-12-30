export type GuideCodeBlock = {
  label?: string;
  code: string;
};

export type GuideSection = {
  heading: string;
  paragraphs: string[];
  bullets?: string[];
  codeBlock?: GuideCodeBlock;
};

export type GuidePageData = {
  slug: string;
  category: string;
  metaTitle: string;
  metaDescription: string;
  title: string;
  description: string;
  directAnswer: string;
  readMinutes: number;
  sections: GuideSection[];
  steps?: { title: string; body: string; code?: string }[];
  comparisonRows?: { label: string; cells: string[] }[];
  faqs: { question: string; answer: string }[];
  relatedLinks: { href: string; label: string; body: string }[];
};

export const GUIDE_PAGES: GuidePageData[] = [
  {
    slug: "ai-chatbot-for-local-business",
    category: "Buyer's guide",
    metaTitle: "AI Chatbot for Local Businesses: 2026 Buyer's Guide",
    metaDescription:
      "How to choose and launch an AI chatbot for your local business website: what it should answer, how to train it on your content, lead capture, handoff and setup.",
    title: "AI chatbot for local businesses: how to choose and launch one",
    description:
      "A practical guide for local service business owners and office managers comparing AI chatbots, chat widgets and AI support desks — and what to set up first.",
    directAnswer:
      "An AI chatbot for a local business should answer common customer questions from your own website and documents, capture lead details, hand off to a person when needed and make it easy to fix wrong or missing answers. Start with your website content, review the assistant before publishing and keep a human path visible.",
    readMinutes: 8,
    sections: [
      {
        heading: "What an AI chatbot for a local business should do",
        paragraphs: [
          "Most local businesses do not need a general-purpose assistant that chats about anything. They need a reliable front desk that answers the same high-intent questions every day: Do you serve my area? What are your hours? Can you handle an emergency? How much does a typical job cost? How do I book?",
          "A useful website AI assistant does four jobs well: it answers from your own content, shows where an answer came from when possible, captures contact details for follow-up, and gets out of the way when a visitor wants a person.",
        ],
        bullets: [
          "Trained on your website, services, hours and policies, not generic model knowledge.",
          "Grounded answers with editable saved Q&A for pricing, safety and policy details.",
          "Lead capture that collects name, phone, address and job details in the conversation.",
          "Human handoff into a shared inbox with the full transcript and customer context.",
        ],
      },
      {
        heading: "AI chatbot vs AI receptionist vs AI support desk",
        paragraphs: [
          "The categories overlap, so compare them by the job you need done. A website chatbot handles visitors who are already browsing your site. An AI receptionist typically answers phone calls. An AI support desk combines the website assistant with a shared inbox, knowledge base and analytics so your team can take over the same thread.",
          "Most local businesses start with website chat because visitors are already on the site with questions. If most of your customers call from Google Maps instead, evaluate an AI receptionist or phone answering service separately.",
        ],
        bullets: [
          "Website chatbot: answers visitors on your site and collects messages.",
          "AI receptionist: answers inbound phone calls and qualifies callers.",
          "AI support desk: combines website AI answers, lead capture, shared inbox and knowledge management.",
        ],
      },
      {
        heading: "How to choose an AI chatbot for your website",
        paragraphs: [
          "Ask each vendor to show the same demo: train on your public website, answer five questions your customers actually ask, capture a lead and hand the conversation to a person. Pay attention to how the tool handles an answer it does not know.",
        ],
        bullets: [
          "Grounding: does it answer only from your content and show sources?",
          "Editing: can you add exact Q&A for prices, service areas and emergency rules?",
          "Handoff: can a teammate take over in the same thread without copying context?",
          "Widget control: can you match your brand and authorize only your domains?",
          "Billing: check how AI conversations, seats and conversations are metered.",
        ],
      },
      {
        heading: "Common mistakes when launching your first AI assistant",
        paragraphs: [
          "The biggest mistake is treating the chatbot as a one-time install. Your services, hours and policies change, and customer questions reveal gaps. Give your team a simple habit for reviewing unanswered questions and updating the source.",
          "The second mistake is hiding the human option. Visitors should be able to ask for a person, and urgent or high-value conversations should route to a teammate quickly.",
        ],
      },
    ],
    steps: [
      {
        title: "Collect your source content",
        body: "List your services, service area, hours, pricing policy, emergency guidance and booking process. Your public website is the best starting point.",
      },
      {
        title: "Train and review the assistant",
        body: "Crawl your website, upload important documents and add exact Q&A pairs for details that must be accurate.",
      },
      {
        title: "Test with real customer questions",
        body: "Take twenty questions from calls, emails and forms and run them through the assistant. Fix weak sources instead of only editing prompts.",
      },
      {
        title: "Install the widget and configure handoff",
        body: "Authorize your domain, customize the widget, set escalation keywords and decide who receives handoffs.",
      },
      {
        title: "Review conversations and improve",
        body: "Check unanswered questions weekly, add missing answers and watch resolution and satisfaction trends.",
      },
    ],
    faqs: [
      {
        question: "How much does an AI chatbot for a local business cost?",
        answer:
          "Pricing varies by vendor and billing model. Some tools charge per seat, some per AI conversation or resolution, and some per message credit. Cogni offers managed plans starting at $29/mo ($24/mo billed yearly) with a 7-day refund policy, or you can self-host the MIT open-source codebase for free on Cloudflare Workers.",
      },
      {
        question: "How long does it take to set up a website AI chatbot?",
        answer:
          "With a tool that crawls your website, a first draft can be ready in minutes. Plan extra time to review answers, add exact Q&A for pricing and policies, test real questions and configure handoff.",
      },
      {
        question: "Can an AI chatbot book appointments for a local business?",
        answer:
          "It can answer booking questions, collect preferred times and hand the request to your team or a connected calendar tool. Some platforms support direct booking integrations; check which actions run automatically and which need approval.",
      },
      {
        question: "Will an AI chatbot make up prices or policies?",
        answer:
          "Not if it is grounded in your content and configured carefully. Add exact Q&A for prices, service areas and emergency rules, review sources and track unanswered questions so the assistant escalates instead of guessing.",
      },
    ],
    relatedLinks: [
      {
        href: "/features/ai-chat-widget",
        label: "AI chat widget",
        body: "See how Cogni's widget matches your brand and captures leads on your website.",
      },
      {
        href: "/features/ai-customer-support",
        label: "AI customer support",
        body: "How Spark answers from your website with citations and human handoff.",
      },
      {
        href: "/compare",
        label: "Compare Cogni",
        body: "Compare Cogni with Chatwoot, Intercom, Tidio, Zendesk and other platforms.",
      },
    ],
  },
  {
    slug: "ai-customer-support-for-local-businesses",
    category: "Complete guide",
    metaTitle: "AI Customer Support for Local Businesses: 2026 Guide",
    metaDescription:
      "A complete guide to AI customer support for local businesses: website answers, shared inbox handoff, knowledge base, lead capture, analytics and how to get started.",
    title: "AI customer support for local businesses: the complete guide",
    description:
      "How local service businesses use AI customer support to answer common questions, capture leads, book jobs and give their team a calmer shared inbox.",
    directAnswer:
      "AI customer support for local businesses combines a website-trained AI assistant with a human shared inbox. The assistant answers routine questions from your own content, captures lead details and hands off when a person should step in — while your team keeps full context in one thread.",
    readMinutes: 9,
    sections: [
      {
        heading: "What AI customer support means for a local business",
        paragraphs: [
          "For a local service business, customer support is mostly pre-sales. Visitors want to know if you serve their area, whether you can handle their problem, how soon you can come out and how to book. Answering quickly is part of winning the job.",
          "AI customer support does not replace your team. It handles the repeated questions that block visitors from converting, then gives teammates a clean transcript and lead details for the conversations that need a person.",
        ],
      },
      {
        heading: "Website-trained answers beat generic chatbots",
        paragraphs: [
          "A generic chatbot that knows nothing about your business creates risk: it invents prices, guesses service areas or gives vague answers that frustrate visitors. A website-trained assistant retrieves information from your services, hours, locations and policies.",
          "Add exact saved Q&A for the answers that carry money or safety risk, such as diagnostic fees, emergency guidance, cancellation terms and service exclusions. If an answer is not in your knowledge base, the assistant should say so and offer a human path.",
        ],
      },
      {
        heading: "The four parts of a useful AI support desk",
        paragraphs: [
          "Local businesses get better results when the AI assistant, inbox, knowledge base and analytics share one workspace instead of living in separate tools.",
        ],
        bullets: [
          "AI assistant: Spark answers website questions from your content and cites sources.",
          "Shared inbox: teammates can pause AI, take over, assign, snooze, label and reply directly.",
          "Knowledge base: website pages, documents and exact Q&A are editable and show unanswered gaps.",
          "Analytics: see resolution rate, response time, satisfaction feedback and repeated questions.",
        ],
      },
      {
        heading: "How to measure whether AI support is working",
        paragraphs: [
          "Start with questions your visitors actually ask and the outcomes you want: faster first replies, more captured leads, fewer unanswered questions and less time spent on repetitive replies.",
          "Track resolution rate for AI-handled conversations, average reply time, satisfaction ratings, unanswered questions and how many conversations need human handoff. Review them monthly and update the knowledge base where gaps appear.",
        ],
      },
    ],
    steps: [
      {
        title: "Write down your top twenty questions",
        body: "Use real questions from calls, emails and contact forms. Group them by service, service area, pricing, hours and emergencies.",
      },
      {
        title: "Build your knowledge sources",
        body: "Start with your website pages, add documents and save exact answers for anything that must be precise.",
      },
      {
        title: "Connect a shared inbox and handoff rules",
        body: "Decide which keywords or situations should pause AI and route the thread to a teammate, and who owns those conversations.",
      },
      {
        title: "Publish and monitor real conversations",
        body: "Install the widget, review conversations weekly, fix missing answers and keep the human handoff visible.",
      },
    ],
    faqs: [
      {
        question: "Is AI customer support worth it for a small local business?",
        answer:
          "If your website gets repeated questions about services, hours, service areas, pricing or booking, AI customer support can answer them immediately and capture leads outside office hours. The value is highest when your team is busy or misses website inquiries.",
      },
      {
        question: "Does AI customer support replace human agents?",
        answer:
          "No. It handles routine questions and escalates conversations that need judgment, urgency or a relationship. Teammates can take over in the same shared inbox with the full transcript.",
      },
      {
        question: "How does Cogni keep AI answers accurate for local businesses?",
        answer:
          "Cogni retrieves answers from your website pages, documents and saved Q&A. You can review sources, add exact answers for sensitive topics and see knowledge gaps where Spark could not answer.",
      },
      {
        question: "What local businesses benefit most from AI customer support?",
        answer:
          "Plumbers, HVAC companies, roofers, electricians and other local service teams that answer recurring questions about service areas, availability, pricing policies and booking. See the use cases page for trade-specific examples.",
      },
    ],
    relatedLinks: [
      {
        href: "/features/shared-inbox",
        label: "Shared inbox",
        body: "See how Spark and your team work the same conversation with takeover and assignment.",
      },
      {
        href: "/features/knowledge-base",
        label: "Knowledge base",
        body: "How website pages, documents and saved Q&A keep answers grounded.",
      },
      {
        href: "/use-cases",
        label: "Use cases for local trades",
        body: "Examples for plumbing, HVAC, roofing and electrical companies.",
      },
      {
        href: "/compare/chatwoot",
        label: "Compare Cogni vs Chatwoot",
        body: "See how a focused local-business AI desk compares with open-source helpdesks.",
      },
    ],
  },
  {
    slug: "self-hosting-cogni",
    category: "Self-hosting guide",
    metaTitle: "Self-Hosting Cogni on Cloudflare Workers — Complete Guide",
    metaDescription:
      "Deploy open-source Cogni (MIT License) for free on your own Cloudflare account using Workers, D1, R2, Vectorize, Queues, Workflows, and Email Sending.",
    title: "How to self-host Cogni on Cloudflare Workers for free",
    description:
      "A complete step-by-step guide to deploying the MIT-licensed Cogni AI support desk on your own Cloudflare account with zero license fees and full data ownership.",
    directAnswer:
      "Cogni is open source under the MIT License and compiles directly into a single Cloudflare Worker. Set SELF_HOSTED=true, provision D1, R2, Vectorize (1024-dim @cf/baai/bge-m3), Queues, Workflows, Durable Objects, and Email Sending, run the Drizzle migrations, add your secrets, and deploy with cf deploy.",
    readMinutes: 10,
    sections: [
      {
        heading: "What runs in a self-hosted Cogni deployment",
        paragraphs: [
          'Cogni ships as one native Cloudflare Worker with no Docker containers, Redis clusters, or external Postgres servers to keep running. Setting SELF_HOSTED="true" disables Dodo Payments billing checks and unlocks every workspace feature on your instance.',
        ],
        bullets: [
          "Compute & realtime: Cloudflare Workers + Durable Objects (ConversationRoomDO).",
          "Database & search: Cloudflare D1 (SQLite + FTS5) + Vectorize (1024 dimensions, cosine metric for @cf/baai/bge-m3).",
          "Files & background jobs: Cloudflare R2 + Queues (cogni-ingestion + DLQ) + Workflows (onboarding crawl and source sync).",
          "Auth & platform emails: Better Auth (Email OTP + Google OAuth) + Cloudflare Email Sending (EMAIL binding).",
          "AI inference: OpenAI API key (primary) with optional OpenRouter fallback.",
        ],
      },
      {
        heading: "Prerequisites",
        paragraphs: [
          "Before starting, make sure you have a Cloudflare account with a domain managed in Cloudflare DNS, Node.js 22+, pnpm 11+, and an OpenAI API key (or OpenRouter API key).",
        ],
        codeBlock: {
          label: "Clone, install, and authenticate",
          code: `git clone https://github.com/FALAK097/cogni.git
cd cogni
pnpm install
npx wrangler login
npx cf auth login`,
        },
      },
      {
        heading: "Create Cloudflare resources",
        paragraphs: [
          "Provision your D1 database, R2 bucket, Vectorize index (must be 1024 dimensions with cosine distance to match @cf/baai/bge-m3), and ingestion queues.",
        ],
        codeBlock: {
          label: "Provision D1, R2, Vectorize, and Queues",
          code: `npx wrangler d1 create cogni-db
npx wrangler r2 bucket create cogni-uploads
npx wrangler vectorize create cogni-kb-vectors --dimensions=1024 --metric=cosine
npx wrangler queues create cogni-ingestion
npx wrangler queues create cogni-ingestion-dlq`,
        },
      },
      {
        heading: "Configure Cloudflare Email Sending with cf CLI",
        paragraphs: [
          "Cogni sends OTP verification codes, password resets, workspace invites, onboarding drips, and inactive-widget nudges using the native EMAIL binding. Onboard your sending domain or subdomain with the cf CLI and confirm DNS records report status ready.",
        ],
        codeBlock: {
          label: "Onboard your sending subdomain",
          code: `npx cf email-sending subdomains create -z yourdomain.com --name mail.yourdomain.com
npx cf email-sending subdomains list -z yourdomain.com
npx cf email-sending subdomains dns status <SUBDOMAIN_ID> -z yourdomain.com`,
        },
      },
      {
        heading: "Update wrangler.jsonc and cloudflare.config.ts",
        paragraphs: [
          'Replace the account ID, custom domain route, D1 database ID, R2 bucket name, and AUTH_EMAIL_FROM sender address with your own values. Set SELF_HOSTED to "true" so billing and checkout stay disabled.',
        ],
        codeBlock: {
          label: "Key vars in wrangler.jsonc",
          code: `"vars": {
  "ENV": "production",
  "SELF_HOSTED": "true",
  "BETTER_AUTH_URL": "https://support.yourdomain.com",
  "APP_ROOT_DOMAIN": "support.yourdomain.com",
  "AUTH_EMAIL_FROM": "Cogni <no-reply@mail.yourdomain.com>",
  "PLATFORM_EMAIL_REPLY_TO": "hello@yourdomain.com",
  "ADMIN_ALLOWLIST_EMAILS": "you@yourdomain.com",
  "OPENROUTER_FREE_MODEL": "openrouter/free"
}`,
        },
      },
      {
        heading: "Set Worker secrets",
        paragraphs: [
          'Store sensitive keys as Worker secrets (never commit them to git). When SELF_HOSTED="true", you do not need any Dodo Payments keys or product IDs.',
        ],
        codeBlock: {
          label: "Configure secrets with wrangler / cf CLI",
          code: `npx wrangler secret put BETTER_AUTH_SECRET
npx wrangler secret put OPENAI_API_KEY
# Optional AI fallback & crawler token
npx wrangler secret put OPENROUTER_API_KEY
npx wrangler secret put CLOUDFLARE_API_TOKEN
# Optional Google OAuth
npx wrangler secret put GOOGLE_CLIENT_ID
npx wrangler secret put GOOGLE_CLIENT_SECRET`,
        },
      },
      {
        heading: "Migrate the database and deploy",
        paragraphs: [
          "Apply the Drizzle D1 migrations to your remote database and deploy the Worker. Once live, open your domain to sign up with Email OTP or Google OAuth.",
        ],
        codeBlock: {
          label: "Migrate D1 and deploy",
          code: `pnpm db:migrate:remote
pnpm deploy`,
        },
      },
      {
        heading: "Google OAuth & updates",
        paragraphs: [
          "If enabling Google OAuth, add the redirect URI https://support.yourdomain.com/api/auth/callback/google in Google Cloud Console (and http://localhost:3000/api/auth/callback/google for local dev).",
          "To update an existing deployment later, pull the latest commits, install dependencies, run any new D1 migrations, and redeploy.",
        ],
        codeBlock: {
          label: "Updating your self-hosted instance",
          code: `git pull origin main
pnpm install
pnpm db:migrate:remote
pnpm deploy`,
        },
      },
      {
        heading: "Troubleshooting",
        paragraphs: [],
        bullets: [
          "Emails not arriving: confirm cf email-sending subdomains dns status reports ready and AUTH_EMAIL_FROM matches that exact domain or subdomain.",
          "Vectorize dimension errors: recreate cogni-kb-vectors with --dimensions=1024 --metric=cosine.",
          "Google OAuth redirect_uri_mismatch: verify BETTER_AUTH_URL matches your exact origin and the callback URI ends with /api/auth/callback/google.",
          'Billing UI still visible: confirm SELF_HOSTED is set to "true" in both wrangler.jsonc and cloudflare.config.ts and redeploy.',
        ],
      },
    ],
    steps: [
      {
        title: "Fork or clone the repo",
        body: "Grab the MIT-licensed source from GitHub and run pnpm install.",
      },
      {
        title: "Provision Cloudflare bindings",
        body: "Create D1, R2, Vectorize (1024-dim cosine), Queues, and onboard Email Sending via cf CLI.",
      },
      {
        title: "Configure env & secrets",
        body: 'Set SELF_HOSTED="true", your domain, AUTH_EMAIL_FROM, BETTER_AUTH_SECRET, and AI keys.',
      },
      {
        title: "Migrate & deploy",
        body: "Run pnpm db:migrate:remote and pnpm deploy to launch globally on Cloudflare Workers.",
      },
    ],
    faqs: [
      {
        question: "Is self-hosted Cogni really free?",
        answer:
          "Yes. Cogni is MIT open source with zero license fees. You only pay whatever your own Cloudflare Workers and OpenAI/OpenRouter usage costs directly (much of which fits within Cloudflare free tiers for small teams).",
      },
      {
        question: "Do I need Dodo Payments keys to self-host?",
        answer:
          'No. When SELF_HOSTED="true" (or when DODO_PAYMENTS_API_KEY is unset), Cogni automatically runs in self-hosted mode with all workspace features unlocked.',
      },
      {
        question: "Can I migrate from managed Cogni Cloud to self-hosted later?",
        answer:
          "Yes. You can export your workspace data and re-import your knowledge sources, Q&A pairs, and widget settings into your own Cloudflare instance anytime.",
      },
      {
        question: "Does self-hosted Cogni support Email OTP and scheduled emails?",
        answer:
          "Yes. Once you onboard your domain with cf email-sending subdomains create and deploy the Worker cron trigger (0 */6 * * *), all OTP, welcome, invite, onboarding, and 3d/7d inactive-widget emails work automatically.",
      },
    ],
    relatedLinks: [
      {
        href: "/guides/ai-chatbot-for-local-business",
        label: "AI chatbot buyer's guide",
        body: "Decide what to train, test, and configure before launching Spark.",
      },
      {
        href: "/compare/chatwoot",
        label: "Cogni vs Chatwoot",
        body: "Compare Cogni's serverless Cloudflare stack with Rails/Docker self-hosting.",
      },
      {
        href: "/refund-policy",
        label: "7-day refund policy",
        body: "Try managed cloud risk-free before deciding whether to self-host.",
      },
    ],
  },
];

export function getGuidePage(slug: string) {
  return GUIDE_PAGES.find((guide) => guide.slug === slug);
}
