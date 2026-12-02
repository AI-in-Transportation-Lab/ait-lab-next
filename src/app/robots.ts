import type { MetadataRoute } from "next";
import { absoluteUrl, siteNoindex } from "@/lib/seo/site";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: siteNoindex ? { userAgent: "*", disallow: "/" } : { userAgent: "*", allow: "/" },
    sitemap: absoluteUrl("/sitemap.xml"),
  };
}
