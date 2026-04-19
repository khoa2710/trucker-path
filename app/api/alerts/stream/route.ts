import { NextRequest } from "next/server";
import { prisma } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * SSE feed of alert events. Clients subscribe via EventSource and receive:
 *   event: snapshot — initial dump of the last 20 alerts
 *   event: alert    — any new alert that lands after connect
 *   event: ping     — 15-second keepalive
 */
export async function GET(_req: NextRequest) {
  const encoder = new TextEncoder();
  let interval: ReturnType<typeof setInterval> | null = null;
  let poll: ReturnType<typeof setInterval> | null = null;
  let lastId: string | null = null;

  const stream = new ReadableStream({
    async start(controller) {
      const send = (event: string, data: unknown) => {
        controller.enqueue(encoder.encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`));
      };

      const initial = await prisma.alert.findMany({
        orderBy: { firedAt: "desc" },
        take: 20,
      });
      lastId = initial[0]?.id ?? null;
      send("snapshot", initial.reverse());

      interval = setInterval(() => send("ping", { t: Date.now() }), 15_000);

      poll = setInterval(async () => {
        const next = await prisma.alert.findMany({
          orderBy: { firedAt: "desc" },
          take: 5,
        });
        for (const a of next.reverse()) {
          if (lastId === null || a.id > lastId) {
            send("alert", a);
          }
        }
        if (next[0]) lastId = next[0].id;
      }, 4000);
    },
    cancel() {
      if (interval) clearInterval(interval);
      if (poll) clearInterval(poll);
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-store, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    },
  });
}
