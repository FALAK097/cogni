export const BRAND = {
  name: "Cogni",
  tagline: "AI support desk and Spark for local businesses",
  domain: "cogni.morrowoodstudio.dev",
  adminEmail: "galafalak09@gmail.com",
  legalEmail: "galafalak09@gmail.com",
  description:
    "Cogni turns any local business website into a branded AI support desk powered by Spark, with a shared inbox and knowledge base, in under 60 seconds.",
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
