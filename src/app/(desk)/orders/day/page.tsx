import Link from "next/link";
import { Suspense } from "react";
import { DaySalesSlip } from "@/components/day-sales";
import { PrintButton } from "@/components/ticket-actions";
import { requirePageUser } from "@/lib/auth";
import { loadDaySales } from "@/lib/reports";

export default function DaySalesPage({
  searchParams,
}: {
  searchParams: Promise<{ day?: string; from?: string; to?: string }>;
}) {
  return (
    <Suspense fallback={<p className="text-muted-foreground">Loading day sales…</p>}>
      <DaySalesBody searchParams={searchParams} />
    </Suspense>
  );
}

async function DaySalesBody({
  searchParams,
}: {
  searchParams: Promise<{ day?: string; from?: string; to?: string }>;
}) {
  await requirePageUser();
  const query = await searchParams;
  let sales;
  try {
    sales = await loadDaySales(query.day ?? query.from, query.day ?? query.to);
  } catch (error) {
    return (
      <p className="text-destructive">{error instanceof Error ? error.message : "That day did not work."}</p>
    );
  }
  return (
    <div className="grid gap-4">
      <div className="no-print flex flex-wrap items-center gap-2">
        <PrintButton label="Print day sales" />
        <Link href={`/orders?day=${sales.to}`} className="rounded-full border px-3 py-2 text-sm">
          Tickets
        </Link>
        <p className="text-sm text-muted-foreground">Company record of who punched each ticket, the time, the order, and the total.</p>
      </div>
      <DaySalesSlip {...sales} />
    </div>
  );
}
