import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Receipt } from "@/components/receipt";
import { PrintButton, VoidForm } from "@/components/ticket-actions";
import { isAdmin, requirePageUser } from "@/lib/auth";
import { formatPkr } from "@/lib/money";
import { getOrder } from "@/lib/reports";
import { formatWhen } from "@/lib/time";

export default function OrderPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<p className="text-muted-foreground">Loading the ticket…</p>}>
      <OrderBody params={params} />
    </Suspense>
  );
}

async function OrderBody({ params }: { params: Promise<{ id: string }> }) {
  const user = await requirePageUser();
  const { id } = await params;
  const found = await getOrder(id);
  if (!found) notFound();
  const { order, lines } = found;
  const admin = isAdmin(user.role);
  return (
    <div className="grid gap-4 lg:grid-cols-[22rem_minmax(0,1fr)]">
      <div className="grid content-start gap-3">
        <Receipt
          className="rounded-3xl"
          number={order.number}
          customerName={order.customer_name}
          when={order.paid_at ? formatWhen(order.paid_at) : null}
          lines={lines.map((line) => ({
            name: line.name,
            qty: line.qty,
            lineNetPaisa: line.line_net_paisa,
            serveLabel: line.serve_label,
          }))}
          subtotalPaisa={order.subtotal_paisa}
          coffeeDiscountPaisa={order.coffee_discount_paisa}
          foodDiscountPaisa={order.food_discount_paisa}
          coffeeDiscountLabel={order.coffee_discount_label}
          foodDiscountLabel={order.food_discount_label}
          totalPaisa={order.total_paisa}
          paymentMethod={order.payment_method}
          tenderedPaisa={order.tendered_paisa}
          changePaisa={order.change_paisa}
          note={order.note}
          voidReason={order.status === "void" ? order.void_reason : null}
        />
        <div className="no-print flex flex-wrap items-center gap-2">
          <PrintButton />
          <Link href="/orders" className="rounded-full border px-3 py-2 text-sm">
            All tickets
          </Link>
          <p className="text-sm text-muted-foreground">
            {order.cashier_name}
            {order.paid_at ? ` · ${formatWhen(order.paid_at)}` : ""}
          </p>
        </div>
      </div>
      {admin && order.status === "paid" ? (
        <div className="grid content-start gap-4">
          <section className="rounded-2xl border p-4">
            <h2 className="font-display text-2xl">Settlement on this ticket</h2>
            <ul className="mt-3 grid gap-2 text-sm">
              {lines.map((line) => (
                <li key={line.id} className="flex justify-between gap-3">
                  <span>
                    {line.name}
                    {line.serve_label ? (
                      <span className="block text-xs text-muted-foreground">{line.serve_label}</span>
                    ) : null}
                    <span className="block text-xs text-muted-foreground">{line.vendor_name}</span>
                  </span>
                  <span className="num text-right">
                    Vendor {formatPkr(line.vendor_share_paisa)}
                    <span className="block">Owner {formatPkr(line.owner_share_paisa)}</span>
                  </span>
                </li>
              ))}
            </ul>
          </section>
          <VoidForm id={order.id} />
        </div>
      ) : null}
    </div>
  );
}
