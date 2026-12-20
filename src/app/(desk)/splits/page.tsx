import { Suspense } from "react";
import { SampleNote } from "@/components/sample-note";
import { SplitsEditor } from "@/components/splits-editor";
import { ADMIN_ROLES, requirePageUser } from "@/lib/auth";
import { listCategories, splitsConfirmed } from "@/lib/catalog";

export default function SplitsPage() {
  return (
    <Suspense fallback={<p className="text-muted-foreground">Loading vendor deals…</p>}>
      <SplitsBody />
    </Suspense>
  );
}

async function SplitsBody() {
  await requirePageUser(ADMIN_ROLES);
  const [categories, confirmed] = await Promise.all([listCategories(), splitsConfirmed()]);
  return (
    <div className="grid gap-4">
      <h1 className="font-display text-4xl">Vendor deals</h1>
      <SampleNote confirmed={confirmed} />
      <SplitsEditor
        confirmed={confirmed}
        categories={categories.filter((category) => category.active).map((category) => ({
          id: category.id,
          name: category.name,
          kind: category.kind,
          vendorName: category.vendor_name,
          vendorBp: category.vendor_bp,
          active: category.active,
        }))}
      />
    </div>
  );
}
