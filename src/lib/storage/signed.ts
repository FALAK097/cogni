import { createHmac, timingSafeEqual } from "node:crypto";

import { env } from "@/lib/env/server";
import { uploadPublicPath } from "@/lib/storage/local";

const FILES_PREFIX = "/api/files/";
const SIGNED_SEGMENT_PREFIX = "~";

export function signStorageKey(storageKey: string) {
  return createHmac("sha256", env.BETTER_AUTH_SECRET).update(storageKey).digest("base64url");
}

export function verifyStorageKeySignature(storageKey: string, signature: string) {
  if (!signature || signature.length > 128) return false;
  const expected = Buffer.from(signStorageKey(storageKey));
  const actual = Buffer.from(signature);
  if (expected.length !== actual.length) return false;
  try {
    return timingSafeEqual(expected, actual);
  } catch {
    return false;
  }
}

/**
 * Signed attachment URL shape:
 *   /api/files/~<hmac>/<encoded storageKey segments>
 * Keeping the storage key (and filename extension) at the end lets existing
 * widget image-extension checks keep working without parse changes.
 */
export function signedAttachmentPath(storageKey: string) {
  const signature = signStorageKey(storageKey);
  const encodedPath = uploadPublicPath(storageKey).slice(FILES_PREFIX.length);
  return `${FILES_PREFIX}${SIGNED_SEGMENT_PREFIX}${signature}/${encodedPath}`;
}

export function parseAttachmentPath(
  path: string,
): { storageKey: string; signature: string | null } | null {
  const pathname = path.split(/[?#]/, 1)[0] ?? "";
  if (!pathname.startsWith(FILES_PREFIX)) return null;
  const rawSegments = pathname.slice(FILES_PREFIX.length).split("/");
  let signature: string | null = null;
  if (rawSegments[0]?.startsWith(SIGNED_SEGMENT_PREFIX)) {
    signature = rawSegments[0].slice(SIGNED_SEGMENT_PREFIX.length) || null;
    rawSegments.shift();
  }
  try {
    const storageKey = rawSegments.map((segment) => decodeURIComponent(segment)).join("/");
    return { storageKey, signature };
  } catch {
    return null;
  }
}

export function resignAttachmentFileUrl(fileUrl: string) {
  if (!fileUrl.startsWith(FILES_PREFIX)) return fileUrl;
  const parsed = parseAttachmentPath(fileUrl);
  if (!parsed) return fileUrl;
  return signedAttachmentPath(parsed.storageKey);
}
