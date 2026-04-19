"use client";

import { useState } from "react";
import type { RankedCandidate } from "@/lib/types";
import { Badge, Button, Card, CardContent, CardHeader, CardTitle } from "@/components/ui/primitives";
import { ExplanationCard } from "@/components/explanation-card";
import { cn } from "@/lib/cn";

export interface CandidateListProps {
  loadId: string;
  candidates: RankedCandidate[];
  excluded: Array<{ driverId: string; driverName: string; reasons: string[] }>;
  durationMs?: number;
}

function rankTone(i: number): "ok" | "outline" | "default" {
  if (i === 0) return "ok";
  if (i < 3) return "outline";
  return "default";
}

export function CandidateList({ loadId, candidates, excluded, durationMs }: CandidateListProps) {
  const [expanded, setExpanded] = useState<string | null>(candidates[0]?.driverId ?? null);
  const [assigning, setAssigning] = useState<string | null>(null);
  const [assigned, setAssigned] = useState<string | null>(null);

  async function assign(c: RankedCandidate) {
    setAssigning(c.driverId);
    try {
      const r = await fetch("/api/assign", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ loadId, driverId: c.driverId, truckId: c.truckId }),
      });
      if (r.ok) setAssigned(c.driverId);
    } finally {
      setAssigning(null);
    }
  }

  const topNet = candidates[0]?.netContributionUsd ?? 0;
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-base font-semibold">Ranked candidates ({candidates.length})</h2>
        {durationMs ? (
          <span className="text-xs text-muted-foreground">ranked in {durationMs.toFixed(1)}ms</span>
        ) : null}
      </div>

      <div className="space-y-2">
        {candidates.map((c, i) => {
          const deltaVsTop = i === 0 ? 0 : c.netContributionUsd - topNet;
          return (
          <Card
            key={c.driverId}
            className={cn(
              "transition-colors",
              expanded === c.driverId && "border-primary/40",
              i === 0 && "border-[hsl(var(--ok))]/40",
            )}
          >
            <CardContent className="p-4">
              <div className="flex flex-wrap items-center gap-3">
                <div className="grid h-7 w-7 place-items-center rounded-full bg-primary/10 text-xs font-semibold text-primary tabular-nums">
                  {i + 1}
                </div>
                <div className="flex-1">
                  <div className="flex flex-wrap items-center gap-2 font-medium">
                    {c.driverName}
                    <Badge tone={c.netContributionUsd >= 0 ? "ok" : "danger"} className="tabular-nums">
                      Net ${c.netContributionUsd.toFixed(0)}
                    </Badge>
                    {i > 0 ? (
                      <span className="text-[11px] text-muted-foreground tabular-nums">
                        {deltaVsTop.toFixed(0)} vs #1
                      </span>
                    ) : null}
                    <Badge tone={rankTone(i)}>score {c.totalScore.toFixed(0)}</Badge>
                    <Badge tone="outline">{c.equipment}</Badge>
                    <Badge
                      tone={c.mobileStatus === "READY" ? "ok" : "outline"}
                      title={c.mobileStatusMinutesAgo !== null ? `Mobile status ${c.mobileStatusMinutesAgo} min ago` : undefined}
                    >
                      📱 {c.mobileStatus.replace("_", " ").toLowerCase()}
                    </Badge>
                  </div>
                  <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground tabular-nums">
                    <span>Deadhead {c.deadheadMi.toFixed(0)} mi</span>
                    <span>ETA {c.etaToPickupMin} min</span>
                    <span title="Variable-only CPM (fuel + pay + maint + tolls), incl. deadhead">
                      Var CPM ${c.variableCpm.toFixed(2)}
                    </span>
                    <span>All-in CPM ${c.cpm.toFixed(2)}</span>
                    <span>${c.contributionPerMile.toFixed(2)}/mi contribution</span>
                  </div>
                </div>
                <div className="flex gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setExpanded(expanded === c.driverId ? null : c.driverId)}
                  >
                    {expanded === c.driverId ? "Hide" : "Explain"}
                  </Button>
                  <Button
                    size="sm"
                    onClick={() => assign(c)}
                    disabled={assigning !== null || assigned !== null}
                  >
                    {assigned === c.driverId ? "Assigned ✓" : assigning === c.driverId ? "Assigning…" : "Assign"}
                  </Button>
                </div>
              </div>
              {expanded === c.driverId ? (
                <div className="mt-4">
                  <ExplanationCard
                    driverName={c.driverName}
                    totalScore={c.totalScore}
                    factors={c.factors}
                    why={c.why}
                    warnings={c.warnings}
                    netContributionUsd={c.netContributionUsd}
                    variableCpm={c.variableCpm}
                    totalMiles={c.totalMiles}
                    rateTotal={c.rpm * (c.totalMiles - c.deadheadMi)}
                    deadheadMi={c.deadheadMi}
                    deltaVsTop={deltaVsTop}
                  />
                </div>
              ) : null}
            </CardContent>
          </Card>
          );
        })}
      </div>

      {excluded.length ? (
        <Card>
          <CardHeader>
            <CardTitle className="text-sm">Excluded by hard filters ({excluded.length})</CardTitle>
          </CardHeader>
          <CardContent className="space-y-1 text-xs">
            {excluded.map((e) => (
              <div key={e.driverId} className="flex items-start justify-between gap-3">
                <span className="font-medium">{e.driverName}</span>
                <span className="text-muted-foreground text-right">{e.reasons.join(" · ")}</span>
              </div>
            ))}
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}
