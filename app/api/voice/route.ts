import { NextRequest } from "next/server";
import { z } from "zod";
import { streamTts, isTtsConfigured } from "@/lib/elevenlabs/tts";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const BodySchema = z.object({
  text: z.string().min(1).max(1500),
  mode: z.enum(["alert", "briefing"]).default("alert"),
});

export async function POST(req: NextRequest) {
  try {
    const body = BodySchema.parse(await req.json());

    if (!isTtsConfigured()) {
      // Silently succeed with a tiny silent MP3 so the UI doesn't blow up
      // during local dev without a key. Browsers treat 0-byte audio as an
      // error, so we return 204 No Content and the UI handles it.
      return new Response(null, { status: 204, headers: { "X-TTS-Disabled": "1" } });
    }

    const stream = await streamTts(body.text, body.mode);
    if (!stream) return new Response(null, { status: 204 });
    return new Response(stream as any, {
      headers: {
        "Content-Type": "audio/mpeg",
        "Cache-Control": "no-store",
        "Transfer-Encoding": "chunked",
      },
    });
  } catch (e: any) {
    return new Response(`voice error: ${e?.message ?? "unknown"}`, { status: 400 });
  }
}
