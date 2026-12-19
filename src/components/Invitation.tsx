"use client";

import { useState } from "react";
import Link from "./AppLink";
import { Share2, PawPrint, Flame, PenLine } from "./CatIcons";
import { PixelCat } from "./PixelCat";
import { VoteCat } from "./CatReaction";
import { VERDICT_OPTIONS, type VerdictKey } from "@/lib/stories";

export function InviteButton() {
  const [message, report] = useState("");
  const [manual, show] = useState("");
  async function invite() {
    const base = process.env.NEXT_PUBLIC_BASE_PATH ?? "";
    const url = new URL(base ? base + "/invite/" : "/invite", location.origin).href;
    report("");
    show("");
    if (navigator.share) {
      try {
        await navigator.share({ title: "میوقصر کیه؟", text: "یه داستان کوتاه بخون، ببین رأی‌مون یکیه؟", url });
        return;
      } catch (error) {
        if (error instanceof Error && error.name === "AbortError") return;
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      report("لینک دعوت کپی شد.");
    } catch {
      show(url);
      report("لینک رو انتخاب و کپی کن.");
    }
  }
  return (
    <div className="text-center text-sm">
      <button className="cat-secondary" onClick={invite}>
        <Share2 /> دعوت از دوست
      </button>
      <div role="status">{message}</div>
      {manual && <input className="story-search" readOnly dir="ltr" aria-label="لینک دعوت"
        value={manual} onFocus={(event) => event.target.select()} />}
    </div>
  );
}

const replies: Record<VerdictKey, string> = {
  GIRL: "به نظرت بهتر بود خودش می‌گفت دلش یه جشن کوچیک می‌خواد؟",
  BOY: "شاید یه تبریک ساده هم می‌تونست روزش رو بسازه.",
  BOTH: "اگه قبلش دربارهٔ انتظارشون حرف می‌زدن چی؟",
  NOT_ENOUGH_INFO: "دوست داشتی اول روایت پسر رو هم بشنوی؟",
  NO_OPINION: "گاهی فقط شنیدن داستان کافیه.",
};

export function TrialStory() {
  const [choice, vote] = useState<VerdictKey>();
  return (
    <section className="grid gap-4 rounded-3xl border border-[var(--border-warm)] bg-[var(--bg-card)] p-4 sm:p-6">
      <div className="flex items-center gap-3">
        <PixelCat seed="birthday" happy={!!choice} />
        <div>
          <small className="text-[var(--text-muted)]">داستان نمونه · رأی تمرینی ذخیره نمی‌شه</small>
          <h2 className="text-lg font-bold">گفتم جشن نمی‌خوام…</h2>
        </div>
      </div>
      <p className="leading-8">دختر به دوست‌پسرش گفت «امسال برام جشن تولد نگیر.» پسر هم جشن نگرفت، ولی حتی یه پیام تبریک هم نداد. دختر ناراحت شد و پسر گفت «فکر کردم نمی‌خوای حرف تولدت رو بزنم.»</p>
      <strong>به نظرت میوقصر کیه؟</strong>
      <div className="choices" role="group" aria-label="رأی تمرینی">
        {VERDICT_OPTIONS.map(({ key, label }) => (
          <button key={key} aria-pressed={choice === key} onClick={() => vote(key)}>
            <VoteCat mood={key} />{label}
          </button>
        ))}
      </div>
      <div role="status" className="font-bold text-[var(--accent-primary)]">{choice && replies[choice]}</div>
      <div className="flex flex-wrap justify-center gap-2 text-sm">
        <Link className="cat-secondary" href="/trending"><Flame /> داستان‌های داغ</Link>
        <Link className="cat-secondary" href="/submit"><PenLine /> داستانت رو بنویس</Link>
        <Link className="cat-secondary" href="/cat"><PawPrint /> پیشی بساز</Link>
      </div>
    </section>
  );
}
