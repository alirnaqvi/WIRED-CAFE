import Link from "next/link";
import { Suspense } from "react";
import { SampleNote } from "@/components/sample-note";
import { Settlement } from "@/components/settlement";
import { ADMIN_ROLES, requirePageUser } from "@/lib/auth";
import { splitsConfirmed } from "@/lib/catalog";
import { formatPkr } from "@/lib/money";
import { loadReport } from "@/lib/reports";
import { karachiDate } from "@/lib/time";

export default function TodayPage() {
  return (
    <Suspense fallback={<p className="text-muted-foreground">Loading today…</p>}>
      <TodayBody />
    </Suspense>
  );
}

async function TodayBody() {
  await requirePageUser(ADMIN_ROLES);
  const day = karachiDate();
  const [report, confirmed] = await Promise.all([loadReport(day, day), splitsConfirmed()]);
  return (
    <div className="grid gap-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-4xl">Today</h1>
          <p className="text-sm text-muted-foreground">Paid tickets for the Islamabad business day.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href={`/orders/day?day=${day}`} className="rounded-full border px-4 py-2 text-sm">
            Print day sales
          </Link>
          <Link href="/counter" className="rounded-full bg-primary px-4 py-2 text-sm text-primary-foreground">
            Open the counter
          </Link>
        </div>
      </div>
      <SampleNote confirmed={confirmed} />
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Net sales" value={formatPkr(report.sales.net)} />
        <Stat label="Tickets" value={String(report.sales.orders)} />
        <Stat label="Coffee discounts" value={formatPkr(report.sales.coffeeDiscount)} />
        <Stat label="Food discounts" value={formatPkr(report.sales.foodDiscount)} />
      </div>
      <section className="grid gap-3">
        <h2 className="font-display text-2xl">Who gets what</h2>
        <Settlement parties={report.parties} rows={report.rows} />
      </section>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <article className="rounded-2xl border bg-card p-4">
      <p className="text-xs tracking-wide text-muted-foreground uppercase">{label}</p>
      <p className="num mt-2 font-display text-3xl">{value}</p>
    </article>
  );
}
