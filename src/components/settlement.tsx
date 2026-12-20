import { formatBp, formatPkr } from "@/lib/money";
import type { SettlementRow } from "@/lib/reports";

export function Settlement({
  parties,
  rows,
}: {
  parties: { name: string; paisa: number }[];
  rows: SettlementRow[];
}) {
  if (rows.length === 0) {
    return (
      <p className="rounded-2xl border border-dashed px-4 py-8 text-center text-muted-foreground">
        No paid tickets in this range, so nobody is owed anything yet.
      </p>
    );
  }
  return (
    <div className="grid gap-4">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {parties.map((party) => (
          <article key={party.name} className="rounded-2xl border bg-card p-4">
            <p className="text-xs tracking-wide text-muted-foreground uppercase">
              {party.name === "WIRED" ? "WIRED takes" : `${party.name} gets`}
            </p>
            <p className="num mt-2 font-display text-3xl">{formatPkr(party.paisa)}</p>
          </article>
        ))}
      </div>
      <div className="overflow-x-auto rounded-2xl border">
        <table className="w-full min-w-[46rem] text-sm">
          <thead className="bg-muted/60 text-left text-muted-foreground">
            <tr>
              {["Item", "Qty", "Gross", "Discount", "Net", "Vendor", "WIRED"].map((heading) => (
                <th key={heading} className="px-3 py-2 font-medium">
                  {heading}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={`${row.vendorName}-${row.itemName}-${row.vendorBp}`} className="border-t">
                <td className="px-3 py-2">
                  <div className="font-medium">{row.itemName}</div>
                  <div className="text-xs text-muted-foreground">
                    {row.categoryName} · {splitLabel(row)}
                  </div>
                </td>
                <td className="num px-3 py-2">{row.qty}</td>
                <td className="num px-3 py-2">{formatPkr(row.gross)}</td>
                <td className="num px-3 py-2">{formatPkr(row.discount)}</td>
                <td className="num px-3 py-2">{formatPkr(row.net)}</td>
                <td className="num px-3 py-2">{formatPkr(row.vendorShare)}</td>
                <td className="num px-3 py-2">{formatPkr(row.ownerShare)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function splitLabel(row: SettlementRow) {
  const vendor = row.vendorName.trim().toLowerCase();
  if (vendor === "wired" || vendor === "wired cafe" || vendor === "owner") {
    return "WIRED keeps this sale";
  }
  if (row.net === 0 && row.vendorShare > 0) {
    return `${row.vendorName} is still paid the purchase price`;
  }
  return `${row.vendorName} ${formatBp(row.vendorBp)} / WIRED ${formatBp(row.ownerBp)}`;
}
