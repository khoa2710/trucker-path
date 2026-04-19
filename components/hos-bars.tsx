import { cn } from "@/lib/cn";

export interface HosBarsProps {
  drivingSinceReset: number;
  onDutyWindowElapsed: number;
  drivingSinceLastBreak: number;
  cycleHours: number;
  cycleLimit: number;
}

function toneFor(used: number, total: number): string {
  const pct = used / total;
  if (pct >= 0.95) return "bg-[hsl(var(--danger))]";
  if (pct >= 0.8) return "bg-[hsl(var(--warn))]";
  return "bg-[hsl(var(--ok))]";
}

function Row({ label, used, total, unit = "h" }: { label: string; used: number; total: number; unit?: string }) {
  const pct = Math.min(1, Math.max(0, used / total));
  return (
    <div>
      <div className="flex items-center justify-between text-[11px] text-muted-foreground">
        <span className="font-medium text-foreground/70">{label}</span>
        <span className="tabular-nums">
          {used.toFixed(1)}/{total}
          {unit}
        </span>
      </div>
      <div className="bar-track mt-1 h-1.5">
        <div className={cn("bar-fill", toneFor(used, total))} style={{ width: `${pct * 100}%` }} />
      </div>
    </div>
  );
}

export function HosBars(p: HosBarsProps) {
  return (
    <div className="space-y-1.5">
      <Row label="11-hr drive" used={p.drivingSinceReset} total={11} />
      <Row label="14-hr window" used={p.onDutyWindowElapsed} total={14} />
      <Row label="8-hr to break" used={p.drivingSinceLastBreak} total={8} />
      <Row label={`${p.cycleLimit}-hr cycle`} used={p.cycleHours} total={p.cycleLimit} />
    </div>
  );
}
