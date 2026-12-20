"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { postJson } from "@/lib/client";
import { formatBp } from "@/lib/money";

type Category = {
  id: string;
  name: string;
  kind: "coffee" | "food";
  vendorName: string;
  vendorBp: number;
  active: boolean;
};

export function SplitsEditor({
  categories,
  confirmed,
}: {
  categories: Category[];
  confirmed: boolean;
}) {
  const router = useRouter();
  const [pending, setPending] = useState(false);

  async function confirm() {
    setPending(true);
    try {
      await postJson("/api/splits", { action: "confirm" });
      toast.success("Vendor deals confirmed.");
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not confirm.");
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="max-w-xl text-sm text-muted-foreground">
          Each item has a purchase price and a sale price. After a discount, the vendor’s share of
          what is left is purchase ÷ sale. The category percentage is only a fallback for an item
          with no purchase price. Coffee discounts only touch coffee. Food discounts only touch food.
        </p>
        <Button type="button" disabled={pending || confirmed} onClick={confirm}>
          {confirmed ? "Deals confirmed" : "Confirm these are the real deals"}
        </Button>
      </div>
      <div className="grid gap-3">
        {categories.map((category) => (
          <CategoryForm key={category.id} category={category} />
        ))}
        <CategoryForm
          category={{
            id: "",
            name: "",
            kind: "food",
            vendorName: "",
            vendorBp: 5000,
            active: true,
          }}
          fresh
        />
      </div>
    </div>
  );
}

function CategoryForm({ category, fresh = false }: { category: Category; fresh?: boolean }) {
  const router = useRouter();
  const [name, setName] = useState(category.name);
  const [kind, setKind] = useState(category.kind);
  const [vendorName, setVendorName] = useState(category.vendorName);
  const [vendorPercent, setVendorPercent] = useState(String(category.vendorBp / 100));
  const [active, setActive] = useState(category.active);
  const [pending, setPending] = useState(false);
  const owner = complement(vendorPercent);

  return (
    <form
      className="grid gap-3 rounded-2xl border bg-card p-4"
      onSubmit={async (event) => {
        event.preventDefault();
        setPending(true);
        try {
          await postJson("/api/splits", {
            id: category.id || undefined,
            name,
            kind,
            vendorName,
            vendorPercent,
            active,
          });
          toast.success(fresh ? "Category added." : "Deal saved. Confirm it again before paying out.");
          router.refresh();
        } catch (error) {
          toast.error(error instanceof Error ? error.message : "Could not save that deal.");
        } finally {
          setPending(false);
        }
      }}
    >
      <p className="text-sm font-medium">{fresh ? "New category" : category.name}</p>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Field label="Category" id={`${category.id}-name`}>
          <Input id={`${category.id}-name`} value={name} onChange={(event) => setName(event.target.value)} required />
        </Field>
        <Field label="Vendor" id={`${category.id}-vendor`}>
          <Input
            id={`${category.id}-vendor`}
            value={vendorName}
            onChange={(event) => setVendorName(event.target.value)}
            required
          />
        </Field>
        <Field label="Kind" id={`${category.id}-kind`}>
          <select id={`${category.id}-kind`} className="select" value={kind} onChange={(event) => setKind(event.target.value as "coffee" | "food")}>
            <option value="coffee">Coffee</option>
            <option value="food">Food</option>
          </select>
        </Field>
        <Field label="Vendor keeps %" id={`${category.id}-percent`}>
          <Input
            id={`${category.id}-percent`}
            inputMode="decimal"
            value={vendorPercent}
            onChange={(event) => setVendorPercent(event.target.value)}
            required
          />
        </Field>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3 text-sm">
        <p className="text-muted-foreground">
          Owner takes {owner == null ? "—" : formatBp(owner)} of the net sale.
        </p>
        <label className="flex items-center gap-2">
          <input type="checkbox" checked={active} onChange={(event) => setActive(event.target.checked)} />
          On the menu
        </label>
        <Button type="submit" disabled={pending}>
          {pending ? "Saving…" : fresh ? "Add category" : "Save deal"}
        </Button>
      </div>
    </form>
  );
}

function complement(value: string) {
  if (!/^\d+(\.\d{1,2})?$/.test(value.trim())) return null;
  const bp = Math.round(Number(value) * 100);
  if (bp < 0 || bp > 10000) return null;
  return 10000 - bp;
}

function Field({ id, label, children }: { id: string; label: string; children: React.ReactNode }) {
  return (
    <div className="grid gap-1.5">
      <Label htmlFor={id}>{label}</Label>
      {children}
    </div>
  );
}
