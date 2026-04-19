import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { rankCandidatesForLoad } from "@/lib/dispatch/engine";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const BodySchema = z.object({
  loadId: z.string().min(1),
  driverId: z.string().min(1),
  truckId: z.string().min(1),
});

export async function POST(req: NextRequest) {
  try {
    const body = BodySchema.parse(await req.json());
    const ranked = await rankCandidatesForLoad(body.loadId);
    const snap = ranked.candidates.find((c) => c.driverId === body.driverId) ?? ranked.candidates[0];

    const existing = await prisma.assignment.findUnique({ where: { loadId: body.loadId } });
    if (existing) {
      return NextResponse.json({ error: "Load already assigned" }, { status: 409 });
    }

    const a = await prisma.assignment.create({
      data: {
        loadId: body.loadId,
        driverId: body.driverId,
        truckId: body.truckId,
        deadheadMi: snap?.deadheadMi ?? 0,
        status: "ASSIGNED",
        snapshot: JSON.stringify(snap ?? {}),
      },
    });
    await prisma.load.update({ where: { id: body.loadId }, data: { status: "ASSIGNED" } });

    await prisma.alert.create({
      data: {
        kind: "DEADHEAD_DRIFT",
        severity: "LOW",
        subjectType: "LOAD",
        subjectId: body.loadId,
        message: `Load assigned to driver — ${snap?.driverName ?? ""} at ${snap?.totalScore.toFixed(1) ?? "?"} score.`,
        payload: JSON.stringify({ loadId: body.loadId, driverId: body.driverId }),
      },
    });

    return NextResponse.json({ ok: true, assignment: a });
  } catch (e: any) {
    return NextResponse.json({ error: e?.message ?? "unknown" }, { status: 400 });
  }
}
