import { NextRequest, NextResponse } from "next/server";
import { tickSimulator } from "@/lib/simulator/tick";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  const url = new URL(req.url);
  const minutes = Number(url.searchParams.get("minutes") ?? "30");
  try {
    const result = await tickSimulator(Math.max(1, Math.min(240, minutes)));
    return NextResponse.json(result);
  } catch (e: any) {
    return NextResponse.json({ error: e?.message ?? "unknown" }, { status: 500 });
  }
}
