import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: ["/", "/contact", "/support", "/privacy-policy", "/terms", "/docs"],
        disallow: ["/api/", "/agent/", "/inbox/", "/insights", "/settings/"],
      },
    ],
    sitemap: "https://cogni.falakgala.dev/sitemap.xml",
  };
}
