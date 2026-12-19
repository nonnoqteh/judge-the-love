import type { Metadata, Viewport } from "next";
import "@fontsource-variable/vazirmatn";
import type { ReactNode } from "react";
import { AppShell } from "@/components/AppShell";
import { PwaRegister } from "@/components/PwaRegister";
import { ThemeProvider } from "@/components/ThemeProvider";
import { FirstVisit } from "@/components/FirstVisit";
import "./globals.css";

export const metadata: Metadata = {
  robots: { index: false, follow: true },
  title: "میوقصر کیه | روایت و قضاوت ناشناس",
  description:
    "با نام مستعار یا به‌صورت مهمان، داستان عاشقانه یا شکست عشقی‌ت رو بنویس و بذار بقیه منصفانه قضاوتش کنن.",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "میوقصر کیه",
  },
  icons: {
    icon: (process.env.NEXT_PUBLIC_BASE_PATH ?? "") + "/icon.svg",
    apple: (process.env.NEXT_PUBLIC_BASE_PATH ?? "") + "/icon.svg",
  },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#FFF7EC" },
    { media: "(prefers-color-scheme: dark)", color: "#201720" },
  ],
  width: "device-width",
  initialScale: 1,
};

import { Session } from "@/components/Session";
import { connected } from "@/lib/client";
const base = process.env.NEXT_PUBLIC_BASE_PATH ?? "";
export default function RootLayout({ children }: { children: ReactNode }) {
  const content = (
    <>
      <FirstVisit />
      <AppShell>{children}</AppShell>
    </>
  );
  return (
    <html lang="fa" dir="rtl" suppressHydrationWarning>
      <body
        style={
          {
            "--sunset-image": "url(" + base + "/sunset.png)",
            "--heart-image": "url(" + base + "/icon.svg)",
          } as React.CSSProperties
        }
      >
        <ThemeProvider>
          {!process.env.NEXT_PUBLIC_BASE_PATH && <PwaRegister />}
          {connected ? <Session>{content}</Session> : content}
        </ThemeProvider>
      </body>
    </html>
  );
}
