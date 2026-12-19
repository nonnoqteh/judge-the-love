import { publicPaths, site } from "@/lib/publicPage";
export const dynamic = "force-static";
export default function sitemap() {
  return publicPaths.map(path => ({ url: site + path }));
}
