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

export type CrawlProgressInfo = {
  pagesCrawled: number;
  pagesFailed: number;
};

export type CrawlReport = {
  pages: CrawledPage[];
  attempted: number;
  failed: number;
  warnings: string[];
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
  /\/(wp-admin|wp-login|wp-json|wp-content|wp-includes|cdn-cgi|xmlrpc|cart|checkout|my-account|account|login|signup|signin|feed|tag|author|search)\b/i;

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

function hostKey(hostname: string): string {
  return hostname
    .toLowerCase()
    .replace(/^www\./, "")
    .replace(/\.$/, "");
}

function isSameSite(hostname: string, root: URL): boolean {
  return hostKey(hostname) === hostKey(root.hostname);
}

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
    const cleanPath = url.pathname.replace(/\/{2,}/g, "/").replace(/\/+$/, "") || "/";
    url.pathname = cleanPath;
    return url.href;
  } catch {
    return null;
  }
}

function shouldCrawlCandidate(candidateUrl: string, root: URL): boolean {
  try {
    const parsed = new URL(candidateUrl);
    if (!isSameSite(parsed.hostname, root)) return false;
    const pathname = parsed.pathname.toLowerCase();
    if (pathname.length > 300) return false;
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
  try {
    const depth = new URL(url).pathname.split("/").filter(Boolean).length;
    score -= depth;
  } catch {
    score -= 1;
  }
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

function extractCanonicalUrl(html: string, pageUrl: string): string | null {
  const patterns = [
    /<link[^>]+rel=["'][^"']*canonical[^"']*["'][^>]+href=["']([^"']+)["']/i,
    /<link[^>]+href=["']([^"']+)["'][^>]+rel=["'][^"']*canonical[^"']*["']/i,
  ];
  for (const pattern of patterns) {
    const match = html.match(pattern);
    const raw = match?.[1]?.trim();
    if (!raw) continue;
    try {
      const normalized = normalizeUrl(new URL(raw, pageUrl).href);
      if (normalized) return normalized;
    } catch {
      continue;
    }
  }
  return null;
}

function extractBaseHref(html: string, pageUrl: string): URL {
  try {
    const match = html.match(/<base\b[^>]+href=["']([^"']+)["']/i);
    if (match?.[1]) {
      const resolved = new URL(match[1], pageUrl);
      if (resolved.protocol === "http:" || resolved.protocol === "https:") {
        return resolved;
      }
    }
  } catch {
    // Fall back to the page URL.
  }
  try {
    return new URL(pageUrl);
  } catch {
    throw new Error("Invalid page URL while extracting links.");
  }
}

function extractInternalLinks(html: string, root: URL, pageUrl = root.href): string[] {
  const baseUrl = extractBaseHref(html, pageUrl);
  const found = new Set<string>();
  const pattern = /<a\b[^>]*?\bhref\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/gi;
  let match: RegExpExecArray | null;
  while ((match = pattern.exec(html))) {
    const rawHref = (match[1] ?? match[2] ?? match[3] ?? "").trim().replace(/&amp;/gi, "&");
    if (!rawHref || rawHref.startsWith("#")) continue;
    const lower = rawHref.toLowerCase();
    if (
      lower.startsWith("mailto:") ||
      lower.startsWith("tel:") ||
      lower.startsWith("javascript:") ||
      lower.startsWith("data:")
    ) {
      continue;
    }
    try {
      const resolved = new URL(rawHref, baseUrl);
      const normalized = normalizeUrl(resolved.href);
      if (normalized && shouldCrawlCandidate(normalized, root)) {
        found.add(normalized);
      }
    } catch {
      continue;
    }
  }
  return [...found];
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

    for (let attempt = 0; attempt < 10; attempt += 1) {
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
        const seenUrls = new Set<string>();
        const seenHashes = new Set<string>();
        const pages: CrawledPage[] = [];
        for (const record of records) {
          if (record.status !== "completed") continue;
          const markdown = record.markdown?.trim();
          if (!markdown || markdown.length <= 80) continue;
          const url = normalizeUrl(record.url ?? rootUrl.href) ?? rootUrl.href;
          if (!shouldCrawlCandidate(url, rootUrl)) continue;
          if (seenUrls.has(url)) continue;
          const hash = createHash("sha256").update(markdown).digest("hex");
          if (seenHashes.has(hash)) continue;
          seenUrls.add(url);
          seenHashes.add(hash);
          pages.push({
            url,
            title: (record.metadata?.title ?? extractHtmlTitle("", url)).slice(0, 140),
            markdown,
          });
          if (pages.length >= maxPages) break;
        }
        return pages;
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
              url: normalizeUrl(rootUrl.href) ?? rootUrl.href,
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
              url: normalizeUrl(rootUrl.href) ?? rootUrl.href,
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
    new URL("/sitemap-index.xml", root).href,
    new URL("/wp-sitemap.xml", root).href,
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
            if (isSameSite(safeSitemap.hostname, root)) {
              sitemapCandidates.add(normalizeUrl(safeSitemap.href) ?? safeSitemap.href);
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
  const childSitemaps = new Set<string>();
  const fetchedSitemaps = new Set<string>();

  const readSitemap = async (sitemapUrl: string) => {
    if (fetchedSitemaps.has(sitemapUrl) || fetchedSitemaps.size >= 6) return;
    fetchedSitemaps.add(sitemapUrl);
    try {
      const xml = await fetchPublicText(
        sitemapUrl,
        ["application/xml", "text/xml", "application/rss+xml", "text/plain"],
        400_000,
        8_000,
      );
      if (!xml) return;
      const isIndex = /<sitemapindex\b/i.test(xml);
      const locs = extractXmlLocs(xml);
      if (isIndex) {
        for (const loc of locs.slice(0, 6)) {
          try {
            const safeChild = assertPublicHttpUrl(loc.trim());
            if (isSameSite(safeChild.hostname, root)) {
              childSitemaps.add(normalizeUrl(safeChild.href) ?? safeChild.href);
            }
          } catch {
            continue;
          }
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
      return;
    }
  };

  for (const sitemapUrl of [...sitemapCandidates].slice(0, 5)) {
    await readSitemap(sitemapUrl);
  }
  for (const childUrl of [...childSitemaps].slice(0, 6)) {
    await readSitemap(childUrl);
  }

  return [...discoveredPages];
}

async function crawlDirectSsrfSafe(
  rootUrl: URL,
  maxPages: number,
  homepageHtml?: string,
  onProgress?: (info: CrawlProgressInfo) => void | Promise<void>,
  initialPages: CrawledPage[] = [],
): Promise<{ pages: CrawledPage[]; attempted: number; failed: number }> {
  const normalizedRoot = normalizeUrl(rootUrl.href) ?? rootUrl.href;
  const pages: CrawledPage[] = [];
  const seenUrls = new Set<string>();
  const seenCanonicals = new Set<string>();
  const seenHashes = new Set<string>();

  for (const page of initialPages) {
    const normalized = normalizeUrl(page.url) ?? page.url;
    if (seenUrls.has(normalized)) continue;
    const hash = createHash("sha256").update(page.markdown).digest("hex");
    if (seenHashes.has(hash)) continue;
    seenUrls.add(normalized);
    seenCanonicals.add(normalized);
    seenHashes.add(hash);
    pages.push({ ...page, url: normalized });
  }

  if (pages.length >= maxPages) {
    return { pages: pages.slice(0, maxPages), attempted: 0, failed: 0 };
  }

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

  let attempted = 0;
  let failed = 0;

  const discoveredCandidates = new Set<string>();
  const attemptedUrls = new Set<string>();
  const enqueueLinks = (html: string, pageUrl: string) => {
    for (const link of extractInternalLinks(html, rootUrl, pageUrl)) {
      if (link === normalizedRoot) continue;
      if (seenUrls.has(link) || attemptedUrls.has(link)) continue;
      discoveredCandidates.add(link);
    }
  };

  if (initialHtml) {
    const markdown = htmlToMarkdown(initialHtml);
    if (markdown.length > 40) {
      const hash = createHash("sha256").update(markdown).digest("hex");
      if (!seenHashes.has(hash)) {
        seenHashes.add(hash);
        if (!seenUrls.has(normalizedRoot)) {
          seenUrls.add(normalizedRoot);
          seenCanonicals.add(normalizedRoot);
          pages.push({
            url: normalizedRoot,
            title: extractHtmlTitle(initialHtml, normalizedRoot),
            markdown,
          });
        }
      }
    }
    enqueueLinks(initialHtml, normalizedRoot);
  }

  const sitemapUrls = await discoverSitemapUrls(rootUrl);
  for (const sitemapUrl of sitemapUrls) {
    if (sitemapUrl === normalizedRoot) continue;
    if (seenUrls.has(sitemapUrl) || attemptedUrls.has(sitemapUrl)) continue;
    if (shouldCrawlCandidate(sitemapUrl, rootUrl)) {
      discoveredCandidates.add(sitemapUrl);
    }
  }

  const maxAttempts = Math.max(maxPages * 2, maxPages + 4);
  let attemptedThisRun = 0;
  let lastReportedPages = pages.length;
  let lastReportedFailed = 0;

  while (pages.length < maxPages && attemptedThisRun < maxAttempts) {
    const remaining = maxAttempts - attemptedThisRun;
    const nextBatch = [...discoveredCandidates]
      .filter(
        (url) =>
          !seenUrls.has(url) && !attemptedUrls.has(url) && shouldCrawlCandidate(url, rootUrl),
      )
      .sort((a, b) => scoreCandidateUrl(b) - scoreCandidateUrl(a))
      .slice(0, Math.min(4, remaining));

    if (nextBatch.length === 0) break;

    for (const url of nextBatch) {
      attemptedUrls.add(url);
      discoveredCandidates.delete(url);
      attempted += 1;
      attemptedThisRun += 1;
    }

    const settled = await Promise.allSettled(
      nextBatch.map(async (pageUrl) => {
        const html = await fetchPublicText(
          pageUrl,
          ["text/html", "application/xhtml+xml", "text/plain"],
          700_000,
          8_000,
        );
        return { pageUrl, html };
      }),
    );

    const newlyDiscovered: string[] = [];

    for (const outcome of settled) {
      if (outcome.status !== "fulfilled" || !outcome.value.html) {
        failed += 1;
        continue;
      }
      const { pageUrl, html } = outcome.value;
      if (!html) {
        failed += 1;
        continue;
      }

      for (const link of extractInternalLinks(html, rootUrl, pageUrl)) {
        if (link === normalizedRoot) continue;
        if (seenUrls.has(link) || attemptedUrls.has(link)) continue;
        newlyDiscovered.push(link);
      }

      const markdown = htmlToMarkdown(html);
      if (markdown.length < 80) continue;

      const canonical = extractCanonicalUrl(html, pageUrl);
      const canonicalKey =
        canonical && canonical !== normalizedRoot && shouldCrawlCandidate(canonical, rootUrl)
          ? canonical
          : null;
      if (canonicalKey && seenCanonicals.has(canonicalKey)) continue;
      if (seenCanonicals.has(pageUrl)) continue;

      const hash = createHash("sha256").update(markdown).digest("hex");
      if (seenHashes.has(hash)) continue;
      seenHashes.add(hash);
      seenUrls.add(pageUrl);
      seenCanonicals.add(pageUrl);
      if (canonicalKey) seenCanonicals.add(canonicalKey);

      pages.push({
        url: pageUrl,
        title: extractHtmlTitle(html, pageUrl),
        markdown,
      });
      if (pages.length >= maxPages) break;
    }

    for (const link of newlyDiscovered) {
      if (!seenUrls.has(link) && !attemptedUrls.has(link)) {
        discoveredCandidates.add(link);
      }
    }

    if (pages.length !== lastReportedPages || failed !== lastReportedFailed) {
      lastReportedPages = pages.length;
      lastReportedFailed = failed;
      await onProgress?.({ pagesCrawled: Math.min(pages.length, maxPages), pagesFailed: failed });
    }
  }

  return { pages: pages.slice(0, maxPages), attempted, failed };
}

export async function crawlContractorWebsiteWithReport(
  websiteUrl: string,
  options?: {
    maxPages?: number;
    homepageHtml?: string;
    onProgress?: (info: CrawlProgressInfo) => void | Promise<void>;
  },
): Promise<CrawlReport> {
  const rootUrl = assertPublicHttpUrl(websiteUrl);
  const maxPages = options?.maxPages ?? 20;
  const warnings: string[] = [];
  let strategy: "cloudflare" | "fallback-provider" | "direct" = "direct";
  let pages: CrawledPage[] = [];
  let attempted = 0;
  let failed = 0;

  const cfPages = await crawlViaCloudflareBrowserRendering(rootUrl, maxPages);
  if (cfPages.length > 0) {
    strategy = "cloudflare";
    if (cfPages.length >= maxPages) {
      pages = cfPages;
      attempted = cfPages.length;
    } else {
      const direct = await crawlDirectSsrfSafe(
        rootUrl,
        maxPages,
        options?.homepageHtml,
        options?.onProgress,
        cfPages,
      );
      pages = direct.pages;
      attempted = cfPages.length + direct.attempted;
      failed = direct.failed;
    }
  } else {
    const fallbackPages = await scrapeFallbackProviders(rootUrl);
    if (fallbackPages.length > 0) {
      strategy = "fallback-provider";
      const direct = await crawlDirectSsrfSafe(
        rootUrl,
        maxPages,
        options?.homepageHtml,
        options?.onProgress,
        fallbackPages,
      );
      pages = direct.pages;
      attempted = fallbackPages.length + direct.attempted;
      failed = direct.failed;
    } else {
      strategy = "direct";
      const direct = await crawlDirectSsrfSafe(
        rootUrl,
        maxPages,
        options?.homepageHtml,
        options?.onProgress,
      );
      pages = direct.pages;
      attempted = direct.attempted;
      failed = direct.failed;
    }
  }

  if (pages.length === 0) {
    warnings.push("We couldn't read pages from this website. Make sure it's publicly accessible.");
  } else if (failed > 0) {
    warnings.push(
      `${failed} page${failed === 1 ? "" : "s"} couldn't be loaded and ${
        failed === 1 ? "was" : "were"
      } skipped.`,
    );
  }

  logInfo("onboarding.crawl.completed", {
    strategy,
    pages: pages.length,
    attempted,
    failed,
  });

  return { pages: pages.slice(0, maxPages), attempted, failed, warnings };
}

export async function crawlContractorWebsite(
  websiteUrl: string,
  options?: {
    maxPages?: number;
    homepageHtml?: string;
    onProgress?: (info: CrawlProgressInfo) => void | Promise<void>;
  },
): Promise<CrawledPage[]> {
  const report = await crawlContractorWebsiteWithReport(websiteUrl, options);
  return report.pages;
}
