import type { NavProAdapter } from "./adapter";
import { stubAdapter } from "./stub";

// The live client is scaffolded but not default. See lib/navpro/live.ts.
// Confirm endpoints with partners@truckerpath.com before enabling.

let adapter: NavProAdapter = stubAdapter;

if (process.env.NAVPRO_MODE === "live" && process.env.NAVPRO_API_KEY) {
  // Lazy-load to keep stub default cost-free.
  try {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const { liveAdapter } = require("./live");
    adapter = liveAdapter as NavProAdapter;
  } catch (e) {
    console.warn("[navpro] live mode requested but live adapter unavailable; falling back to stub.");
  }
}

export const navpro = adapter;
export type { NavProAdapter } from "./adapter";
