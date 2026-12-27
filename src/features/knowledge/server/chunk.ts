const chunkSize = 900;
const chunkOverlap = 120;
const markdownChunkSize = 1_900;
const markdownChunkOverlap = 250;

export function chunkText(text: string) {
  const normalized = text.replace(/\r\n/g, "\n").trim();
  if (!normalized) return [];

  const chunks: string[] = [];
  let start = 0;

  while (start < normalized.length) {
    const end = Math.min(start + chunkSize, normalized.length);
    chunks.push(normalized.slice(start, end).trim());
    if (end >= normalized.length) break;
    start = Math.max(end - chunkOverlap, start + 1);
  }

  return chunks.filter(Boolean);
}

export function stripHtml(html: string) {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&#(\d+);/g, (_match, dec: string) => {
      const code = Number.parseInt(dec, 10);
      return Number.isFinite(code) ? String.fromCodePoint(code) : "";
    })
    .replace(/&#x([0-9a-f]+);/gi, (_match, hex: string) => {
      const code = Number.parseInt(hex, 16);
      return Number.isFinite(code) ? String.fromCodePoint(code) : "";
    });
}

export function htmlToMarkdown(html: string): string {
  let cleaned = html
    .replace(/<!--[\s\S]*?-->/g, " ")
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<noscript[\s\S]*?<\/noscript>/gi, " ")
    .replace(/<svg[\s\S]*?<\/svg>/gi, " ")
    .replace(/<iframe[\s\S]*?<\/iframe>/gi, " ")
    .replace(/<nav[\s\S]*?<\/nav>/gi, " ")
    .replace(/<footer[\s\S]*?<\/footer>/gi, " ");

  cleaned = cleaned
    .replace(/<h1[^>]*>([\s\S]*?)<\/h1>/gi, "\n\n# $1\n\n")
    .replace(/<h2[^>]*>([\s\S]*?)<\/h2>/gi, "\n\n## $1\n\n")
    .replace(/<h3[^>]*>([\s\S]*?)<\/h3>/gi, "\n\n### $1\n\n")
    .replace(/<h[4-6][^>]*>([\s\S]*?)<\/h[4-6]>/gi, "\n\n### $1\n\n")
    .replace(/<li[^>]*>([\s\S]*?)<\/li>/gi, "\n- $1")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(?:p|div|section|article|header|tr|ul|ol|table|blockquote)>/gi, "\n\n")
    .replace(/<(?:td|th)[^>]*>/gi, " | ")
    .replace(/<a\b[^>]*>([\s\S]*?)<\/a>/gi, "$1")
    .replace(/<[^>]+>/g, " ");

  const decoded = decodeHtmlEntities(cleaned);

  return decoded
    .replace(/\r\n/g, "\n")
    .replace(/[ \t]+/g, " ")
    .replace(/ *\n */g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

type MarkdownSection = {
  heading: string;
  body: string;
};

function splitIntoMarkdownSections(markdown: string): MarkdownSection[] {
  const lines = markdown.replace(/\r\n/g, "\n").split("\n");
  const sections: MarkdownSection[] = [];
  let currentHeading = "";
  let buffer: string[] = [];

  const flush = () => {
    const body = buffer.join("\n").trim();
    if (body) {
      sections.push({ heading: currentHeading, body });
    }
    buffer = [];
  };

  for (const line of lines) {
    const match = line.match(/^#{1,3}\s+(.+)$/);
    if (match) {
      flush();
      currentHeading = (match[1] ?? "").trim();
      continue;
    }
    buffer.push(line);
  }
  flush();

  if (sections.length === 0 && markdown.trim()) {
    return [{ heading: "", body: markdown.trim() }];
  }

  return sections;
}

function splitParagraphsWithOverlap(text: string, maxBodyChars: number, overlapChars: number) {
  const normalized = text.trim();
  if (!normalized) return [];
  if (normalized.length <= maxBodyChars) return [normalized];

  const paragraphs = normalized
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean);

  const pieces: string[] = [];
  let current = "";

  for (const paragraph of paragraphs) {
    if (!current) {
      if (paragraph.length <= maxBodyChars) {
        current = paragraph;
      } else {
        let start = 0;
        while (start < paragraph.length) {
          const end = Math.min(start + maxBodyChars, paragraph.length);
          pieces.push(paragraph.slice(start, end).trim());
          if (end >= paragraph.length) break;
          start = Math.max(end - overlapChars, start + 1);
        }
      }
      continue;
    }

    if (current.length + 2 + paragraph.length <= maxBodyChars) {
      current = `${current}\n\n${paragraph}`;
      continue;
    }

    pieces.push(current);
    const tail = overlapChars > 0 ? current.slice(-overlapChars).trim() : "";
    const candidate = tail ? `${tail}\n\n${paragraph}` : paragraph;
    if (candidate.length <= maxBodyChars) {
      current = candidate;
    } else if (paragraph.length <= maxBodyChars) {
      current = paragraph;
    } else {
      current = "";
      let start = 0;
      while (start < paragraph.length) {
        const end = Math.min(start + maxBodyChars, paragraph.length);
        pieces.push(paragraph.slice(start, end).trim());
        if (end >= paragraph.length) break;
        start = Math.max(end - overlapChars, start + 1);
      }
    }
  }

  if (current) {
    pieces.push(current);
  }

  return pieces.filter(Boolean);
}

export function chunkMarkdownDocument(
  markdown: string,
  meta: { title: string; sourceUrl?: string | null },
): string[] {
  const normalized = markdown.replace(/\r\n/g, "\n").trim();
  if (!normalized) return [];

  const sections = splitIntoMarkdownSections(normalized);
  const chunks: string[] = [];
  const safeTitle = meta.title.trim() || "Untitled";
  const safeUrl = meta.sourceUrl?.trim() || null;

  for (const section of sections) {
    const headerParts = [safeTitle];
    if (section.heading) {
      headerParts.push(section.heading);
    }
    const headerPrefix = safeUrl
      ? `[${headerParts.join(" > ")} | ${safeUrl}]\n`
      : `[${headerParts.join(" > ")}]\n`;

    const maxBodyChars = Math.max(600, markdownChunkSize - headerPrefix.length);
    const bodyPieces = splitParagraphsWithOverlap(section.body, maxBodyChars, markdownChunkOverlap);

    for (const piece of bodyPieces) {
      chunks.push(`${headerPrefix}${piece}`);
    }
  }

  return chunks.filter(Boolean);
}
