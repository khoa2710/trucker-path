import { Badge, Card, CardContent, CardHeader, CardTitle } from "@/components/ui/primitives";
import { cn } from "@/lib/cn";

export interface DataSource {
  system: string;
  ref: string;
  ingestedAt?: string;
}

export interface CpmCardProps {
  rpm: number;
  cpm: number;
  margin: number;
  breakdown?: {
    fuel: number;
    driverPay: number;
    fixed: number;
    variable: number;
    overhead: number;
    deadheadPenalty: number;
  };
  deadheadMi?: number;
  loadedMi?: number;
  rateTotal?: number;
  /** Variable-only CPM used for Net Contribution ranking. */
  variableCpm?: number;
  /** Net contribution in USD for this load. */
  netContributionUsd?: number;
  /** Data provenance for each cost bucket. Renders as small grey badges. */
  sources?: {
    fuel?: DataSource;
    driverPay?: DataSource;
    tolls?: DataSource;
    maintenance?: DataSource;
    revenue?: DataSource;
    miles?: DataSource;
  };
  compact?: boolean;
}

const BAR_COLORS = [
  "bg-primary",
  "bg-[hsl(var(--ok))]",
  "bg-[hsl(var(--warn))]",
  "bg-[hsl(var(--danger))]",
  "bg-muted-foreground",
  "bg-accent-foreground",
] as const;

function Bar({ label, value, total, color, dollars, source }: { label: string; value: number; total: number; color: string; dollars?: number; source?: DataSource }) {
  const pct = total > 0 ? (value / total) * 100 : 0;
  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between gap-2 text-[11px]">
        <span className="flex items-center gap-2 text-muted-foreground">
          {label}
          {source ? (
            <span
              className="rounded border border-dashed border-border px-1 py-[1px] font-mono text-[9px] uppercase tracking-wide text-muted-foreground/80"
              title={`${source.system} · ${source.ref}${source.ingestedAt ? ` · ${source.ingestedAt}` : ""}`}
            >
              {source.system.split(" ")[0]}
            </span>
          ) : null}
        </span>
        <span className="tabular-nums text-foreground/80">
          ${value.toFixed(2)}/mi{dollars !== undefined ? ` · $${dollars.toFixed(0)} total` : ""}
        </span>
      </div>
      <div className="bar-track h-1.5">
        <div className={cn("bar-fill", color)} style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

export function CpmCard(p: CpmCardProps) {
  const totalPerMile = p.breakdown
    ? p.breakdown.fuel + p.breakdown.driverPay + p.breakdown.fixed + p.breakdown.variable + p.breakdown.overhead + p.breakdown.deadheadPenalty
    : p.cpm;
  const miles = (p.loadedMi ?? 0) + (p.deadheadMi ?? 0);

  const marginTone =
    p.margin >= 0.20 ? "text-[hsl(var(--ok))]" :
    p.margin >= 0.05 ? "text-[hsl(var(--warn))]" :
    "text-[hsl(var(--danger))]";

  return (
    <Card>
      <CardHeader className={cn(p.compact ? "py-3" : undefined, "pb-2")}>
        <CardTitle className="flex items-center justify-between">
          <span>Per-load economics</span>
          <span className={cn("text-xl tabular-nums font-semibold", marginTone)}>${p.margin.toFixed(2)}/mi margin</span>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid grid-cols-3 gap-3 text-center">
          <Metric label="RPM (effective)" value={`$${p.rpm.toFixed(2)}`} />
          <Metric label="CPM" value={`$${p.cpm.toFixed(2)}`} />
          <Metric label="Margin / mi" value={`$${p.margin.toFixed(2)}`} tone={marginTone} />
        </div>

        {p.breakdown ? (
          <div className="space-y-2">
            <Bar label="Fuel" value={p.breakdown.fuel} total={totalPerMile} color={BAR_COLORS[0]} dollars={miles * p.breakdown.fuel} source={p.sources?.fuel} />
            <Bar label="Driver pay + benefits" value={p.breakdown.driverPay} total={totalPerMile} color={BAR_COLORS[1]} dollars={miles * p.breakdown.driverPay} source={p.sources?.driverPay} />
            <Bar label="Truck / insurance / permits (fixed)" value={p.breakdown.fixed} total={totalPerMile} color={BAR_COLORS[2]} dollars={miles * p.breakdown.fixed} />
            <Bar label="Maintenance + tolls (variable)" value={p.breakdown.variable} total={totalPerMile} color={BAR_COLORS[3]} dollars={miles * p.breakdown.variable} source={p.sources?.maintenance ?? p.sources?.tolls} />
            <Bar label="Dispatcher overhead" value={p.breakdown.overhead} total={totalPerMile} color={BAR_COLORS[4]} dollars={miles * p.breakdown.overhead} />
            <Bar label="Deadhead penalty" value={p.breakdown.deadheadPenalty} total={totalPerMile} color={BAR_COLORS[5]} dollars={miles * p.breakdown.deadheadPenalty} />
          </div>
        ) : null}

        {typeof p.variableCpm === "number" && typeof p.netContributionUsd === "number" ? (
          <div className="space-y-1 rounded-md border border-dashed bg-muted/30 p-3 text-xs">
            <div className="flex items-center justify-between">
              <span className="font-medium text-foreground">Net contribution</span>
              <span className={cn("tabular-nums font-semibold", p.netContributionUsd >= 0 ? "text-[hsl(var(--ok))]" : "text-[hsl(var(--danger))]")}>
                ${p.netContributionUsd.toFixed(0)}
              </span>
            </div>
            <div className="font-mono text-[11px] text-muted-foreground">
              ${p.rateTotal?.toFixed(0) ?? "rate"} − ${p.variableCpm.toFixed(2)}/mi × {miles.toFixed(0)} mi = ${p.netContributionUsd.toFixed(0)}
            </div>
            <div className="text-[10px] text-muted-foreground">Variable CPM excludes truck payment, insurance, permits, and overhead (period costs).</div>
          </div>
        ) : null}

        {p.rateTotal !== undefined ? (
          <div className="flex flex-wrap items-center justify-between gap-2 border-t pt-3 text-xs text-muted-foreground">
            <span className="flex items-center gap-1">
              Rate: ${p.rateTotal.toFixed(0)}
              {p.sources?.revenue ? <Badge tone="outline" className="font-mono text-[9px]">{p.sources.revenue.system}</Badge> : null}
            </span>
            <span className="flex items-center gap-1">
              Loaded: {p.loadedMi?.toFixed(0)} mi
              {p.sources?.miles ? <Badge tone="outline" className="font-mono text-[9px]">{p.sources.miles.system}</Badge> : null}
            </span>
            <span>Deadhead: {p.deadheadMi?.toFixed(0)} mi</span>
          </div>
        ) : null}
      </CardContent>
    </Card>
  );
}

function Metric({ label, value, tone }: { label: string; value: string; tone?: string }) {
  return (
    <div>
      <div className="text-[10px] uppercase tracking-wide text-muted-foreground">{label}</div>
      <div className={cn("text-xl font-semibold tabular-nums", tone)}>{value}</div>
    </div>
  );
}
