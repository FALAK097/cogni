import { generateText, Output } from "ai";
import { z } from "zod";

import type { ExtractedBrand } from "@/features/onboarding/server/brand-extractor";
import type { CrawledPage } from "@/features/onboarding/server/site-crawler";
import { DEFAULT_OPENAI_MODEL, getPrimaryAndFallbackModels } from "@/lib/ai/providers";
import { TRADE_VERTICALS, type TradeVertical } from "@/lib/brand";
import { logInfo } from "@/lib/logging/logger";

export const agentSynthesisSchema = z.object({
  businessName: z.string().trim().min(1).max(120),
  tradeVertical: z.enum(TRADE_VERTICALS),
  displayName: z.string().trim().min(1).max(60),
  welcomeMessage: z.string().trim().min(5).max(300),
  instructions: z.string().trim().min(20).max(2000),
  escalationKeywords: z.array(z.string().trim().min(2).max(40)).min(3).max(12),
  emergencyPhone: z.string().trim().max(32).nullable(),
  serviceAreas: z.array(z.string().trim().min(2).max(80)).max(15),
  businessHours: z.string().trim().max(240).nullable(),
  starterPrompts: z.array(z.string().trim().min(5).max(90)).length(4),
  qaPairs: z
    .array(
      z.object({
        question: z.string().trim().min(5).max(220),
        answer: z.string().trim().min(10).max(1200),
        category: z.string().trim().min(2).max(40),
      }),
    )
    .min(3)
    .max(6),
});

export type SynthesizedAgent = z.infer<typeof agentSynthesisSchema>;

function inferVerticalDeterministically(text: string): TradeVertical {
  const lower = text.toLowerCase();
  if (/\b(roof|roofing|shingle|gutter|flashing|leak)\b/.test(lower)) return "ROOFING";
  if (/\b(hvac|furnace|ac repair|air conditioning|heat pump|duct)\b/.test(lower)) return "HVAC";
  if (/\b(plumb|plumber|drain|water heater|pipe|sewer)\b/.test(lower)) return "PLUMBING";
  if (/\b(electric|electrician|wiring|breaker|panel upgrade|ev charger)\b/.test(lower)) {
    return "ELECTRICAL";
  }
  return "GENERAL_SERVICE";
}

function buildDeterministicFallback(
  brand: ExtractedBrand,
  pages: CrawledPage[],
  uploadedTexts: { title: string; text: string }[] = [],
): SynthesizedAgent {
  const combinedText = [
    brand.businessName,
    brand.description ?? "",
    ...pages.slice(0, 5).map((p) => `${p.title} ${p.markdown.slice(0, 600)}`),
    ...uploadedTexts.slice(0, 3).map((doc) => `${doc.title} ${doc.text.slice(0, 600)}`),
  ].join(" ");
  const vertical = inferVerticalDeterministically(combinedText);
  const name = brand.businessName || "Your Service Team";

  const starterByVertical: Record<TradeVertical, string[]> = {
    ROOFING: [
      "Can I get a free roof inspection or estimate?",
      "Do you handle storm damage and insurance claims?",
      "What areas do you serve for roof repairs?",
      "How quickly can you fix an active roof leak?",
    ],
    HVAC: [
      "Do you offer emergency AC or heating repair?",
      "How can I schedule a tune-up or inspection?",
      "What areas do you cover for HVAC service?",
      "Do you offer financing for system replacement?",
    ],
    PLUMBING: [
      "Do you handle emergency leaks or clogs?",
      "How can I book a plumber or request a quote?",
      "Which neighborhoods do you service?",
      "Do you repair and install water heaters?",
    ],
    ELECTRICAL: [
      "Can I request a quote for electrical work?",
      "Do you handle panel upgrades and EV chargers?",
      "Do you offer emergency electrician dispatch?",
      "What areas do you serve?",
    ],
    GENERAL_SERVICE: [
      "What services do you offer?",
      "How can I request an estimate or quote?",
      "What areas do you serve?",
      "What are your hours and emergency options?",
    ],
  };

  const keywords = [
    "human",
    "agent",
    "manager",
    "emergency",
    "urgent",
    "callback",
    "complaint",
    "warranty",
  ];

  const qaPairs = [
    {
      question: `What services does ${name} provide?`,
      answer:
        brand.description?.trim() ||
        `We help homeowners and property managers with reliable service. Ask about your specific issue or share your contact details for a quote.`,
      category: "SERVICES",
    },
    {
      question: `How can I contact ${name} or request an estimate?`,
      answer: brand.phone
        ? `You can call us directly at ${brand.phone} or share your name, email, phone, and issue right here for a fast callback.`
        : `Share your name, email, phone number, and a brief description of your project right here and our team will follow up.`,
      category: "BOOKING",
    },
    {
      question: `Where does ${name} operate?`,
      answer:
        brand.serviceAreas.length > 0
          ? `We serve ${brand.serviceAreas.join(", ")}. Share your zip or postal code to confirm coverage.`
          : `Share your city or postal code and we will confirm service availability with our team.`,
      category: "SERVICE_AREA",
    },
  ];

  return {
    businessName: name,
    tradeVertical: vertical,
    displayName: `${name} Assistant`.slice(0, 60),
    welcomeMessage: `Hi! Welcome to ${name}. How can we help with your project today?`,
    instructions: `You are the helpful customer support assistant for ${name}. Answer questions accurately using only verified business facts and retrieved sources. Be concise, calm, and practical. If a homeowner reports an active emergency or requests a quote, collect their issue details and contact info so the team can follow up quickly. Never invent pricing or availability.`,
    escalationKeywords: keywords,
    emergencyPhone: brand.phone,
    serviceAreas: brand.serviceAreas,
    businessHours: brand.businessHours,
    starterPrompts: starterByVertical[vertical],
    qaPairs,
  };
}

export async function synthesizeContractorAgent({
  brand,
  pages,
  uploadedTexts = [],
}: {
  brand: ExtractedBrand;
  pages: CrawledPage[];
  uploadedTexts?: { title: string; text: string }[];
}): Promise<SynthesizedAgent> {
  const sections: string[] = [
    `Business Name Hint: ${brand.businessName}`,
    `Website: ${brand.websiteUrl}`,
    brand.phone ? `Phone: ${brand.phone}` : "",
    brand.businessHours ? `Hours: ${brand.businessHours}` : "",
    brand.serviceAreas.length > 0 ? `Service Areas: ${brand.serviceAreas.join(", ")}` : "",
    brand.description ? `Meta Description: ${brand.description}` : "",
  ].filter(Boolean);

  let budget = 14_000;
  for (const page of pages.slice(0, 10)) {
    if (budget <= 400) break;
    const excerpt = page.markdown.slice(0, Math.min(2_200, budget));
    sections.push(`--- PAGE: ${page.title} (${page.url}) ---\n${excerpt}`);
    budget -= excerpt.length;
  }

  for (const upload of uploadedTexts.slice(0, 3)) {
    if (budget <= 400) break;
    const excerpt = upload.text.slice(0, Math.min(2_000, budget));
    sections.push(`--- DOCUMENT: ${upload.title} ---\n${excerpt}`);
    budget -= excerpt.length;
  }

  const prompt = sections.join("\n\n");
  const system =
    "You configure AI customer support agents for local home-service businesses (roofing, HVAC, plumbing, electrical, general trades). Produce strictly grounded details from the website content provided. Never fabricate prices, licenses, phone numbers, or service guarantees not supported by the source text.";

  let models: ReturnType<typeof getPrimaryAndFallbackModels> | null = null;
  try {
    models = getPrimaryAndFallbackModels("OPENAI", DEFAULT_OPENAI_MODEL);
  } catch {
    return buildDeterministicFallback(brand, pages, uploadedTexts);
  }

  const candidates = [models.primary, ...(models.fallback ? [models.fallback] : [])];
  for (const candidate of candidates) {
    try {
      const result = await generateText({
        model: candidate.model,
        output: Output.object({ schema: agentSynthesisSchema }),
        system,
        prompt,
        timeout: { totalMs: 35_000, stepMs: 25_000 },
      });
      return agentSynthesisSchema.parse(result.output);
    } catch (error) {
      logInfo("onboarding.synthesize.model_failed", {
        provider: candidate.modelProvider,
        model: candidate.modelName,
        error: error instanceof Error ? error.message : "Synthesis failed.",
      });
    }
  }

  return buildDeterministicFallback(brand, pages, uploadedTexts);
}
