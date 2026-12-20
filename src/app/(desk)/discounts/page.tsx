import { Suspense } from "react";
import { DiscountEditor } from "@/components/discount-editor";
import { ADMIN_ROLES, requirePageUser } from "@/lib/auth";
import { listDiscounts } from "@/lib/catalog";

export default function DiscountsPage() {
  return (
    <Suspense fallback={<p className="text-muted-foreground">Loading discounts…</p>}>
      <DiscountsBody />
    </Suspense>
  );
}

async function DiscountsBody() {
  await requirePageUser(ADMIN_ROLES);
  const rules = await listDiscounts();
  return (
    <div className="grid gap-4">
      <h1 className="font-display text-4xl">Discounts</h1>
      <DiscountEditor
        rules={rules.map((rule) => ({
          id: rule.id,
          name: rule.name,
          kind: rule.kind,
          mode: rule.mode,
          percentBp: rule.percent_bp,
          amountPaisa: rule.amount_paisa,
          active: rule.active,
        }))}
      />
    </div>
  );
}
