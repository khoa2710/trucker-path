import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/primitives";

export const dynamic = "force-dynamic";

export default async function RouteDrillDown({ params }: { params: { id: string } }) {
  const load = await prisma.load.findUnique({
    where: { id: params.id },
    include: { routeSegments: true, assignment: { include: { driver: true, truck: true } } },
  });
  if (!load) notFound();

  return (
    <div className="space-y-6">
      <div>
        <Link href="/cost" className="text-xs text-muted-foreground hover:underline">← Cost Intelligence</Link>
        <h1 className="text-2xl font-semibold tracking-tight">
          Route · {load.refNumber}: {load.originCity} → {load.destCity}
        </h1>
        <p className="text-sm text-muted-foreground">Per-segment corridor cost index.</p>
      </div>

      <Card>
        <CardHeader><CardTitle>Segments</CardTitle></CardHeader>
        <CardContent className="p-0">
          <table className="w-full text-sm">
            <thead className="bg-muted/40 text-xs uppercase tracking-wide text-muted-foreground">
              <tr>
                <th className="px-3 py-2 text-left">#</th>
                <th className="px-3 py-2 text-left">Corridor</th>
                <th className="px-3 py-2 text-right">Distance</th>
                <th className="px-3 py-2 text-right">Tolls</th>
                <th className="px-3 py-2 text-right">Index</th>
              </tr>
            </thead>
            <tbody>
              {load.routeSegments.map((s) => (
                <tr key={s.id} className="border-t">
                  <td className="px-3 py-1.5 tabular-nums">{s.index + 1}</td>
                  <td className="px-3 py-1.5 font-mono text-xs">{s.corridor ?? "—"}</td>
                  <td className="px-3 py-1.5 text-right tabular-nums">{s.distanceMi.toFixed(0)} mi</td>
                  <td className="px-3 py-1.5 text-right tabular-nums">${s.tolls.toFixed(2)}</td>
                  <td className="px-3 py-1.5 text-right tabular-nums">{s.corridorCostIdx.toFixed(2)}×</td>
                </tr>
              ))}
            </tbody>
          </table>
        </CardContent>
      </Card>
    </div>
  );
}
