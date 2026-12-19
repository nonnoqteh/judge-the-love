import { connected } from "@/lib/client";
import { ArrowRight } from "@/components/CatIcons";
import Link from "@/components/AppLink";
import { notFound } from "next/navigation";
import { StoryFeed } from "@/components/StoryFeed";
import { SAMPLE_STORIES } from "@/components/sampleStories";
import { publicPage } from "@/lib/publicPage";
export const metadata = publicPage(null, "تو بگو میوقصر کیه؟", "این داستان رو بخون و رأی بده. به نظرت کجای ماجرا می‌شد جور دیگه‌ای رفتار کرد؟");

export function generateStaticParams() {
  return connected ? [] : SAMPLE_STORIES.map(({ id }) => ({ id }));
}
export default async function StoryPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  if (
    connected
      ? !/^[a-f0-9-]{36}$/i.test(id)
      : !SAMPLE_STORIES.some((s) => s.id === id)
  )
    notFound();
  return (
    <>
      <Link className="inline-flex items-center gap-2 mb-4 text-sm" href="/">
        <ArrowRight /> همه داستان‌ها
      </Link>
      <StoryFeed key={id} detail={id} />
    </>
  );
}
