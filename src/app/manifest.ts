import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "توبگو | ToBego",
    short_name: "توبگو",
    description:
      "روایت ناشناس داستان‌های عاشقانه و شکست‌های عشقی و قضاوت جمعی بدون نیاز به ثبت‌نام",
    start_url: "/",
    display: "standalone",
    orientation: "portrait",
    dir: "rtl",
    lang: "fa",
    background_color: "#FFFBF7",
    theme_color: "#E14D67",
    icons: [
      {
        src: "/icon.svg",
        sizes: "any",
        type: "image/svg+xml",
        purpose: "any",
      },
    ],
  };
}
