export const BRAND = {
  name: "Cogni",
  tagline: "AI customer support & lead agents for home-service teams",
  domain: "cogni.morrowoodstudio.dev",
  adminEmail: "galafalak09@gmail.com",
  legalEmail: "galafalak09@gmail.com",
  description:
    "Cogni turns any roofing, HVAC, plumbing, or electrical website into a branded AI support, lead-capture, and booking agent with a live shared inbox in under 60 seconds.",
} as const;

export const TRADE_VERTICALS = [
  "ROOFING",
  "HVAC",
  "PLUMBING",
  "ELECTRICAL",
  "GENERAL_SERVICE",
] as const;

export type TradeVertical = (typeof TRADE_VERTICALS)[number];

export const WORKSPACE_STATUSES = ["DEMO", "LIVE", "PAUSED"] as const;
export type WorkspaceStatus = (typeof WORKSPACE_STATUSES)[number];
