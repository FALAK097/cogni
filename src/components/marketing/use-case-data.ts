export type UseCasePageData = {
  slug: "plumbing" | "hvac" | "roofing" | "electrical";
  name: string;
  category: string;
  metaTitle: string;
  metaDescription: string;
  eyebrow: string;
  title: string;
  description: string;
  directAnswer: string;
  customerQuestions: string[];
  highlights: { title: string; body: string }[];
  workflows: { title: string; body: string }[];
  faqs: { question: string; answer: string }[];
};

export const USE_CASE_PAGES: UseCasePageData[] = [
  {
    slug: "plumbing",
    name: "Plumbing companies",
    category: "Plumbing",
    metaTitle: "AI Customer Support for Plumbers - Cogni",
    metaDescription:
      "Cogni helps plumbing companies answer service area, hours and emergency questions with a website-trained AI assistant, capture leads and hand off to the team.",
    eyebrow: "AI customer support for plumbers",
    title: "AI customer support for plumbing companies",
    description:
      "Plumbing websites get the same urgent questions every day: do you serve my area, can you fix a leak tonight, what does a water heater install cost and how soon can someone come out? Spark answers from your own pages and hands urgent jobs to your team.",
    directAnswer:
      "Cogni gives plumbing companies a website AI assistant trained on their services, service area, hours and policies. Spark answers visitor questions, captures name, phone, address and urgency, and sends the conversation to a shared inbox for booking or dispatch.",
    customerQuestions: [
      "Do you service my city or ZIP code?",
      "Do you handle emergency leaks or burst pipes?",
      "How much does a water heater replacement cost?",
      "Can I book a drain cleaning or inspection?",
      "Are you licensed and insured?",
      "What are your weekend or after-hours rates?",
    ],
    highlights: [
      {
        title: "Answer service-area questions instantly",
        body: "Spark uses your service-area pages and saved Q&A to tell visitors whether you cover their city or ZIP code - without making them call first.",
      },
      {
        title: "Capture urgent job details",
        body: "Configured intake asks for name, phone, address, service type and urgency so your team receives a useful lead instead of a vague chat.",
      },
      {
        title: "Route emergencies to a person",
        body: "Escalation keywords and after-hours rules pause Spark and move urgent conversations into the shared inbox for a teammate to handle.",
      },
    ],
    workflows: [
      {
        title: "After-hours website questions",
        body: "When the office is closed, Spark answers hours, service-area and emergency questions from your published knowledge and collects callback details.",
      },
      {
        title: "Quote and booking intake",
        body: "Visitors asking about water heaters, repiping or drain cleaning get grounded answers, then Spark captures the job details your estimator needs.",
      },
      {
        title: "Emergency escalation",
        body: "Burst pipes, no hot water and sewer backups can trigger handoff so an on-call teammate sees the full transcript and contact details right away.",
      },
    ],
    faqs: [
      {
        question: "Can Spark answer emergency plumbing questions?",
        answer:
          "Yes. You control the emergency guidance and escalation rules. Spark can share your emergency phone number, capture the address and issue, and hand the conversation to your team instead of guessing.",
      },
      {
        question: "Where does Cogni get plumbing service and pricing information?",
        answer:
          "Cogni crawls your public website pages and lets you add documents and exact Q&A pairs. For pricing, add a saved answer with your approved ranges or policy so Spark never invents a price.",
      },
      {
        question: "Can plumbing companies use Cogni for lead capture?",
        answer:
          "Yes. Configure visitor intake to collect name, phone, email, service address and job details. Leads appear in the shared inbox with the conversation context.",
      },
    ],
  },
  {
    slug: "hvac",
    name: "HVAC companies",
    category: "HVAC",
    metaTitle: "AI Customer Support for HVAC Companies - Cogni",
    metaDescription:
      "Turn your HVAC website into an AI assistant that answers heating, cooling, maintenance and service-area questions, captures leads and hands urgent calls to your team.",
    eyebrow: "AI customer support for HVAC companies",
    title: "AI customer support for HVAC companies",
    description:
      "HVAC customers ask about AC repair, furnace tune-ups, maintenance plans, financing and emergency service at all hours. Cogni turns your website into Spark, an AI assistant that answers from your own content and passes qualified jobs to your team.",
    directAnswer:
      "Cogni helps HVAC companies answer common heating and cooling questions on their website, capture service requests and maintenance-plan leads, and escalate no-heat or no-cool emergencies to a shared inbox.",
    customerQuestions: [
      "My AC is not cooling - can someone come out today?",
      "Do you offer furnace tune-ups or maintenance plans?",
      "What size system do I need for my home?",
      "Do you offer financing or rebates?",
      "Which cities and ZIP codes do you serve?",
      "How quickly can you install a new system?",
    ],
    highlights: [
      {
        title: "Answer seasonal demand",
        body: "Spark answers common AC, furnace, thermostat and maintenance questions from your service pages and saved Q&A, even during peak season.",
      },
      {
        title: "Qualify service requests",
        body: "Visitor intake captures system type, address, issue and preferred timing so your dispatcher can prioritize real jobs.",
      },
      {
        title: "Escalate no-heat and no-cool",
        body: "Configured keywords and low-confidence rules move urgent comfort issues into the shared inbox with the full conversation attached.",
      },
    ],
    workflows: [
      {
        title: "Peak-season website chat",
        body: "While phones are busy, Spark answers routine questions and collects callback details so your team can return to qualified leads.",
      },
      {
        title: "Maintenance-plan questions",
        body: "Explain tune-up visits, plan benefits and scheduling rules from your published content, then offer the next step to sign up or book.",
      },
      {
        title: "System replacement leads",
        body: "Visitors researching a new AC or furnace get grounded answers, then Spark gathers home and system details for an estimate.",
      },
    ],
    faqs: [
      {
        question: "Can Cogni help HVAC companies during peak season?",
        answer:
          "Yes. Spark handles common website questions and captures service request details so your office team can focus on scheduling and dispatch.",
      },
      {
        question: "How do we keep HVAC pricing answers accurate?",
        answer:
          "Add exact Q&A pairs for diagnostic fees, installation ranges or financing policies. Spark answers from your published knowledge and cites the source.",
      },
      {
        question: "Can urgent no-heat calls reach a person?",
        answer:
          "Yes. Configure escalation keywords and visitor-intake rules to pause Spark and notify your team in the shared inbox for urgent heating or cooling issues.",
      },
    ],
  },
  {
    slug: "roofing",
    name: "Roofing companies",
    category: "Roofing",
    metaTitle: "AI Customer Support for Roofing Companies - Cogni",
    metaDescription:
      "Give roofing companies a website AI assistant for storm damage, inspection and estimate questions. Spark answers from your content, captures leads and hands off to your team.",
    eyebrow: "AI customer support for roofers",
    title: "AI customer support for roofing companies",
    description:
      "Roofing leads ask about storm damage, inspections, insurance claims, warranties and materials before they request an estimate. Cogni answers those questions from your website content and captures the details your team needs to follow up.",
    directAnswer:
      "Cogni gives roofing companies a website AI assistant that answers common roofing, inspection and storm-damage questions, captures property and project details, and hands qualified estimate requests to a shared inbox.",
    customerQuestions: [
      "Do you offer free roof inspections or estimates?",
      "Can you help with storm or hail damage and insurance claims?",
      "How long does a roof replacement take?",
      "What roofing materials do you install?",
      "Do you offer warranties?",
      "Do you work in my city or neighborhood?",
    ],
    highlights: [
      {
        title: "Pre-qualify estimate requests",
        body: "Configured intake captures property address, roof type, issue and timeline so your team can prioritize inspections that fit your service area.",
      },
      {
        title: "Explain storm and inspection steps",
        body: "Spark answers inspection, insurance and warranty questions from your pages, without inventing claim outcomes or guaranteed approvals.",
      },
      {
        title: "Human handoff for complex claims",
        body: "When a visitor needs a person, Spark pauses and hands the full thread to your team in the shared inbox with contact details.",
      },
    ],
    workflows: [
      {
        title: "Storm-season inquiry triage",
        body: "After a storm, Spark answers common inspection and insurance questions and collects address and damage details for your team.",
      },
      {
        title: "Roof replacement research",
        body: "Visitors comparing materials, timelines and warranties get grounded answers and a clear next step to schedule an inspection.",
      },
      {
        title: "Service-area screening",
        body: "Spark checks your published service area content so visitors know whether your company works in their neighborhood.",
      },
    ],
    faqs: [
      {
        question: "Can Spark answer roofing insurance questions?",
        answer:
          "Spark can explain your published process for inspections, documentation and working with insurance adjusters. It should not promise claim outcomes, so add exact Q&A for your policy.",
      },
      {
        question: "How does Cogni capture roofing leads?",
        answer:
          "Configure visitor intake to collect name, phone, email, property address, roof issue and preferred inspection time. The lead and transcript land in the shared inbox.",
      },
      {
        question: "Can roofing companies use their own documents?",
        answer:
          "Yes. Upload PDF, DOCX, TXT or Markdown files such as warranty sheets and service guides, or save exact Q&A pairs your team relies on.",
      },
    ],
  },
  {
    slug: "electrical",
    name: "Electrical contractors",
    category: "Electrical",
    metaTitle: "AI Customer Support for Electrical Contractors - Cogni",
    metaDescription:
      "Cogni helps electrical contractors answer panel, EV charger, outage and estimate questions on their website, capture leads and route urgent electrical issues to the team.",
    eyebrow: "AI customer support for electricians",
    title: "AI customer support for electrical contractors",
    description:
      "Electrical customers want to know whether an issue is urgent, whether you handle panel upgrades or EV chargers, if you serve their area and how to book an electrician. Spark answers from your website and routes the rest to your team.",
    directAnswer:
      "Cogni gives electrical contractors a website AI assistant that answers common residential and commercial electrical questions, captures job details and escalates urgent safety issues to a shared inbox.",
    customerQuestions: [
      "Is my power outage an emergency or should I call the utility?",
      "Do you install EV chargers or electrical panels?",
      "Do you work on commercial properties?",
      "Are you licensed and insured?",
      "Do you serve my city or ZIP code?",
      "Can I get an estimate for a wiring or lighting project?",
    ],
    highlights: [
      {
        title: "Safety-first answers",
        body: "Spark shares your published safety guidance and emergency instructions, then escalates urgent electrical issues instead of guessing.",
      },
      {
        title: "Qualify project requests",
        body: "Configured intake collects property type, service needed, address and timing for panel upgrades, EV chargers, lighting and repairs.",
      },
      {
        title: "Residential and commercial routing",
        body: "Saved Q&A and labels help separate residential service requests from commercial project inquiries in the shared inbox.",
      },
    ],
    workflows: [
      {
        title: "Urgent electrical issue triage",
        body: "Spark shares safety guidance, captures contact details and escalates burning smells, sparking outlets or exposed wiring to your team.",
      },
      {
        title: "EV charger and panel upgrades",
        body: "Visitors researching charger installation or panel upgrades get grounded answers and can submit property details for an estimate.",
      },
      {
        title: "After-hours website questions",
        body: "Spark answers service-area, licensing and scheduling questions outside office hours and collects callback information for the next business day.",
      },
    ],
    faqs: [
      {
        question: "Can Spark handle electrical emergency questions safely?",
        answer:
          "Spark follows the exact emergency guidance and escalation rules you configure. For urgent safety concerns it should share your instructions and route the thread to a person rather than speculate.",
      },
      {
        question: "Can electrical contractors collect job details with Cogni?",
        answer:
          "Yes. Visitor intake can collect name, phone, email, property address, service type and urgency so your team gets a useful request in the shared inbox.",
      },
      {
        question: "Does Cogni work for commercial electrical inquiries?",
        answer:
          "Yes. Add saved Q&A for commercial services and use visitor intake and labels to help route larger project inquiries to the right teammate.",
      },
    ],
  },
];

export function getUseCasePage(slug: string) {
  return USE_CASE_PAGES.find((useCase) => useCase.slug === slug);
}
