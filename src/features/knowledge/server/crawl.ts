import { assertPublicHttpUrl, fetchPublicText } from "@/features/knowledge/server/safe-fetch";
import { logInfo } from "@/lib/logging/logger";

const maxCrawlPages = 25;
const maxPageBytes = 1_000_000;
const maxTotalCharacters = 2_500_000;
const fetchTimeoutMs = 15_000;
const crawlBatchSize = 5;
const pageSeparator = "\n\n---\n\n";

const ignoredExtensions = new Set([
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
  ".xls",
  ".xlsx",
  ".zip",
]);

function normalizeUrl(url: URL) {
  url.hash = "";
  if (
    (url.protocol === "https:" && url.port === "443") ||
    (url.protocol === "http:" && url.port === "80")
  ) {
    url.port = "";
  }
  return url.href;
}

function isSameHost(candidate: URL, root: URL) {
  return candidate.protocol === root.protocol && candidate.hostname === root.hostname;
}

function shouldVisitUrl(url: URL) {
  const pathname = url.pathname.toLowerCase();
  const extension = pathname.match(/\.[a-z0-9]+$/)?.[0];
  return !extension || !ignoredExtensions.has(extension);
}

async function fetchText(url: string, acceptedTypes: string[]) {
  return fetchPublicText(url, acceptedTypes, maxPageBytes, fetchTimeoutMs);
}

function extractSitemapUrls(xml: string, root: URL) {
  const urls = new Set<string>();
  const pattern = /<loc>\s*([^<]+)\s*<\/loc>/gi;
  let match: RegExpExecArray | null;

  while ((match = pattern.exec(xml))) {
    const value = match[1]?.trim();
    if (!value) continue;

    let candidate: URL;
    try {
      candidate = new URL(value);
    } catch {
      continue;
    }

    if (!isSameHost(candidate, root) || !shouldVisitUrl(candidate)) continue;
    urls.add(normalizeUrl(candidate));
  }

  return [...urls];
}

export async function crawlSitemapText(sitemapUrl: string, stripHtml: (html: string) => string) {
  const root = assertPublicHttpUrl(sitemapUrl);
  const xml = await fetchText(root.href, ["application/xml", "text/xml", "application/rss+xml"]);
  if (!xml) {
    throw new Error("Could not fetch the sitemap.");
  }

  const urls = extractSitemapUrls(xml, root);
  if (urls.length === 0) {
    throw new Error("Sitemap did not contain any URLs.");
  }

  const limit = Math.min(urls.length, maxCrawlPages);
  const pages: string[] = [];
  let totalCharacters = 0;
  let skippedPages = 0;
  let firstFailure: Error | null = null;

  for (let offset = 0; offset < limit; offset += crawlBatchSize) {
    const candidates = await Promise.allSettled(
      urls.slice(offset, offset + crawlBatchSize).map(async (pageUrl) => {
        const html = await fetchText(pageUrl, ["text/html", "text/plain", "application/xhtml+xml"]);
        if (!html) return null;
        const text = stripHtml(html);
        return text ? `Source URL: ${pageUrl}\n\n${text}` : null;
      }),
    );

    for (const candidate of candidates) {
      if (candidate.status === "rejected" && !firstFailure) {
        firstFailure =
          candidate.reason instanceof Error
            ? candidate.reason
            : new Error("Could not fetch a page.");
      }
      const page = candidate.status === "fulfilled" ? candidate.value : null;
      const additionalCharacters = page?.length ?? 0;
      const separatorCharacters = pages.length > 0 ? pageSeparator.length : 0;
      if (
        !page ||
        totalCharacters + additionalCharacters + separatorCharacters > maxTotalCharacters
      ) {
        skippedPages += 1;
        continue;
      }
      pages.push(page);
      totalCharacters += additionalCharacters + separatorCharacters;
    }
  }

  logInfo("knowledge.sitemap.crawled", {
    attemptedPages: limit,
    includedPages: pages.length,
    skippedPages,
    omittedPages: urls.length - limit,
  });

  if (pages.length === 0) {
    throw firstFailure ?? new Error("No crawlable page text found.");
  }

  const omittedPages = urls.length - limit;
  return {
    text: pages.join(pageSeparator),
    warning:
      skippedPages > 0 || omittedPages > 0
        ? `Only ${pages.length}/${urls.length} URLs included; ${skippedPages} skipped, ${omittedPages} beyond the 25-page limit.`
        : null,
  };
}
