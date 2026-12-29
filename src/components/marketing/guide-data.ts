export type GuideSection = {
  heading: string;
  paragraphs: string[];
  bullets?: string[];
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
  steps?: { title: string; body: string }[];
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
          "Pricing varies by vendor and billing model. Some tools charge per seat, some per AI conversation or resolution, and some per message credit. Compare the total cost for your expected monthly conversations and ask how AI usage is metered before choosing.",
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
];

export function getGuidePage(slug: string) {
  return GUIDE_PAGES.find((guide) => guide.slug === slug);
}
