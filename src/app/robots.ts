import { site } from "@/lib/publicPage";
export const dynamic = "force-static";
export default function robots() {
  return {
    rules: { userAgent: "*", allow: "/", disallow: ["/api/", "/metrics", "/health/"] },
    sitemap: site + "/sitemap.xml",
  };
}
