import { createHash } from "node:crypto";

import { htmlToMarkdown } from "@/features/knowledge/server/chunk";
import { assertPublicHttpUrl, fetchPublicText } from "@/features/knowledge/server/safe-fetch";
import { env } from "@/lib/env/server";
import { logInfo } from "@/lib/logging/logger";

export type CrawledPage = {
  url: string;
  title: string;
  markdown: string;
};

const IGNORED_EXTENSIONS = new Set([
  ".7z",
  ".avi",
  ".css",
  ".csv",
  ".doc",
  ".docx",
  ".gif",
  ".gz",
  ".ico",
  ".jpeg",
  ".jpg",
  ".js",
  ".json",
  ".mp3",
  ".mp4",
  ".mpeg",
  ".pdf",
  ".png",
  ".ppt",
  ".pptx",
  ".rar",
  ".svg",
  ".webm",
  ".webp",
  ".woff",
  ".woff2",
  ".xls",
  ".xlsx",
  ".zip",
]);

const SKIP_PATH_PATTERN =
  /\/(wp-admin|wp-login|wp-json|cart|checkout|my-account|account|login|signup|signin|feed|tag|author|search)\b/i;

const PRIORITY_KEYWORDS = [
  "service",
  "about",
  "contact",
  "faq",
  "price",
  "pricing",
  "estimate",
  "quote",
  "area",
  "location",
  "roof",
  "hvac",
  "heat",
  "cool",
  "plumb",
  "drain",
  "electric",
  "panel",
  "repair",
  "install",
  "warranty",
  "financ",
  "emergency",
];

function normalizeUrl(raw: string): string | null {
  try {
    const url = new URL(raw);
    if (url.protocol !== "http:" && url.protocol !== "https:") return null;
    url.hash = "";
    url.search = "";
    if (
      (url.protocol === "https:" && url.port === "443") ||
      (url.protocol === "http:" && url.port === "80")
    ) {
      url.port = "";
    }
    const cleanPath = url.pathname.replace(/\/+$/, "") || "/";
    url.pathname = cleanPath;
    return url.href;
  } catch {
    return null;
  }
}

function shouldCrawlCandidate(candidateUrl: string, root: URL): boolean {
  try {
    const parsed = new URL(candidateUrl);
    if (parsed.hostname.toLowerCase() !== root.hostname.toLowerCase()) return false;
    const pathname = parsed.pathname.toLowerCase();
    if (SKIP_PATH_PATTERN.test(pathname)) return false;
    const ext = pathname.match(/\.[a-z0-9]+$/)?.[0];
    if (ext && IGNORED_EXTENSIONS.has(ext)) return false;
    return true;
  } catch {
    return false;
  }
}

function scoreCandidateUrl(url: string): number {
  const lower = url.toLowerCase();
  let score = 0;
  for (const keyword of PRIORITY_KEYWORDS) {
    if (lower.includes(keyword)) {
      score += 5;
    }
  }
  const depth = new URL(url).pathname.split("/").filter(Boolean).length;
  score -= depth;
  return score;
}

function extractHtmlTitle(html: string, fallbackUrl: string): string {
  const match = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const title = match?.[1]?.replace(/\s+/g, " ").trim();
  if (title) return title.slice(0, 140);
  try {
    const u = new URL(fallbackUrl);
    const segment = u.pathname.split("/").filter(Boolean).pop();
    if (segment) {
      return segment
        .replace(/[-_]+/g, " ")
        .replace(/\b\w/g, (ch) => ch.toUpperCase())
        .slice(0, 140);
    }
    return u.hostname;
  } catch {
    return "Page";
  }
}

function extractXmlLocs(xml: string): string[] {
  const locs: string[] = [];
  const pattern = /<loc>\s*([^<]+)\s*<\/loc>/gi;
  let match: RegExpExecArray | null;
  while ((match = pattern.exec(xml))) {
    const value = match[1]?.trim();
    if (value) locs.push(value);
  }
  return locs;
}

function extractInternalLinks(html: string, root: URL): string[] {
  const urls: string[] = [];
  const pattern = /<a\b[^>]+href=["']([^"'#]+)["']/gi;
  let match: RegExpExecArray | null;
  while ((match = pattern.exec(html))) {
    const href = match[1]?.trim();
    if (
      !href ||
      href.startsWith("mailto:") ||
      href.startsWith("tel:") ||
      href.startsWith("javascript:")
    ) {
      continue;
    }
    try {
      const resolved = new URL(href, root);
      const normalized = normalizeUrl(resolved.href);
      if (normalized && shouldCrawlCandidate(normalized, root)) {
        urls.push(normalized);
      }
    } catch {
      continue;
    }
  }
  return urls;
}

async function crawlViaCloudflareBrowserRendering(
  rootUrl: URL,
  maxPages: number,
): Promise<CrawledPage[]> {
  const accountId = env.CLOUDFLARE_ACCOUNT_ID;
  const apiToken = env.CLOUDFLARE_API_TOKEN;
  if (!accountId || !apiToken) return [];

  const endpoint = `https://api.cloudflare.com/client/v4/accounts/${accountId}/browser-rendering/crawl`;
  try {
    const createRes = await fetch(endpoint, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        url: rootUrl.href,
        limit: Math.max(1, Math.min(maxPages, 30)),
        depth: 2,
        formats: ["markdown"],
        rejectResourceTypes: ["image", "media", "font", "stylesheet"],
      }),
    });

    if (!createRes.ok) {
      logInfo("onboarding.crawl.cf_start_failed", { status: createRes.status });
      return [];
    }

    const createJson = (await createRes.json()) as {
      success?: boolean;
      result?: string | { id?: string };
    };
    const jobId =
      typeof createJson.result === "string"
        ? createJson.result
        : typeof createJson.result?.id === "string"
          ? createJson.result.id
          : null;
    if (!jobId) return [];

    for (let attempt = 0; attempt < 8; attempt += 1) {
      await new Promise((resolve) => setTimeout(resolve, 2_500));
      const pollRes = await fetch(`${endpoint}/${jobId}`, {
        headers: { Authorization: `Bearer ${apiToken}` },
      });
      if (!pollRes.ok) continue;
      const pollJson = (await pollRes.json()) as {
        result?: {
          status?: string;
          records?: Array<{
            url?: string;
            status?: string;
            markdown?: string;
            metadata?: { title?: string };
          }>;
        };
      };
      const status = pollJson.result?.status;
      if (status === "completed" || status === "cancelled_due_to_timeout" || status === "errored") {
        const records = pollJson.result?.records ?? [];
        return records
          .filter(
            (r) =>
              r.status === "completed" &&
              typeof r.markdown === "string" &&
              r.markdown.trim().length > 80,
          )
          .map((r) => ({
            url: r.url ?? rootUrl.href,
            title: (r.metadata?.title ?? extractHtmlTitle("", r.url ?? rootUrl.href)).slice(0, 140),
            markdown: (r.markdown ?? "").trim(),
          }))
          .slice(0, maxPages);
      }
    }
    return [];
  } catch (error) {
    logInfo("onboarding.crawl.cf_error", {
      error: error instanceof Error ? error.message : "Browser rendering crawl error.",
    });
    return [];
  }
}

async function scrapeFallbackProviders(rootUrl: URL): Promise<CrawledPage[]> {
  if (env.FIRECRAWL_API_KEY) {
    try {
      const response = await fetch("https://api.firecrawl.dev/v1/scrape", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${env.FIRECRAWL_API_KEY}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          url: rootUrl.href,
          formats: ["markdown"],
          onlyMainContent: true,
        }),
      });
      if (response.ok) {
        const payload = (await response.json()) as {
          data?: { markdown?: string; metadata?: { title?: string } };
        };
        const md = payload.data?.markdown?.trim();
        if (md && md.length > 80) {
          return [
            {
              url: rootUrl.href,
              title: (payload.data?.metadata?.title ?? rootUrl.hostname).slice(0, 140),
              markdown: md,
            },
          ];
        }
      }
    } catch {
      // Try next fallback.
    }
  }

  if (env.CONTEXT_DEV_API_KEY) {
    try {
      const response = await fetch("https://api.context.dev/v1/scrape", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${env.CONTEXT_DEV_API_KEY}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ url: rootUrl.href }),
      });
      if (response.ok) {
        const payload = (await response.json()) as {
          markdown?: string;
          text?: string;
          title?: string;
        };
        const md = (payload.markdown ?? payload.text ?? "").trim();
        if (md.length > 80) {
          return [
            {
              url: rootUrl.href,
              title: (payload.title ?? rootUrl.hostname).slice(0, 140),
              markdown: md,
            },
          ];
        }
      }
    } catch {
      // Fall through to direct SSRF-safe crawler.
    }
  }

  return [];
}

async function discoverSitemapUrls(root: URL): Promise<string[]> {
  const sitemapCandidates = new Set<string>([
    new URL("/sitemap.xml", root).href,
    new URL("/sitemap_index.xml", root).href,
  ]);

  try {
    const robots = await fetchPublicText(
      new URL("/robots.txt", root).href,
      ["text/plain"],
      100_000,
      6_000,
    );
    if (robots) {
      const lines = robots.split(/\r?\n/);
      for (const line of lines) {
        const match = line.match(/^sitemap:\s*(https?:\/\/\S+)/i);
        if (match?.[1]) {
          try {
            const safeSitemap = assertPublicHttpUrl(match[1].trim());
            if (safeSitemap.hostname.toLowerCase() === root.hostname.toLowerCase()) {
              sitemapCandidates.add(safeSitemap.href);
            }
          } catch {
            // Skip invalid sitemap URL.
          }
        }
      }
    }
  } catch {
    // robots.txt optional.
  }

  const discoveredPages = new Set<string>();
  const childSitemaps: string[] = [];

  for (const sitemapUrl of [...sitemapCandidates].slice(0, 4)) {
    try {
      const xml = await fetchPublicText(
        sitemapUrl,
        ["application/xml", "text/xml", "application/rss+xml"],
        400_000,
        8_000,
      );
      if (!xml) continue;
      const isIndex = /<sitemapindex\b/i.test(xml);
      const locs = extractXmlLocs(xml);
      if (isIndex) {
        for (const loc of locs.slice(0, 3)) {
          childSitemaps.push(loc);
        }
      } else {
        for (const loc of locs) {
          const normalized = normalizeUrl(loc);
          if (normalized && shouldCrawlCandidate(normalized, root)) {
            discoveredPages.add(normalized);
          }
        }
      }
    } catch {
      continue;
    }
  }

  for (const childUrl of childSitemaps.slice(0, 3)) {
    try {
      const xml = await fetchPublicText(
        childUrl,
        ["application/xml", "text/xml", "application/rss+xml"],
        400_000,
        8_000,
      );
      if (!xml) continue;
      for (const loc of extractXmlLocs(xml)) {
        const normalized = normalizeUrl(loc);
        if (normalized && shouldCrawlCandidate(normalized, root)) {
          discoveredPages.add(normalized);
        }
      }
    } catch {
      continue;
    }
  }

  return [...discoveredPages];
}

async function crawlDirectSsrfSafe(
  rootUrl: URL,
  maxPages: number,
  homepageHtml?: string,
): Promise<CrawledPage[]> {
  const normalizedRoot = normalizeUrl(rootUrl.href) ?? rootUrl.href;
  const pages: CrawledPage[] = [];
  const seenHashes = new Set<string>();

  let initialHtml = homepageHtml ?? "";
  if (!initialHtml) {
    try {
      initialHtml =
        (await fetchPublicText(
          rootUrl.href,
          ["text/html", "application/xhtml+xml"],
          1_000_000,
          12_000,
        )) ?? "";
    } catch {
      initialHtml = "";
    }
  }

  if (initialHtml) {
    const markdown = htmlToMarkdown(initialHtml);
    if (markdown.length > 40) {
      const hash = createHash("sha256").update(markdown).digest("hex");
      seenHashes.add(hash);
      pages.push({
        url: normalizedRoot,
        title: extractHtmlTitle(initialHtml, normalizedRoot),
        markdown,
      });
    }
  }

  const [sitemapUrls] = await Promise.all([discoverSitemapUrls(rootUrl)]);
  const internalLinks = initialHtml ? extractInternalLinks(initialHtml, rootUrl) : [];

  const uniqueCandidates = [...new Set([...sitemapUrls, ...internalLinks])].filter(
    (url) => url !== normalizedRoot && shouldCrawlCandidate(url, rootUrl),
  );
  uniqueCandidates.sort((a, b) => scoreCandidateUrl(b) - scoreCandidateUrl(a));

  const targetList = uniqueCandidates.slice(0, Math.max(0, maxPages - pages.length));
  const batchSize = 4;

  for (let offset = 0; offset < targetList.length; offset += batchSize) {
    const batch = targetList.slice(offset, offset + batchSize);
    const settled = await Promise.allSettled(
      batch.map(async (pageUrl) => {
        const html = await fetchPublicText(
          pageUrl,
          ["text/html", "application/xhtml+xml", "text/plain"],
          800_000,
          10_000,
        );
        if (!html) return null;
        const markdown = htmlToMarkdown(html);
        if (markdown.length < 80) return null;
        return {
          url: pageUrl,
          title: extractHtmlTitle(html, pageUrl),
          markdown,
        };
      }),
    );

    for (const outcome of settled) {
      if (outcome.status !== "fulfilled" || !outcome.value) continue;
      const hash = createHash("sha256").update(outcome.value.markdown).digest("hex");
      if (seenHashes.has(hash)) continue;
      seenHashes.add(hash);
      pages.push(outcome.value);
      if (pages.length >= maxPages) break;
    }

    if (pages.length >= maxPages) break;
  }

  return pages;
}

export async function crawlContractorWebsite(
  websiteUrl: string,
  options?: { maxPages?: number; homepageHtml?: string },
): Promise<CrawledPage[]> {
  const rootUrl = assertPublicHttpUrl(websiteUrl);
  const maxPages = options?.maxPages ?? 12;

  const cfPages = await crawlViaCloudflareBrowserRendering(rootUrl, Math.max(maxPages, 20));
  if (cfPages.length > 0) {
    logInfo("onboarding.crawl.completed", { strategy: "cloudflare", pages: cfPages.length });
    return cfPages;
  }

  const fallbackPages = await scrapeFallbackProviders(rootUrl);
  if (fallbackPages.length > 0) {
    logInfo("onboarding.crawl.completed", {
      strategy: "fallback-provider",
      pages: fallbackPages.length,
    });
    return fallbackPages;
  }

  const directPages = await crawlDirectSsrfSafe(rootUrl, maxPages, options?.homepageHtml);
  logInfo("onboarding.crawl.completed", { strategy: "direct", pages: directPages.length });
  return directPages;
}
