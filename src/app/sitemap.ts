import type { MetadataRoute } from "next";

export default function sitemap(): MetadataRoute.Sitemap {
  const origin = "https://www.schooldb.co.in";
  return ["", "/marketing/demo", "/about", "/faq", "/contact", "/security", "/privacy-policy", "/terms", "/refund-policy", "/account-deletion"].map(path => ({ url: origin + (path || "/") }));
}
