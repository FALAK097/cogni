import { parsePhoneNumberFromString } from "libphonenumber-js/min";

import { htmlToMarkdown } from "@/features/knowledge/server/chunk";
import { assertPublicHttpUrl, fetchPublicText } from "@/features/knowledge/server/safe-fetch";
import { BRAND_COLOR } from "@/lib/widget-accent";

export type ExtractedBrand = {
  websiteUrl: string;
  businessName: string;
  description: string | null;
  logoUrl: string | null;
  primaryColor: string;
  phone: string | null;
  businessHours: string | null;
  serviceAreas: string[];
  homepageHtml: string;
  homepageMarkdown: string;
};

const BUSINESS_TYPES = new Set([
  "localbusiness",
  "organization",
  "homeandconstructionbusiness",
  "roofingcontractor",
  "hvacbusiness",
  "plumber",
  "electrician",
  "generalcontractor",
  "housepainter",
  "locksmith",
]);

function normalizeHex(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  const shortMatch = trimmed.match(/^#([0-9a-f]{3})$/i);
  if (shortMatch && shortMatch[1]) {
    const [r, g, b] = shortMatch[1].split("");
    return `#${r}${r}${g}${g}${b}${b}`.toLowerCase();
  }
  const fullMatch = trimmed.match(/^#([0-9a-f]{6})$/i);
  if (fullMatch && fullMatch[1]) {
    return `#${fullMatch[1]}`.toLowerCase();
  }
  return null;
}

function relativeLuminance(hex: string): number {
  const clean = hex.replace("#", "");
  const rgb = [0, 2, 4].map((offset) => {
    const channel = Number.parseInt(clean.slice(offset, offset + 2), 16) / 255;
    return channel <= 0.03928 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * (rgb[0] ?? 0) + 0.7152 * (rgb[1] ?? 0) + 0.0722 * (rgb[2] ?? 0);
}

export function pickContrastSafeBrandColor(candidates: (string | null | undefined)[]): string {
  for (const candidate of candidates) {
    const hex = normalizeHex(candidate);
    if (!hex) continue;
    // Skip pure blacks/whites/near-neutrals or light colors with poor white-text contrast.
    if (hex === "#000000" || hex === "#ffffff") continue;
    const lum = relativeLuminance(hex);
    if (lum <= 0.42 && lum >= 0.015) {
      return hex;
    }
  }
  return BRAND_COLOR;
}

function extractMetaContent(html: string, nameOrProp: string): string | null {
  const escaped = nameOrProp.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const patterns = [
    new RegExp(`<meta[^>]+(?:property|name)=["']${escaped}["'][^>]+content=["']([^"']+)["']`, "i"),
    new RegExp(`<meta[^>]+content=["']([^"']+)["'][^>]+(?:property|name)=["']${escaped}["']`, "i"),
  ];
  for (const pattern of patterns) {
    const match = html.match(pattern);
    if (match?.[1]?.trim()) {
      return match[1].trim();
    }
  }
  return null;
}

function extractLinkHref(html: string, relPattern: string): string | null {
  const patterns = [
    new RegExp(`<link[^>]+rel=["'][^"']*${relPattern}[^"']*["'][^>]+href=["']([^"']+)["']`, "i"),
    new RegExp(`<link[^>]+href=["']([^"']+)["'][^>]+rel=["'][^"']*${relPattern}[^"']*["']`, "i"),
  ];
  for (const pattern of patterns) {
    const match = html.match(pattern);
    if (match?.[1]?.trim()) {
      return match[1].trim();
    }
  }
  return null;
}

function resolveSafeAssetUrl(raw: string | null | undefined, baseUrl: URL): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.startsWith("data:")) return null;
  try {
    const resolved = new URL(trimmed, baseUrl);
    return assertPublicHttpUrl(resolved.href).href;
  } catch {
    return null;
  }
}

function extractCssPrimaryColorCandidates(html: string): string[] {
  const candidates: string[] = [];
  const varPattern =
    /--(?:primary|brand|accent|theme|main)(?:-[a-z0-9]+)?\s*:\s*(#[0-9a-f]{3,6})\b/gi;
  let match: RegExpExecArray | null;
  while ((match = varPattern.exec(html))) {
    if (match[1]) candidates.push(match[1]);
    if (candidates.length >= 6) break;
  }
  return candidates;
}

function extractTitle(html: string): string | null {
  const match = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  if (!match?.[1]) return null;
  const cleaned = match[1].replace(/\s+/g, " ").trim();
  if (!cleaned) return null;
  const firstSegment = cleaned.split(/\s*[|–—•·-]\s*/)[0]?.trim();
  return firstSegment && firstSegment.length >= 2 ? firstSegment : cleaned.slice(0, 80);
}

function hostnameToBusinessName(url: URL): string {
  const host = url.hostname.replace(/^www\./i, "");
  const root = host.split(".")[0] ?? host;
  return root
    .split(/[-_]+/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

function formatNormalizedPhone(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const cleaned = raw.replace(/^tel:/i, "").trim();
  if (!cleaned) return null;
  const parsed = parsePhoneNumberFromString(cleaned);
  if (parsed && parsed.isValid()) {
    return parsed.number;
  }
  return cleaned.length >= 7 && cleaned.length <= 24 ? cleaned : null;
}

function flattenJsonLdNodes(value: unknown): Record<string, unknown>[] {
  if (!value) return [];
  if (Array.isArray(value)) {
    return value.flatMap((entry) => flattenJsonLdNodes(entry));
  }
  if (typeof value !== "object") return [];
  const obj = value as Record<string, unknown>;
  const graph = Array.isArray(obj["@graph"]) ? flattenJsonLdNodes(obj["@graph"]) : [];
  return [obj, ...graph];
}

function readJsonLdBusiness(html: string, baseUrl: URL) {
  let name: string | null = null;
  let description: string | null = null;
  let logoUrl: string | null = null;
  let phone: string | null = null;
  let businessHours: string | null = null;
  const serviceAreas = new Set<string>();

  const scriptPattern =
    /<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi;
  let match: RegExpExecArray | null;
  while ((match = scriptPattern.exec(html))) {
    const rawJson = match[1]?.trim();
    if (!rawJson) continue;
    let parsed: unknown;
    try {
      parsed = JSON.parse(rawJson);
    } catch {
      continue;
    }

    for (const node of flattenJsonLdNodes(parsed)) {
      const rawType = node["@type"];
      const types = Array.isArray(rawType)
        ? rawType.map((entry) => String(entry).toLowerCase())
        : typeof rawType === "string"
          ? [rawType.toLowerCase()]
          : [];
      const isBusinessNode = types.some((t) => BUSINESS_TYPES.has(t));
      if (!isBusinessNode && !node.telephone && !node.openingHours) continue;

      if (!name && typeof node.name === "string" && node.name.trim()) {
        name = node.name.trim();
      }
      if (!description && typeof node.description === "string" && node.description.trim()) {
        description = node.description.trim();
      }
      if (!phone && typeof node.telephone === "string") {
        phone = formatNormalizedPhone(node.telephone);
      }
      if (!logoUrl) {
        if (typeof node.logo === "string") {
          logoUrl = resolveSafeAssetUrl(node.logo, baseUrl);
        } else if (
          node.logo &&
          typeof node.logo === "object" &&
          typeof (node.logo as Record<string, unknown>).url === "string"
        ) {
          logoUrl = resolveSafeAssetUrl(
            String((node.logo as Record<string, unknown>).url),
            baseUrl,
          );
        }
      }
      if (!businessHours) {
        if (typeof node.openingHours === "string" && node.openingHours.trim()) {
          businessHours = node.openingHours.trim();
        } else if (Array.isArray(node.openingHours)) {
          const joined = node.openingHours
            .filter(
              (entry): entry is string => typeof entry === "string" && entry.trim().length > 0,
            )
            .join(", ");
          if (joined) businessHours = joined;
        }
      }
      const areaServed = node.areaServed;
      const areas = Array.isArray(areaServed) ? areaServed : areaServed ? [areaServed] : [];
      for (const area of areas) {
        if (typeof area === "string" && area.trim()) {
          serviceAreas.add(area.trim());
        } else if (area && typeof area === "object") {
          const areaName = (area as Record<string, unknown>).name;
          if (typeof areaName === "string" && areaName.trim()) {
            serviceAreas.add(areaName.trim());
          }
        }
      }
    }
  }

  return {
    name,
    description,
    logoUrl,
    phone,
    businessHours,
    serviceAreas: [...serviceAreas].slice(0, 12),
  };
}

export async function extractSiteBrand(websiteUrl: string): Promise<ExtractedBrand> {
  const rootUrl = assertPublicHttpUrl(websiteUrl);
  let html = "";

  try {
    const fetched = await fetchPublicText(
      rootUrl.href,
      ["text/html", "application/xhtml+xml"],
      1_000_000,
      12_000,
    );
    html = fetched ?? "";
  } catch {
    html = "";
  }

  const ld = readJsonLdBusiness(html, rootUrl);
  const ogSiteName = extractMetaContent(html, "og:site_name");
  const ogDescription =
    extractMetaContent(html, "og:description") ?? extractMetaContent(html, "description");
  const themeColor = extractMetaContent(html, "theme-color");
  const msTileColor = extractMetaContent(html, "msapplication-TileColor");
  const cssColors = extractCssPrimaryColorCandidates(html);

  const logoCandidate =
    ld.logoUrl ??
    resolveSafeAssetUrl(extractLinkHref(html, "apple-touch-icon"), rootUrl) ??
    resolveSafeAssetUrl(extractLinkHref(html, "icon"), rootUrl);

  const telMatch = html.match(/href=["']tel:([^"']+)["']/i);
  const phone = ld.phone ?? formatNormalizedPhone(telMatch?.[1] ?? null);

  const businessName =
    ld.name || ogSiteName || extractTitle(html) || hostnameToBusinessName(rootUrl);

  return {
    websiteUrl: rootUrl.href,
    businessName: businessName.slice(0, 120),
    description: ld.description ?? ogDescription ?? null,
    logoUrl: logoCandidate,
    primaryColor: pickContrastSafeBrandColor([themeColor, msTileColor, ...cssColors]),
    phone,
    businessHours: ld.businessHours,
    serviceAreas: ld.serviceAreas,
    homepageHtml: html,
    homepageMarkdown: html ? htmlToMarkdown(html) : "",
  };
}
