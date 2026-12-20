import Link from "next/link";
import { Suspense } from "react";
import { DiscardButton } from "@/components/ticket-actions";
import { requirePageUser } from "@/lib/auth";
import { formatPkr, ticketNo } from "@/lib/money";
import { listOrders } from "@/lib/reports";
import { formatWhen, isIsoDate, karachiDate } from "@/lib/time";

export default function OrdersPage({
  searchParams,
}: {
  searchParams: Promise<{ day?: string }>;
}) {
  return (
    <Suspense fallback={<p className="text-muted-foreground">Loading tickets…</p>}>
      <OrdersBody searchParams={searchParams} />
    </Suspense>
  );
}

async function OrdersBody({ searchParams }: { searchParams: Promise<{ day?: string }> }) {
  await requirePageUser();
  const query = await searchParams;
  const day = isIsoDate(query.day) ? query.day : karachiDate();
  const orders = await listOrders(day);
  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-4xl">Tickets</h1>
          <p className="text-sm text-muted-foreground">Every counter ticket for the day. There is no dine-in or takeaway split.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <form className="flex items-center gap-2">
            <input type="date" name="day" defaultValue={day} className="select w-auto" aria-label="Business day" />
            <button type="submit" className="rounded-full bg-primary px-3 py-2 text-sm text-primary-foreground">
              Show
            </button>
          </form>
          <Link href={`/orders/day?day=${day}`} className="rounded-full border px-3 py-2 text-sm">
            Print day sales
          </Link>
        </div>
      </div>
      {orders.length === 0 ? (
        <p className="rounded-2xl border border-dashed px-4 py-10 text-center text-muted-foreground">
          No tickets on this day.
        </p>
      ) : (
        <div className="overflow-x-auto rounded-2xl border">
          <table className="w-full text-sm">
            <thead className="text-left text-muted-foreground">
              <tr>
                <th className="px-3 py-2">Ticket</th>
                <th className="px-3 py-2">Name</th>
                <th className="px-3 py-2">Status</th>
                <th className="px-3 py-2">Total</th>
                <th className="px-3 py-2">Taken by</th>
                <th className="px-3 py-2">When</th>
                <th className="px-3 py-2"></th>
              </tr>
            </thead>
            <tbody>
              {orders.map((order) => (
                <tr key={order.id} className="border-t">
                  <td className="px-3 py-2">
                    <Link href={`/orders/${order.id}`} className="text-primary">
                      {order.number ? ticketNo(order.number) : "Held"}
                    </Link>
                  </td>
                  <td className="px-3 py-2">{order.customer_name || "—"}</td>
                  <td className="px-3 py-2 capitalize">{order.status}</td>
                  <td className="num px-3 py-2">{order.status === "held" ? "—" : formatPkr(order.total_paisa)}</td>
                  <td className="px-3 py-2">{order.cashier_name}</td>
                  <td className="px-3 py-2">{formatWhen(order.paid_at ?? order.created_at)}</td>
                  <td className="px-3 py-2 text-right">
                    {order.status === "held" ? <DiscardButton id={order.id} /> : null}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
