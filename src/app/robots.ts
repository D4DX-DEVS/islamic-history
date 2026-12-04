import type { MetadataRoute } from "next";
import { env } from "@/lib/env";
import { absoluteUrl, DISALLOWED_PATHS } from "@/lib/seo";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [{ userAgent: "*", allow: "/", disallow: [...DISALLOWED_PATHS] }],
    sitemap: absoluteUrl(env.APP_URL, "/sitemap.xml"),
  };
}
