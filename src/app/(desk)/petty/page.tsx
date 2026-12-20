import { Suspense } from "react";
import { PettyForm } from "@/components/petty-form";
import { requirePageUser } from "@/lib/auth";
import { formatPkr } from "@/lib/money";
import { boxBalance, listPetty } from "@/lib/petty";
import { formatWhen } from "@/lib/time";

export default function PettyPage() {
  return (
    <Suspense fallback={<p className="text-muted-foreground">Loading petty cash…</p>}>
      <PettyBody />
    </Suspense>
  );
}

async function PettyBody() {
  await requirePageUser();
  const [balance, rows] = await Promise.all([boxBalance(), listPetty()]);
  return (
    <div className="grid gap-6 lg:grid-cols-[20rem_minmax(0,1fr)]">
      <div className="grid content-start gap-4">
        <div>
          <h1 className="font-display text-4xl">Petty cash</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Record money in or out, including salaries. Use the petty box, or the sales cash if
            that is where the money came from. This does not change what a vendor is owed.
          </p>
        </div>
        <p className="rounded-2xl border bg-card p-4">
          <span className="text-xs tracking-wide text-muted-foreground uppercase">Box balance</span>
          <span className="num mt-1 block font-display text-4xl">{formatPkr(balance)}</span>
        </p>
        <PettyForm />
      </div>
      <div className="overflow-x-auto rounded-2xl border">
        {rows.length === 0 ? (
          <p className="px-4 py-10 text-center text-muted-foreground">No petty cash yet.</p>
        ) : (
          <table className="w-full text-sm">
            <thead className="text-left text-muted-foreground">
              <tr>
                <th className="px-3 py-2">When</th>
                <th className="px-3 py-2">Movement</th>
                <th className="px-3 py-2">Amount</th>
                <th className="px-3 py-2">Note</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.id} className="border-t">
                  <td className="px-3 py-2 whitespace-nowrap">{formatWhen(row.created_at)}</td>
                  <td className="px-3 py-2">
                    {row.direction === "in" ? "In" : "Out"} · {row.source === "box" ? "box" : "drawer"}
                    <span className="block text-xs text-muted-foreground">
                      {row.category} · {row.user_name}
                    </span>
                  </td>
                  <td className="num px-3 py-2">{formatPkr(row.amount_paisa)}</td>
                  <td className="px-3 py-2">{row.note}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
