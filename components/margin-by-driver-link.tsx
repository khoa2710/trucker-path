"use client";

import { useRouter } from "next/navigation";
import { MarginByDriverChart, type MarginByDriverPoint } from "@/components/cost-charts";

export default function MarginByDriverLink({ data }: { data: MarginByDriverPoint[] }) {
  const router = useRouter();
  return (
    <MarginByDriverChart
      data={data}
      onClick={(d) => router.push(`/cost/driver/${d.driverId}`)}
    />
  );
}
