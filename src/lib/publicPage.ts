import type { Metadata } from "next";

export const site = "https://mewoghaser-kie.nonnoqteh.ir";
export const publicPaths = ["/", "/invite", "/trending", "/support", "/submit"] as const;

export function publicPage(path: typeof publicPaths[number] | null, title: string, description: string): Metadata {
  const url = path && site + path;
  const images = [{ url: site + "/share.png", width: 1200, height: 630, alt: "میوقصر کیه؟ دو پیشی در غروب" }];
  return {
    title, description,
    ...(url && { alternates: { canonical: url } }),
    robots: { index: !!url && !process.env.NEXT_PUBLIC_BASE_PATH, follow: true },
    openGraph: {
      type: "website", locale: "fa_IR", siteName: "میوقصر کیه",
      title, description, images, ...(url && { url }),
    },
    twitter: { card: "summary_large_image", title, description, images },
  };
}
