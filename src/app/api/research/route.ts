import { NextRequest, NextResponse } from "next/server";
import { GenerateGuideInputSchema } from "@/lib/schema";
import { generateOAuthGuide, InputError } from "@/lib/research/service";
import { isRateLimited } from "@/lib/rate-limit";

export const maxDuration = 200;

function visibleError(err: unknown): string {
  if (err instanceof InputError) return err.message;
  console.error("Research failed:", err);
  return "Something went wrong while building the guide. Please try again.";
}

export async function POST(request: NextRequest) {
  const body = await request.json().catch(() => null);
  const parsed = GenerateGuideInputSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { success: false, error: parsed.error.issues[0]?.message ?? "Please check the form and try again." },
      { status: 400 }
    );
  }

  const visitor = request.headers.get("x-forwarded-for")?.split(",")[0].trim() || "local";
  if (await isRateLimited(visitor)) {
    return NextResponse.json(
      { success: false, error: "You have made several guides in a short time. Please wait ten minutes and try again." },
      { status: 429 }
    );
  }

  if (!request.headers.get("accept")?.includes("text/event-stream")) {
    try {
      return NextResponse.json({ success: true, ...(await generateOAuthGuide(parsed.data)) });
    } catch (err) {
      return NextResponse.json(
        { success: false, error: visibleError(err) },
        { status: err instanceof InputError ? 400 : 500 }
      );
    }
  }

  const encoder = new TextEncoder();
  let open = true;
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const send = (event: object) => {
        if (open) controller.enqueue(encoder.encode(`data: ${JSON.stringify(event)}\n\n`));
      };
      try {
        const result = await generateOAuthGuide(parsed.data, (p) => send({ type: "progress", ...p }));
        send({ type: "done", ...result });
      } catch (err) {
        send({ type: "error", error: visibleError(err) });
      }
      if (open) controller.close();
    },
    cancel() {
      open = false;
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      "X-Accel-Buffering": "no",
    },
  });
}
