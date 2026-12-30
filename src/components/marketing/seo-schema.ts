import {
  absoluteUrl,
  CONTACT_EMAIL,
  GITHUB_URL,
  MORROWOOD_URL,
  OG_IMAGE_URL,
  SITE_NAME,
  SITE_URL,
} from "@/lib/seo";

const organizationId = `${SITE_URL}/#organization`;
const websiteId = `${SITE_URL}/#website`;
const softwareId = `${SITE_URL}/#software`;

export const organizationGraph = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "Organization",
      "@id": organizationId,
      name: SITE_NAME,
      legalName: "Morrowood Studio",
      url: SITE_URL,
      logo: {
        "@type": "ImageObject",
        url: `${SITE_URL}/assets/cogni.png`,
      },
      email: CONTACT_EMAIL,
      sameAs: [GITHUB_URL, MORROWOOD_URL],
      parentOrganization: {
        "@type": "Organization",
        name: "Morrowood Studio",
        url: MORROWOOD_URL,
      },
      description:
        "Cogni is an open-source (MIT) AI support desk for local businesses. Spark answers website questions from your own content, captures leads, books jobs and hands conversations to your team in a shared inbox.",
    },
    {
      "@type": "WebSite",
      "@id": websiteId,
      name: SITE_NAME,
      url: SITE_URL,
      description:
        "AI customer support, website chat widget, shared inbox and knowledge base for local businesses.",
      inLanguage: "en-US",
      publisher: { "@id": organizationId },
    },
    {
      "@type": "SoftwareApplication",
      "@id": softwareId,
      name: SITE_NAME,
      applicationCategory: "BusinessApplication",
      applicationSubCategory: "Customer Support Software",
      operatingSystem: "Web",
      url: SITE_URL,
      description:
        "Cogni turns a local business website into Spark, a trained AI support assistant with a shared inbox, knowledge base, lead capture and booking prompts.",
      image: OG_IMAGE_URL,
      license: "https://opensource.org/licenses/MIT",
      offers: [
        {
          "@type": "Offer",
          name: "Starter (Monthly)",
          price: "29",
          priceCurrency: "USD",
          url: `${SITE_URL}/#pricing`,
        },
        {
          "@type": "Offer",
          name: "Starter (Yearly)",
          price: "288",
          priceCurrency: "USD",
          url: `${SITE_URL}/#pricing`,
        },
        {
          "@type": "Offer",
          name: "Growth (Monthly)",
          price: "79",
          priceCurrency: "USD",
          url: `${SITE_URL}/#pricing`,
        },
        {
          "@type": "Offer",
          name: "Growth (Yearly)",
          price: "780",
          priceCurrency: "USD",
          url: `${SITE_URL}/#pricing`,
        },
        {
          "@type": "Offer",
          name: "Self-Hosted (MIT Open Source)",
          price: "0",
          priceCurrency: "USD",
          url: `${SITE_URL}/guides/self-hosting-cogni`,
        },
      ],
      featureList: [
        "Website-trained AI support assistant (Spark)",
        "Shared inbox with AI and human handoff",
        "Knowledge base with source citations and knowledge gaps",
        "Customizable website chat widget",
        "Lead capture and appointment booking prompts",
        "Support analytics and CSAT feedback",
        "Composio integrations, webhooks and tool policies",
        "Remote MCP server with scoped tokens and agent-ready docs",
      ],
      publisher: { "@id": organizationId },
    },
  ],
};

export function faqSchema(items: readonly { question: string; answer: string }[]) {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: items.map((item) => ({
      "@type": "Question",
      name: item.question,
      acceptedAnswer: {
        "@type": "Answer",
        text: item.answer,
      },
    })),
  };
}

export function breadcrumbSchema(items: { name: string; path: string }[]) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: item.name,
      item: absoluteUrl(item.path),
    })),
  };
}

export function itemListSchema({
  name,
  description,
  items,
}: {
  name: string;
  description: string;
  items: { name: string; path: string; description?: string }[];
}) {
  return {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name,
    description,
    numberOfItems: items.length,
    itemListElement: items.map((item, index) => ({
      "@type": "ListItem",
      position: index + 1,
      url: absoluteUrl(item.path),
      name: item.name,
      ...(item.description ? { description: item.description } : {}),
    })),
  };
}

export function webPageSchema({
  type = "WebPage",
  name,
  description,
  path,
  dateModified,
  datePublished,
  about,
}: {
  type?: "WebPage" | "CollectionPage" | "AboutPage" | "Article";
  name: string;
  description: string;
  path: string;
  dateModified?: string;
  datePublished?: string;
  about?: string;
}) {
  const url = absoluteUrl(path);
  if (type === "Article") {
    return {
      "@context": "https://schema.org",
      "@type": "Article",
      headline: name,
      description,
      url,
      mainEntityOfPage: url,
      datePublished: datePublished ?? "2026-12-29",
      dateModified: dateModified ?? "2026-12-29",
      author: { "@type": "Organization", name: "Morrowood Studio", url: MORROWOOD_URL },
      publisher: { "@id": organizationId },
      image: OG_IMAGE_URL,
      inLanguage: "en-US",
    };
  }
  return {
    "@context": "https://schema.org",
    "@type": type,
    name,
    description,
    url,
    ...(dateModified ? { dateModified } : {}),
    ...(about
      ? { about: { "@type": "SoftwareApplication", "@id": softwareId, name: SITE_NAME } }
      : {}),
    isPartOf: { "@id": websiteId },
    inLanguage: "en-US",
  };
}
