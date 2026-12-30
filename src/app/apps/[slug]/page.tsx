import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { GuideView } from "@/components/GuideView";
import { getCuratedGuide, getCuratedGuides } from "@/lib/storage";

type Props = { params: Promise<{ slug: string }> };

export const dynamicParams = false;

export function generateStaticParams() {
  return getCuratedGuides().map((guide) => ({ slug: guide.slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const guide = getCuratedGuide((await params).slug);
  if (!guide) return { title: "Guide not found | OAuth Compass" };
  return { title: `${guide.appName} OAuth setup guide | OAuth Compass`, description: guide.shortDescription };
}

export default async function AppGuidePage({ params }: Props) {
  const guide = getCuratedGuide((await params).slug);
  if (!guide) notFound();
  return <GuideView guide={guide} sharePath={`/apps/${guide.slug}`} />;
}
