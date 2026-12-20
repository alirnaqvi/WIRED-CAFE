"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { postJson } from "@/lib/client";
import { formatPkr } from "@/lib/money";

type Category = {
  id: string;
  name: string;
  kind: "coffee" | "food";
  vendorName: string;
  active: boolean;
};
type Item = {
  id: string;
  categoryId: string;
  name: string;
  pricePaisa: number;
  purchasePaisa: number;
  vendorName: string;
  active: boolean;
};
type Stock = { id: string; name: string; isCup: boolean };

function vendorFor(categories: Category[], categoryId: string | undefined) {
  const vendor = categories.find((category) => category.id === categoryId)?.vendorName ?? "";
  return vendor === "Several vendors" ? "" : vendor;
}

export function MenuEditor({
  categories,
  items,
  recipes,
  stock,
}: {
  categories: Category[];
  items: Item[];
  recipes: { menuItemId: string; inventoryItemId: string; qty: number }[];
  stock: Stock[];
}) {
  const [editing, setEditing] = useState<string | "new" | null>(null);
  return (
    <div className="grid gap-6">
      <div className="flex items-center justify-between gap-3">
        <p className="max-w-xl text-sm text-muted-foreground">
          Sale price is what the customer pays. Purchase price is the vendor’s share of that price.
          Leave the cup counts at zero. Hot coffee takes an 8 oz cup and iced coffee takes a 12 oz
          cup, then cubed or blended. A sleeve is used on hot drinks only.
        </p>
        <Button onClick={() => setEditing("new")}>Add item</Button>
      </div>
      {categories.map((category) => (
        <section key={category.id} className="grid gap-2">
          <h2 className="font-display text-2xl">
            {category.name}{" "}
            <span className="text-sm text-muted-foreground">
              {category.kind === "coffee" ? "Coffee discount" : "Food discount"}
              {category.active ? "" : " · hidden"}
            </span>
          </h2>
          <div className="overflow-x-auto rounded-2xl border">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-muted-foreground">
                  <th className="px-3 py-2 font-medium">Item</th>
                  <th className="px-3 py-2 font-medium">Sale</th>
                  <th className="px-3 py-2 font-medium">Purchase</th>
                  <th className="px-3 py-2 font-medium">Uses</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {items
                  .filter((item) => item.categoryId === category.id)
                  .map((item) => (
                    <tr key={item.id} className="border-t first:border-t-0">
                      <td className="px-3 py-2">
                        {item.name}
                        {item.active ? "" : " · off"}
                        <span className="block text-xs text-muted-foreground">{item.vendorName}</span>
                      </td>
                      <td className="num px-3 py-2">{formatPkr(item.pricePaisa)}</td>
                      <td className="num px-3 py-2 text-muted-foreground">
                        {item.purchasePaisa > 0 ? formatPkr(item.purchasePaisa) : "—"}
                      </td>
                      <td className="px-3 py-2 text-muted-foreground">
                        {recipes
                          .filter((recipe) => recipe.menuItemId === item.id)
                          .map((recipe) => {
                            const name = stock.find((entry) => entry.id === recipe.inventoryItemId)?.name;
                            return `${recipe.qty} ${name ?? "item"}`;
                          })
                          .join(", ") || "Uses nothing"}
                      </td>
                      <td className="px-3 py-2 text-right">
                        <Button size="sm" variant="outline" onClick={() => setEditing(item.id)}>
                          Edit
                        </Button>
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        </section>
      ))}
      {editing ? (
        <ItemForm
          item={editing === "new" ? null : items.find((item) => item.id === editing) ?? null}
          categories={categories}
          stock={stock}
          recipes={recipes}
          onClose={() => setEditing(null)}
        />
      ) : null}
    </div>
  );
}

function ItemForm({
  item,
  categories,
  stock,
  recipes,
  onClose,
}: {
  item: Item | null;
  categories: Category[];
  stock: Stock[];
  recipes: { menuItemId: string; inventoryItemId: string; qty: number }[];
  onClose: () => void;
}) {
  const router = useRouter();
  const [name, setName] = useState(item?.name ?? "");
  const [categoryId, setCategoryId] = useState(item?.categoryId ?? categories[0]?.id ?? "");
  const [vendorName, setVendorName] = useState(item?.vendorName ?? vendorFor(categories, categories[0]?.id));
  const [price, setPrice] = useState(item ? String(item.pricePaisa / 100) : "");
  const [purchase, setPurchase] = useState(item && item.purchasePaisa > 0 ? String(item.purchasePaisa / 100) : "");
  const [active, setActive] = useState(item?.active ?? true);
  const [uses, setUses] = useState<Record<string, string>>(() => {
    const initial: Record<string, string> = {};
    for (const entry of stock) {
      const recipe = recipes.find(
        (row) => row.menuItemId === item?.id && row.inventoryItemId === entry.id,
      );
      initial[entry.id] = recipe ? String(recipe.qty) : "0";
    }
    return initial;
  });
  const [pending, setPending] = useState(false);

  return (
    <form
      className="grid gap-3 rounded-2xl border bg-card p-4"
      onSubmit={async (event) => {
        event.preventDefault();
        setPending(true);
        try {
          await postJson("/api/menu", {
            action: "item",
            id: item?.id,
            name,
            categoryId,
            vendorName,
            price,
            purchase,
            active,
            uses: stock
              .map((entry) => ({ inventoryItemId: entry.id, qty: Number(uses[entry.id] || 0) }))
              .filter((entry) => entry.qty > 0),
          });
          toast.success("Menu item saved.");
          onClose();
          router.refresh();
        } catch (error) {
          toast.error(error instanceof Error ? error.message : "Could not save the item.");
          setPending(false);
        }
      }}
    >
      <h3 className="font-display text-2xl">{item ? "Edit item" : "New item"}</h3>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="grid gap-1.5">
          <Label htmlFor="item-name">Name</Label>
          <Input id="item-name" value={name} onChange={(event) => setName(event.target.value)} required />
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor="item-category">Category</Label>
          <select
            id="item-category"
            className="select"
            value={categoryId}
            onChange={(event) => {
              const next = event.target.value;
              setCategoryId(next);
              if (!item) setVendorName(vendorFor(categories, next));
            }}
          >
            {categories.map((category) => (
              <option key={category.id} value={category.id}>
                {category.name}
              </option>
            ))}
          </select>
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor="item-vendor">Vendor</Label>
          <Input id="item-vendor" value={vendorName} onChange={(event) => setVendorName(event.target.value)} required />
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor="item-price">Sale price</Label>
          <Input id="item-price" inputMode="decimal" value={price} onChange={(event) => setPrice(event.target.value)} required />
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor="item-purchase">Purchase price</Label>
          <Input id="item-purchase" inputMode="decimal" value={purchase} onChange={(event) => setPurchase(event.target.value)} placeholder="0" />
        </div>
      </div>
      {categories.find((category) => category.id === categoryId)?.kind === "coffee" ? (
        <p className="text-sm text-muted-foreground">
          Hot takes an 8 oz cup. Iced takes a 12 oz cup. The counter still asks cubed or blended.
        </p>
      ) : null}
      <fieldset className="grid gap-2 sm:grid-cols-3">
        <legend className="text-sm">Each sale uses</legend>
        {stock.map((entry) => (
          <label key={entry.id} className="grid gap-1 text-sm">
            <span>
              {entry.name}
              {entry.isCup ? " · cup" : ""}
            </span>
            <Input
              inputMode="numeric"
              value={uses[entry.id] ?? "0"}
              onChange={(event) => setUses((current) => ({ ...current, [entry.id]: event.target.value }))}
            />
          </label>
        ))}
      </fieldset>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" checked={active} onChange={(event) => setActive(event.target.checked)} />
        On the counter
      </label>
      <div className="flex gap-2">
        <Button type="submit" disabled={pending}>
          Save item
        </Button>
        <Button type="button" variant="outline" onClick={onClose}>
          Cancel
        </Button>
      </div>
    </form>
  );
}
