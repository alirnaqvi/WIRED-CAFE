import { Suspense } from "react";
import { SampleNote } from "@/components/sample-note";
import { Settlement } from "@/components/settlement";
import { ADMIN_ROLES, requirePageUser } from "@/lib/auth";
import { splitsConfirmed } from "@/lib/catalog";
import { formatPkr } from "@/lib/money";
import { loadReport } from "@/lib/reports";
import { formatDay, karachiDate } from "@/lib/time";

export default function ReportsPage({
  searchParams,
}: {
  searchParams: Promise<{ from?: string; to?: string }>;
}) {
  return (
    <Suspense fallback={<p className="text-muted-foreground">Building the report…</p>}>
      <ReportsBody searchParams={searchParams} />
    </Suspense>
  );
}

async function ReportsBody({
  searchParams,
}: {
  searchParams: Promise<{ from?: string; to?: string }>;
}) {
  await requirePageUser(ADMIN_ROLES);
  const query = await searchParams;
  const today = karachiDate();
  let report;
  let confirmed = false;
  try {
    [report, confirmed] = await Promise.all([loadReport(query.from, query.to), splitsConfirmed()]);
  } catch (error) {
    return (
      <p className="text-destructive">
        {error instanceof Error ? error.message : "That range did not work."}
      </p>
    );
  }
  const cupGap = report.cups.coffeesSold - report.cups.cupsUsed;
  return (
    <div className="grid gap-8">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-4xl">Reports</h1>
          <p className="text-sm text-muted-foreground">
            {formatDay(report.from)}
            {report.from === report.to ? "" : ` to ${formatDay(report.to)}`} · Islamabad days
          </p>
        </div>
        <form className="flex flex-wrap items-center gap-2">
          <input type="date" name="from" defaultValue={report.from} className="select w-auto" aria-label="From" />
          <input type="date" name="to" defaultValue={report.to} className="select w-auto" aria-label="To" />
          <button className="rounded-full bg-primary px-3 py-2 text-sm text-primary-foreground" type="submit">
            Show
          </button>
          <a className="rounded-full border px-3 py-2 text-sm" href={`/reports?from=${today}&to=${today}`}>
            Today
          </a>
          <a className="rounded-full border px-3 py-2 text-sm" href={`/orders/day?from=${report.from}&to=${report.to}`}>
            Print day sales
          </a>
        </form>
      </div>
      <SampleNote confirmed={confirmed} />
      <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <Stat label="Gross" value={formatPkr(report.sales.gross)} />
        <Stat label="Net" value={formatPkr(report.sales.net)} />
        <Stat label="Given away" value={formatPkr(report.sales.givenAway)} />
        <Stat label="Cash" value={formatPkr(report.sales.cash)} />
        <Stat label="Card" value={formatPkr(report.sales.card)} />
      </section>
      <section className="grid gap-3">
        <h2 className="font-display text-3xl">Who gets what</h2>
        <p className="text-sm text-muted-foreground">
          WIRED and the owner are the same. Coffee stays with WIRED. A food vendor is paid for
          what they supplied. Complimentary tickets collect nothing, and the vendor is still paid
          the purchase price. Salaries are recorded in petty cash.
        </p>
        <Settlement parties={report.parties} rows={report.rows} />
      </section>
      <section className="grid gap-3">
        <h2 className="font-display text-3xl">Discounts</h2>
        <p className="text-sm">
          Coffee {formatPkr(report.sales.coffeeDiscount)} · Food {formatPkr(report.sales.foodDiscount)}
          {report.sales.voids > 0
            ? ` · ${report.sales.voids} voided (${formatPkr(report.sales.voidTotal)})`
            : ""}
        </p>
        {report.discounts.length === 0 ? (
          <p className="text-sm text-muted-foreground">No discounts in this range.</p>
        ) : (
          <ul className="grid gap-2">
            {report.discounts.map((row) => (
              <li key={`${row.kind}-${row.label}`} className="flex justify-between rounded-xl border px-3 py-2 text-sm">
                <span>
                  {row.label} · {row.kind} · {row.orders} tickets
                </span>
                <span className="num">{formatPkr(row.amount)}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
      <section className="grid gap-3">
        <h2 className="font-display text-3xl">Cups</h2>
        <p className="text-sm text-muted-foreground">
          Coffees sold {report.cups.coffeesSold}. Cups deducted {report.cups.cupsUsed}, in the size on each ticket, after voids are put back.
          {cupGap === 0
            ? " Those match."
            : ` Difference ${cupGap}. A coffee with no cup on its recipe, or a cup used by something else, makes these diverge.`}
        </p>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {report.cups.items
            .filter((item) => item.isCup)
            .map((item) => (
              <article key={item.id} className="rounded-2xl border p-4">
                <p className="text-sm text-muted-foreground">{item.name}</p>
                <p className="num font-display text-4xl">{item.onHand}</p>
                <p className="text-xs text-muted-foreground">Used in this range: {item.used}</p>
              </article>
            ))}
        </div>
      </section>
      <section className="grid gap-3">
        <h2 className="font-display text-3xl">Petty cash</h2>
        {report.petty.length === 0 ? (
          <p className="text-sm text-muted-foreground">No petty cash in this range.</p>
        ) : (
          <ul className="grid gap-2">
            {report.petty.map((row) => (
              <li key={`${row.category}-${row.direction}-${row.source}`} className="flex justify-between rounded-xl border px-3 py-2 text-sm">
                <span>
                  {row.category} · {row.direction} · {row.source}
                </span>
                <span className="num">{formatPkr(row.amount)}</span>
              </li>
            ))}
          </ul>
        )}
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
