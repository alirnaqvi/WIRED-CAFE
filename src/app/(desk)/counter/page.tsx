import { Suspense } from "react";
import { Register } from "@/components/register";
import { requirePageUser } from "@/lib/auth";
import { listHeld, loadPos } from "@/lib/orders";

export default function CounterPage() {
  return (
    <Suspense fallback={<p className="text-muted-foreground">Loading the counter…</p>}>
      <CounterBody />
    </Suspense>
  );
}

async function CounterBody() {
  await requirePageUser();
  const [pos, held] = await Promise.all([loadPos(), listHeld()]);
  return (
    <div className="lg:flex lg:min-h-0 lg:flex-1 lg:flex-col">
      <Register
        categories={pos.categories}
        items={pos.items}
        discounts={pos.discounts}
        held={held}
      />
    </div>
  );
}
