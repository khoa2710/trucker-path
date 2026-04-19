import type { ScoreFactors } from "@/lib/types";
import { Badge, Card, CardContent, CardHeader, CardTitle } from "@/components/ui/primitives";
import { cn } from "@/lib/cn";

const FACTOR_LABELS: Record<keyof ScoreFactors, string> = {
  marginPerMile: "Margin $/mi",
  deadhead: "Deadhead",
  hosFit: "HOS headroom",
  homeTimeFit: "Home-time fit",
  proximity: "Proximity",
  tenure: "Tenure",
};

const FACTOR_WEIGHTS: Record<keyof ScoreFactors, number> = {
  marginPerMile: 0.35, deadhead: 0.20, hosFit: 0.15, homeTimeFit: 0.15, proximity: 0.10, tenure: 0.05,
};

export interface ExplanationCardProps {
  driverName: string;
  totalScore: number;
  factors: ScoreFactors;
  why: string;
  warnings: string[];
  netContributionUsd?: number;
  variableCpm?: number;
  totalMiles?: number;
  rateTotal?: number;
  deadheadMi?: number;
  /** Diff vs #1 net contribution (0 if this is #1, negative if #2+). */
  deltaVsTop?: number;
}

function toneFor(v: number): string {
  if (v >= 0.8) return "bg-[hsl(var(--ok))]";
  if (v >= 0.5) return "bg-[hsl(var(--warn))]";
  return "bg-[hsl(var(--danger))]";
}

export function ExplanationCard(p: ExplanationCardProps) {
  const entries = (Object.keys(FACTOR_LABELS) as (keyof ScoreFactors)[]).map((k) => ({
    key: k,
    label: FACTOR_LABELS[k],
    value: p.factors[k],
    weight: FACTOR_WEIGHTS[k],
    contribution: p.factors[k] * FACTOR_WEIGHTS[k] * 100,
  }));

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center justify-between">
          <span>Why {p.driverName} ranks here</span>
          <Badge tone="ok" className="text-sm">Score {p.totalScore.toFixed(1)}</Badge>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <p className="text-sm">{p.why}</p>

        {typeof p.netContributionUsd === "number" && typeof p.variableCpm === "number" && typeof p.totalMiles === "number" ? (
          <div className="rounded-md border bg-muted/30 p-3 text-xs">
            <div className="mb-1 flex items-center justify-between">
              <span className="font-semibold text-foreground">Net contribution</span>
              <span className={cn("tabular-nums font-semibold", p.netContributionUsd >= 0 ? "text-[hsl(var(--ok))]" : "text-[hsl(var(--danger))]")}>
                ${p.netContributionUsd.toFixed(0)}
              </span>
            </div>
            <div className="font-mono text-[11px] leading-5 text-muted-foreground">
              {p.rateTotal !== undefined ? <>Rate&nbsp;${p.rateTotal.toFixed(0)}</> : "Rate"}
              &nbsp;−&nbsp;
              Variable&nbsp;CPM&nbsp;${p.variableCpm.toFixed(2)}&nbsp;×&nbsp;
              {p.totalMiles.toFixed(0)}&nbsp;mi
              &nbsp;=&nbsp;
              <span className="text-foreground">${p.netContributionUsd.toFixed(0)}</span>
            </div>
            {typeof p.deltaVsTop === "number" && p.deltaVsTop < 0 ? (
              <div className="mt-1 text-[11px] text-muted-foreground">
                <span className="font-medium">${Math.abs(p.deltaVsTop).toFixed(0)} below #1</span>
                {typeof p.deadheadMi === "number" ? (
                  <> — usually driven by deadhead ({p.deadheadMi.toFixed(0)} mi) and variable CPM.</>
                ) : null}
              </div>
            ) : null}
            {typeof p.deltaVsTop === "number" && p.deltaVsTop === 0 ? (
              <div className="mt-1 text-[11px] text-[hsl(var(--ok))]/90">
                Top-ranked on net dollars — soft factors only used inside the $25 tie band.
              </div>
            ) : null}
          </div>
        ) : null}

        <div className="space-y-2.5">
          {entries.map((e) => (
            <div key={e.key}>
              <div className="flex items-center justify-between text-xs">
                <span className="text-muted-foreground">{e.label}</span>
                <span className="tabular-nums text-foreground/80">
                  {Math.round(e.value * 100)}/100 · +{e.contribution.toFixed(1)} to score
                </span>
              </div>
              <div className="bar-track mt-1 h-1.5">
                <div className={cn("bar-fill", toneFor(e.value))} style={{ width: `${e.value * 100}%` }} />
              </div>
            </div>
          ))}
        </div>

        {p.warnings.length > 0 ? (
          <div className="rounded-md border border-[hsl(var(--warn))]/30 bg-[hsl(var(--warn))]/5 p-3">
            <div className="text-xs font-semibold text-[hsl(var(--warn))]">Caveats</div>
            <ul className="mt-1 list-inside list-disc space-y-0.5 text-xs text-foreground/80">
              {p.warnings.map((w) => <li key={w}>{w}</li>)}
            </ul>
          </div>
        ) : null}
      </CardContent>
    </Card>
  );
}
