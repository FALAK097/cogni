export const MAX_DOCUMENTS = 3;
export const MAX_DOCUMENT_BYTES = 4 * 1024 * 1024;

const ALLOWED_DOCUMENT_MIME_TYPES = new Set([
  "application/pdf",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "text/plain",
]);

export function resolveDocumentMimeType(file: File): string | null {
  if (ALLOWED_DOCUMENT_MIME_TYPES.has(file.type)) {
    return file.type;
  }

  const lower = file.name.toLowerCase();
  if (lower.endsWith(".pdf")) return "application/pdf";
  if (lower.endsWith(".docx")) {
    return "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
  }
  if (lower.endsWith(".txt")) return "text/plain";
  return null;
}

export function readFileAsBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === "string" ? reader.result : "";
      const commaIndex = result.indexOf(",");
      resolve(commaIndex >= 0 ? result.slice(commaIndex + 1) : result);
    };
    reader.onerror = () => reject(new Error(`Could not read ${file.name}`));
    reader.readAsDataURL(file);
  });
}

export async function copyToClipboard(text: string): Promise<void> {
  try {
    await navigator.clipboard.writeText(text);
    return;
  } catch {
    const area = document.createElement("textarea");
    area.value = text;
    area.setAttribute("readonly", "");
    area.style.position = "fixed";
    area.style.opacity = "0";
    document.body.appendChild(area);
    area.select();
    const copied = document.execCommand("copy");
    area.remove();
    if (!copied) throw new Error("Copy failed");
  }
}

export type WebsiteUrlValidation = { ok: true; url: string } | { ok: false; message: string };

function isPrivateIpv4(hostname: string): boolean {
  const match = hostname.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (!match) return false;
  const octets = match.slice(1).map((part) => Number(part));
  if (octets.some((octet) => !Number.isInteger(octet) || octet < 0 || octet > 255)) {
    return false;
  }
  const [a, b] = octets as [number, number, number, number];
  return (
    a === 0 ||
    a === 10 ||
    a === 127 ||
    (a === 100 && b >= 64 && b <= 127) ||
    (a === 169 && b === 254) ||
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 168) ||
    (a === 198 && (b === 18 || b === 19)) ||
    a >= 224
  );
}

export function validateWebsiteUrl(raw: string): WebsiteUrlValidation {
  const trimmed = raw.trim();
  if (!trimmed) {
    return { ok: false, message: "Enter your website address." };
  }
  if (trimmed.length > 500) {
    return { ok: false, message: "Website address is too long." };
  }
  if (/\s/.test(trimmed)) {
    return { ok: false, message: "Website address can't contain spaces." };
  }

  if (/^[a-z][a-z0-9+.-]*:\/\//i.test(trimmed) && !/^https?:\/\//i.test(trimmed)) {
    return { ok: false, message: "Only http:// and https:// links are supported." };
  }
  const candidate = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  let url: URL;
  try {
    url = new URL(candidate);
  } catch {
    return { ok: false, message: "Enter a valid website address like yourcompany.com." };
  }

  if (url.protocol !== "http:" && url.protocol !== "https:") {
    return { ok: false, message: "Only http:// and https:// links are supported." };
  }
  if (url.username || url.password) {
    return { ok: false, message: "Remove the username or password from the address." };
  }
  if (url.port && url.port !== (url.protocol === "https:" ? "443" : "80")) {
    return { ok: false, message: "Only standard web addresses are supported." };
  }

  const hostname = url.hostname.replace(/\.$/, "").toLowerCase();
  if (!hostname) {
    return { ok: false, message: "Enter a valid website address like yourcompany.com." };
  }
  if (hostname === "localhost" || hostname.endsWith(".localhost")) {
    return { ok: false, message: "Use a public website address." };
  }
  if (
    [".local", ".internal", ".test", ".invalid", ".example", ".onion", ".home.arpa"].some(
      (suffix) => hostname.endsWith(suffix),
    )
  ) {
    return { ok: false, message: "Use a public website address." };
  }
  if (isPrivateIpv4(hostname)) {
    return { ok: false, message: "Use a public website address." };
  }
  if (hostname.startsWith("[") || hostname.includes(":")) {
    return { ok: false, message: "Use a public website address." };
  }
  if (!hostname.includes(".")) {
    return { ok: false, message: "Enter a full domain like yourcompany.com." };
  }

  url.hash = "";
  return { ok: true, url: url.href };
}

export function domainFromWebsiteUrl(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  try {
    const url = new URL(/^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`);
    const hostname = url.hostname.replace(/\.$/, "").toLowerCase();
    return hostname.length > 0 ? hostname : null;
  } catch {
    return null;
  }
}
