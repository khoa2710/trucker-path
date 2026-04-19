import { Badge, Card, CardContent, CardHeader } from "@/components/ui/primitives";
import { HosBars } from "@/components/hos-bars";
import { cn } from "@/lib/cn";

export interface DriverCardProps {
  firstName: string;
  lastName: string;
  homeCity: string;
  homeState: string;
  equipment: string;
  powerUnitNo: string;
  currentStatus: string;
  drivingSinceReset: number;
  onDutyWindowElapsed: number;
  drivingSinceLastBreak: number;
  cycleHours: number;
  cycleLimit: number;
  availableInHours?: number | null;
  readyBucket: "READY" | "WARNING" | "RESTART" | "IN_TRANSIT";
  nextResetAt?: string | null;
  hazmatCert?: boolean;
  mobileStatus?: "READY" | "ON_BREAK" | "OFF_DUTY" | "IN_TRANSIT";
  mobileStatusMinutesAgo?: number | null;
}

function formatAgo(mins?: number | null): string {
  if (mins === null || mins === undefined) return "";
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins} min ago`;
  const h = Math.floor(mins / 60);
  if (h < 24) return `${h}h ago`;
  return `${Math.floor(h / 24)}d ago`;
}

function bucketLabel(b: DriverCardProps["readyBucket"]) {
  if (b === "READY") return { label: "Ready now", tone: "ok" as const };
  if (b === "WARNING") return { label: "Watch", tone: "warn" as const };
  if (b === "RESTART") return { label: "34-hr restart", tone: "outline" as const };
  return { label: "In transit", tone: "default" as const };
}

export function DriverCard(p: DriverCardProps) {
  const bl = bucketLabel(p.readyBucket);

  return (
    <Card className={cn("transition-colors", p.readyBucket === "READY" && "border-[hsl(var(--ok))]/40")}>
      <CardHeader className="pb-3">
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <div className="grid h-9 w-9 place-items-center rounded-full bg-primary/10 text-xs font-semibold text-primary">
                {p.firstName[0]}{p.lastName[0]}
              </div>
              <div>
                <div className="font-semibold leading-tight">{p.firstName} {p.lastName}</div>
                <div className="text-xs text-muted-foreground">{p.homeCity}, {p.homeState}</div>
              </div>
            </div>
          </div>
          <div className="flex flex-col items-end gap-1">
            <Badge tone={bl.tone}>{bl.label}</Badge>
            <span className="text-[11px] text-muted-foreground">{p.powerUnitNo} · {p.equipment}</span>
          </div>
        </div>
      </CardHeader>
      <CardContent>
        <HosBars
          drivingSinceReset={p.drivingSinceReset}
          onDutyWindowElapsed={p.onDutyWindowElapsed}
          drivingSinceLastBreak={p.drivingSinceLastBreak}
          cycleHours={p.cycleHours}
          cycleLimit={p.cycleLimit}
        />
        <div className="mt-3 flex flex-wrap gap-2 text-[11px]">
          <Badge tone="outline">Duty: {p.currentStatus}</Badge>
          {p.mobileStatus ? (
            <Badge
              tone={p.mobileStatus === "READY" ? "ok" : p.mobileStatus === "IN_TRANSIT" ? "default" : "outline"}
              title={`Self-reported from mobile app ${formatAgo(p.mobileStatusMinutesAgo)}`}
            >
              📱 {p.mobileStatus.replace("_", " ").toLowerCase()}
              {p.mobileStatusMinutesAgo !== null && p.mobileStatusMinutesAgo !== undefined
                ? ` · ${formatAgo(p.mobileStatusMinutesAgo)}`
                : ""}
            </Badge>
          ) : null}
          {p.hazmatCert ? <Badge tone="outline">Hazmat</Badge> : null}
          {p.availableInHours !== null && p.availableInHours !== undefined && p.readyBucket !== "READY" ? (
            <Badge tone="outline">Available in ~{p.availableInHours.toFixed(1)}h</Badge>
          ) : null}
        </div>
      </CardContent>
    </Card>
  );
}
