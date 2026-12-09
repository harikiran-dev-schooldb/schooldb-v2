import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  return {
    sitemap: "https://www.schooldb.co.in/sitemap.xml",
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: ["/api/", "/__clerk/"],
    },
  };
}
