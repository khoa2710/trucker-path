import Link from "next/link";
import { prisma } from "@/lib/db";
import { Badge } from "@/components/ui/primitives";

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const openLoads = await prisma.load.count({ where: { status: "OPEN" } });

  return (
    <div className="flex min-h-screen flex-col">
      <header className="sticky top-0 z-40 border-b bg-card/95 backdrop-blur">
        <div className="mx-auto flex h-14 w-full max-w-[1400px] items-center px-4">
          <div className="flex items-center gap-6">
            <Link href="/" className="flex items-center gap-2 font-semibold tracking-tight">
              <span className="inline-block h-6 w-6 rounded bg-primary" />
              <span>DKK dashboard</span>
            </Link>
            <nav className="flex items-center gap-1 text-sm">
              <NavLink href="/">Ready Now</NavLink>
              <NavLink href="/loads">Loads{openLoads ? <Badge className="ml-1" tone="warn">{openLoads}</Badge> : null}</NavLink>
              <NavLink href="/fleet">Fleet</NavLink>
              <NavLink href="/cost">Cost</NavLink>
              <NavLink href="/alerts">Alerts</NavLink>
            </nav>
          </div>
        </div>
      </header>
      <main className="mx-auto w-full max-w-[1400px] flex-1 px-4 py-6">{children}</main>
      <footer className="border-t bg-card/50">
        <div className="mx-auto flex w-full max-w-[1400px] items-center justify-between px-4 py-3 text-xs text-muted-foreground">
          <span>Dispatch Copilot · ASU Globehack 2026 · Trucker Path track</span>
          <span>HOS engine v0.1 · FMCSA §395 Appendix A compliant</span>
        </div>
      </footer>
    </div>
  );
}

function NavLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      className="inline-flex h-8 items-center gap-1 rounded-md px-3 text-sm text-foreground/70 transition-colors hover:bg-accent hover:text-foreground"
    >
      {children}
    </Link>
  );
}
