import { NextResponse } from "next/server";
import { getCuratedGuides } from "@/lib/storage";

export const dynamic = "force-static";

export function GET() {
  const guides = getCuratedGuides();
  return NextResponse.json({ success: true, count: guides.length, data: guides });
}
