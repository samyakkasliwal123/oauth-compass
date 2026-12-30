import { notFound, redirect } from "next/navigation";
import type { Metadata } from "next";
import { GuideView } from "@/components/GuideView";
import { getCuratedGuide, getGuide } from "@/lib/storage";

type Props = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const guide = await getGuide((await params).id);
  if (!guide) return { title: "Guide not found | OAuth Compass" };
  return {
    title: `${guide.appName} OAuth setup guide | OAuth Compass`,
    description: guide.shortDescription,
    robots: { index: false },
  };
}

export default async function SavedGuidePage({ params }: Props) {
  const { id } = await params;
  const curated = getCuratedGuide(id);
  if (curated) redirect(`/apps/${curated.slug}`);
  const guide = await getGuide(id);
  if (!guide) notFound();
  return <GuideView guide={guide} sharePath={`/guides/${guide.id}`} />;
}
