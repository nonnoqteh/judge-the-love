"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Flame,
  HeartHandshake,
  Home,
  Moon,
  PenLine,
  ShieldCheck,
  Sun,
} from "lucide-react";
import type { ReactNode } from "react";
import { useTheme } from "./ThemeProvider";

const NAV_ITEMS = [
  { href: "/", label: "داستان‌ها", icon: Home },
  { href: "/submit", label: "روایت ناشناس", icon: PenLine, primary: true },
  { href: "/trending", label: "داغ‌ترین‌ها", icon: Flame },
];

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const { theme, toggleTheme } = useTheme();

  return (
    <div className="min-h-dvh bg-[var(--bg-page)] text-[var(--text-main)] transition-colors duration-150">
      {/* Mobile Top Bar */}
      <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-[var(--border-warm)] bg-[var(--bg-page)]/95 px-4 backdrop-blur-sm md:hidden">
        <Link href="/" className="flex items-center gap-2">
          <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[var(--accent-primary)] text-white">
            <HeartHandshake className="h-4 w-4" />
          </span>
          <span className="text-base font-bold tracking-tight">توبگو</span>
        </Link>

        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1 rounded-full bg-[var(--bg-soft)] px-2.5 py-1 text-[11px] font-medium text-[var(--text-muted)]">
            <ShieldCheck className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
            کاملاً ناشناس
          </span>
          <button
            type="button"
            onClick={toggleTheme}
            aria-label="تغییر تم روشن یا تاریک"
            className="flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--border-warm)] bg-[var(--bg-card)] text-[var(--text-main)] transition-transform active:scale-95"
          >
            {theme === "dark" ? (
              <Sun className="h-4 w-4 text-amber-400" />
            ) : (
              <Moon className="h-4 w-4 text-[var(--text-muted)]" />
            )}
          </button>
        </div>
      </header>

      {/* Desktop + Mobile Container */}
      <div className="mx-auto flex max-w-5xl gap-6 px-4 pt-4 pb-24 md:py-8">
        {/* Desktop Sidebar (RTL Right) */}
        <aside className="hidden w-64 shrink-0 md:block">
          <div className="sticky top-8 flex flex-col gap-4">
            <div className="rounded-3xl border border-[var(--border-warm)] bg-[var(--bg-card)] p-4">
              <div className="mb-5 flex items-center justify-between">
                <Link href="/" className="flex items-center gap-2.5">
                  <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[var(--accent-primary)] text-white">
                    <HeartHandshake className="h-5 w-5" />
                  </span>
                  <div>
                    <div className="text-base font-bold leading-tight">
                      توبگو
                    </div>
                    <div className="text-[11px] text-[var(--text-muted)]">
                      بدون اسم، بدون ثبت‌نام
                    </div>
                  </div>
                </Link>

                <button
                  type="button"
                  onClick={toggleTheme}
                  aria-label="تغییر تم روشن یا تاریک"
                  className="flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--border-warm)] bg-[var(--bg-soft)] transition-transform hover:scale-105 active:scale-95"
                >
                  {theme === "dark" ? (
                    <Sun className="h-4 w-4 text-amber-400" />
                  ) : (
                    <Moon className="h-4 w-4 text-[var(--text-muted)]" />
                  )}
                </button>
              </div>

              <nav className="flex flex-col gap-1.5" aria-label="منوی اصلی">
                {NAV_ITEMS.map((item) => {
                  const Icon = item.icon;
                  const active = pathname === item.href;

                  if (item.primary) {
                    return (
                      <Link
                        key={item.href}
                        href={item.href}
                        className="mt-2 flex items-center justify-center gap-2 rounded-2xl bg-[var(--accent-primary)] px-4 py-3 text-sm font-bold text-white transition-colors hover:bg-[var(--accent-primary-hover)] active:scale-[0.98]"
                      >
                        <Icon className="h-4 w-4" />
                        {item.label}
                      </Link>
                    );
                  }

                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      className={`flex items-center gap-3 rounded-2xl px-3.5 py-2.5 text-sm font-medium transition-colors ${
                        active
                          ? "bg-[var(--bg-soft)] font-bold text-[var(--accent-primary)]"
                          : "text-[var(--text-muted)] hover:bg-[var(--bg-soft)] hover:text-[var(--text-main)]"
                      }`}
                    >
                      <Icon className="h-4 w-4" />
                      {item.label}
                    </Link>
                  );
                })}
              </nav>
            </div>

            <div className="rounded-3xl border border-[var(--border-warm)] bg-[var(--bg-soft)] p-4 text-xs leading-6 text-[var(--text-muted)]">
              <div className="mb-1 flex items-center gap-1.5 font-bold text-[var(--text-main)]">
                <ShieldCheck className="h-4 w-4 text-[var(--accent-primary)]" />
                حریم خصوصی کامل
              </div>
              اینجا نه اکانتی ساخته می‌شه و نه اسمی ذخیره می‌شه. راحت دلت رو
              خالی کن یا منصفانه قضاوت کن.
            </div>
          </div>
        </aside>

        {/* Main Content */}
        <main className="min-w-0 flex-1">
          <div className="mx-auto max-w-2xl">{children}</div>
        </main>
      </div>

      {/* Mobile Bottom Navigation */}
      <nav
        aria-label="ناوبری پایین"
        className="fixed inset-x-0 bottom-0 z-30 border-t border-[var(--border-warm)] bg-[var(--bg-card)]/95 px-3 py-2 backdrop-blur-sm md:hidden"
      >
        <div className="mx-auto flex max-w-md items-center justify-around">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = pathname === item.href;

            if (item.primary) {
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className="flex items-center gap-1.5 rounded-2xl bg-[var(--accent-primary)] px-4 py-2.5 text-xs font-bold text-white transition-transform active:scale-95"
                >
                  <Icon className="h-4 w-4" />
                  <span>{item.label}</span>
                </Link>
              );
            }

            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex flex-col items-center gap-1 rounded-xl px-4 py-1.5 text-[11px] font-medium transition-colors ${
                  active
                    ? "font-bold text-[var(--accent-primary)]"
                    : "text-[var(--text-muted)]"
                }`}
              >
                <Icon className="h-5 w-5" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
