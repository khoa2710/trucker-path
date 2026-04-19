import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { rankCandidatesForLoad } from "@/lib/dispatch/engine";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const BodySchema = z.object({ loadId: z.string().min(1) });

export async function POST(req: NextRequest) {
  const t0 = performance.now();
  try {
    const body = BodySchema.parse(await req.json());
    const result = await rankCandidatesForLoad(body.loadId);
    const durationMs = Math.round((performance.now() - t0) * 10) / 10;
    return NextResponse.json({ ...result, durationMs });
  } catch (e: any) {
    return NextResponse.json({ error: e?.message ?? "Unknown error" }, { status: 400 });
  }
}
