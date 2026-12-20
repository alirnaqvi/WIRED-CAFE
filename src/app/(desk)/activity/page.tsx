import { Suspense } from "react";
import { requirePageUser } from "@/lib/auth";
import { listActivity } from "@/lib/staff";
import { formatWhen } from "@/lib/time";

export default function ActivityPage() {
  return (
    <Suspense fallback={<p className="text-muted-foreground">Loading the log…</p>}>
      <ActivityBody />
    </Suspense>
  );
}

async function ActivityBody() {
  await requirePageUser(["developer"]);
  const rows = await listActivity();
  return (
    <div className="grid gap-4">
      <div>
        <h1 className="font-display text-4xl">Activity</h1>
        <p className="text-sm text-muted-foreground">
          Sign-ins, payments, voids, stock, and deal changes. Passwords are never written here.
        </p>
      </div>
      {rows.length === 0 ? (
        <p className="text-sm text-muted-foreground">The log is empty.</p>
      ) : (
        <ul className="grid gap-2">
          {rows.map((row) => (
            <li key={row.id} className="rounded-xl border px-3 py-2 text-sm">
              <p>{row.detail}</p>
              <p className="text-xs text-muted-foreground">
                {row.action} · {formatWhen(row.created_at)}
              </p>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
