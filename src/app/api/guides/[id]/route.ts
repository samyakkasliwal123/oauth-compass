import { NextResponse } from "next/server";
import { getGuide } from "@/lib/storage";

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const guide = await getGuide(id);
  if (!guide) {
    return NextResponse.json({ success: false, error: "Guide not found." }, { status: 404 });
  }
  return NextResponse.json({ success: true, data: guide });
}
