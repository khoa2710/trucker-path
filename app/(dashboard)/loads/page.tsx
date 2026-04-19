import Link from "next/link";
import { prisma } from "@/lib/db";
import { Badge, Card, CardContent, CardHeader, CardTitle } from "@/components/ui/primitives";

export const dynamic = "force-dynamic";

function statusTone(s: string): "ok" | "warn" | "default" | "outline" {
  if (s === "OPEN") return "warn";
  if (s === "DELIVERED") return "ok";
  return "default";
}

export default async function LoadsPage() {
  const loads = await prisma.load.findMany({
    orderBy: [{ status: "asc" }, { pickupAt: "asc" }],
    include: { assignment: { include: { driver: true, truck: true } } },
  });

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Loads</h1>
          <p className="text-sm text-muted-foreground">Open → ranked candidates · Assigned → live status</p>
        </div>
      </div>

      <Card>
        <CardContent className="p-0">
          <table className="w-full text-sm">
            <thead className="bg-muted/40 text-xs uppercase tracking-wide text-muted-foreground">
              <tr>
                <th className="px-4 py-2 text-left">Ref</th>
                <th className="px-4 py-2 text-left">Lane</th>
                <th className="px-4 py-2 text-left">Pickup</th>
                <th className="px-4 py-2 text-right">Miles</th>
                <th className="px-4 py-2 text-right">Rate</th>
                <th className="px-4 py-2 text-right">RPM</th>
                <th className="px-4 py-2 text-left">Equip</th>
                <th className="px-4 py-2 text-left">Status</th>
                <th className="px-4 py-2 text-left">Driver</th>
                <th className="px-4 py-2"></th>
              </tr>
            </thead>
            <tbody>
              {loads.map((l) => (
                <tr key={l.id} className="border-t">
                  <td className="px-4 py-2 font-mono text-xs">{l.refNumber}</td>
                  <td className="px-4 py-2">
                    {l.originCity}, {l.originState} → {l.destCity}, {l.destState}
                  </td>
                  <td className="px-4 py-2 tabular-nums">
                    {l.pickupAt.toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}
                  </td>
                  <td className="px-4 py-2 text-right tabular-nums">{l.loadedMiles.toFixed(0)}</td>
                  <td className="px-4 py-2 text-right tabular-nums">${l.rateTotal.toFixed(0)}</td>
                  <td className="px-4 py-2 text-right tabular-nums">${l.rpmAllIn.toFixed(2)}</td>
                  <td className="px-4 py-2">
                    <Badge tone="outline">{l.equipment}</Badge>
                    {l.hazmat ? <Badge tone="warn" className="ml-1">HAZMAT</Badge> : null}
                  </td>
                  <td className="px-4 py-2">
                    <Badge tone={statusTone(l.status)}>{l.status}</Badge>
                  </td>
                  <td className="px-4 py-2 text-xs text-muted-foreground">
                    {l.assignment ? `${l.assignment.driver.firstName} ${l.assignment.driver.lastName} · ${l.assignment.truck.powerUnitNo}` : "—"}
                  </td>
                  <td className="px-4 py-2 text-right">
                    <Link href={`/loads/${l.id}`} className="text-primary hover:underline">Open</Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </CardContent>
      </Card>
    </div>
  );
}
