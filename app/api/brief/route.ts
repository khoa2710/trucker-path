import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Returns a 20-30 second spoken briefing describing the current Ready-Now state.
 * Pure text; caller pipes it into /api/voice for TTS.
 */
export async function GET(_req: NextRequest) {
  const now = new Date();
  const drivers = await prisma.driver.findMany({
    where: { active: true },
    include: { hosSnapshots: { orderBy: { capturedAt: "desc" }, take: 1 } },
  });
  const openLoads = await prisma.load.findMany({ where: { status: "OPEN" }, orderBy: { pickupAt: "asc" } });

  let ready = 0;
  let warning: string | null = null;
  for (const d of drivers) {
    const hos = d.hosSnapshots[0];
    if (!hos) continue;
    const driving = hos.drivingSinceReset;
    const window = hos.onDutyWindowElapsed;
    if (hos.currentStatus === "OFF_DUTY" && driving < 8 && window < 8 && hos.cycleHours < 65) ready += 1;
    if (hos.drivingSinceLastBreak >= 7.5 && hos.drivingSinceLastBreak < 8.1 && !warning) {
      warning = `${d.firstName} ${d.lastName} needs a 30-minute break within the hour.`;
    }
  }

  const topLoad = openLoads[0];
  const topLoadText = topLoad
    ? `The top priority load is ${topLoad.refNumber}: ${topLoad.originCity} to ${topLoad.destCity}, ${topLoad.loadedMiles.toFixed(0)} miles, at $${topLoad.rateTotal.toFixed(0)}.`
    : "No open loads at the moment.";

  const text = [
    `Good morning. You have ${ready} driver${ready === 1 ? "" : "s"} ready now and ${openLoads.length} open load${openLoads.length === 1 ? "" : "s"}.`,
    warning ?? "",
    topLoadText,
  ].filter(Boolean).join(" ");

  return NextResponse.json({ text, at: now.toISOString(), ready, openLoads: openLoads.length });
}
