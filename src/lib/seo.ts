export const SITE_URL = "https://cogni.morrowoodstudio.dev";
export const SITE_NAME = "Cogni";
export const OG_IMAGE_URL = `${SITE_URL}/og-image.png?v=3`;
export const GITHUB_URL = "https://github.com/FALAK097/cogni";
export const MORROWOOD_URL = "https://morrowoodstudio.dev/";
export const CONTACT_EMAIL = "hello@morrowoodstudio.dev";

export function absoluteUrl(path = "/") {
  if (path.startsWith("http://") || path.startsWith("https://")) return path;
  const normalized = path.startsWith("/") ? path : `/${path}`;
  return `${SITE_URL}${normalized === "/" ? "/" : normalized.replace(/\/+$/, "")}`;
}

export function seoHead({
  title,
  description,
  path,
  type = "website",
  image = OG_IMAGE_URL,
  robots = "index, follow, max-image-preview:large",
}: {
  title: string;
  description: string;
  path: string;
  type?: "website" | "article" | "profile";
  image?: string;
  robots?: string;
}) {
  const url = absoluteUrl(path);
  return {
    meta: [
      { title },
      { name: "description", content: description },
      { name: "robots", content: robots },
      { property: "og:type", content: type },
      { property: "og:site_name", content: SITE_NAME },
      { property: "og:title", content: title },
      { property: "og:description", content: description },
      { property: "og:url", content: url },
      { property: "og:image", content: image },
      { property: "og:image:type", content: "image/png" },
      { property: "og:image:width", content: "1200" },
      { property: "og:image:height", content: "630" },
      {
        property: "og:image:alt",
        content: `${SITE_NAME} — AI support for local businesses`,
      },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:title", content: title },
      { name: "twitter:description", content: description },
      { name: "twitter:image", content: image },
      {
        name: "twitter:image:alt",
        content: `${SITE_NAME} — AI support for local businesses`,
      },
    ],
    links: [{ rel: "canonical", href: url }],
  };
}
