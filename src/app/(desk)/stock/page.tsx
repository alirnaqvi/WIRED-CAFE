import { Suspense } from "react";
import { StockPanel } from "@/components/stock-panel";
import { requirePageUser } from "@/lib/auth";
import { listItems } from "@/lib/catalog";
import { formatWhen } from "@/lib/time";
import { listStock, recentMoves } from "@/lib/stock";

export default function StockPage() {
  return (
    <Suspense fallback={<p className="text-muted-foreground">Loading stock…</p>}>
      <StockBody />
    </Suspense>
  );
}

async function StockBody() {
  await requirePageUser();
  const [items, moves, menu] = await Promise.all([listStock(), recentMoves(), listItems()]);
  return (
    <div className="grid gap-8">
      <h1 className="font-display text-4xl">Stock</h1>
      <StockPanel
        items={items}
        menu={menu.filter((item) => item.active).map((item) => ({ id: item.id, name: item.name }))}
      />
      <section className="grid gap-2">
        <h2 className="font-display text-2xl">Recent movements</h2>
        {moves.length === 0 ? (
          <p className="text-sm text-muted-foreground">Nothing has moved yet.</p>
        ) : (
          <ul className="grid gap-2">
            {moves.map((move) => (
              <li key={move.id} className="flex flex-wrap justify-between gap-2 rounded-xl border px-3 py-2 text-sm">
                <span>
                  {move.name} {move.qty_delta > 0 ? "+" : ""}
                  {move.qty_delta} · {move.reason}
                  {move.note ? ` · ${move.note}` : ""}
                </span>
                <span className="text-muted-foreground">
                  {move.user_name ?? "Register"} · {formatWhen(move.created_at)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
