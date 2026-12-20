"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { postJson } from "@/lib/client";
import type { StockItem } from "@/lib/stock";

export function StockPanel({
  items,
  menu,
}: {
  items: StockItem[];
  menu: { id: string; name: string }[];
}) {
  const cups = items.filter((item) => item.isCup);
  const rest = items.filter((item) => !item.isCup);
  return (
    <div className="grid gap-6">
      <AddStockForm menu={menu} />
      <section className="grid gap-3">
        <div>
          <h2 className="font-display text-3xl">Cups</h2>
          <p className="text-sm text-muted-foreground">
            One cup leaves for every coffee, in the size on the ticket. An iced drink skips the
            sleeve. Sales still go through if the count hits zero.
          </p>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          {cups.map((item) => (
            <StockCard key={item.id} item={item} menu={menu} featured />
          ))}
        </div>
      </section>
      <section className="grid gap-3">
        <h2 className="font-display text-2xl">Other stock</h2>
        <p className="text-sm text-muted-foreground">
          Vendor deliveries sit here. Receive adds what arrived. A sale reduces the count only when
          the stock item is sold as a menu item.
        </p>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {rest.map((item) => (
            <StockCard key={item.id} item={item} menu={menu} />
          ))}
        </div>
      </section>
    </div>
  );
}

function AddStockForm({ menu }: { menu: { id: string; name: string }[] }) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [vendorName, setVendorName] = useState("");
  const [onHand, setOnHand] = useState("");
  const [reorderLevel, setReorderLevel] = useState("0");
  const [query, setQuery] = useState("");
  const [picked, setPicked] = useState<string[]>([]);
  const [pending, setPending] = useState(false);
  const needle = query.trim().toLowerCase();
  const shown = needle ? menu.filter((item) => item.name.toLowerCase().includes(needle)) : menu;

  return (
    <form
      className="grid gap-3 rounded-2xl border bg-card p-4"
      onSubmit={async (event) => {
        event.preventDefault();
        setPending(true);
        try {
          await postJson("/api/stock", {
            action: "add",
            name,
            vendorName,
            onHand,
            reorderLevel,
            menuItemIds: picked,
          });
          toast.success("Stock item added.");
          setName("");
          setVendorName("");
          setOnHand("");
          setReorderLevel("0");
          setQuery("");
          setPicked([]);
          router.refresh();
        } catch (error) {
          toast.error(error instanceof Error ? error.message : "Could not add that stock item.");
        } finally {
          setPending(false);
        }
      }}
    >
      <div>
        <h2 className="font-display text-2xl">Add a vendor item</h2>
        <p className="text-sm text-muted-foreground">
          Use this when a new product arrives, such as a Bikkie or a water bottle. Enter what is on
          the shelf now. Tick the menu item if selling it should reduce this count.
        </p>
      </div>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="grid gap-1.5">
          <Label htmlFor="stock-name">Item</Label>
          <Input id="stock-name" value={name} onChange={(event) => setName(event.target.value)} required />
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor="stock-vendor">Vendor</Label>
          <Input
            id="stock-vendor"
            value={vendorName}
            onChange={(event) => setVendorName(event.target.value)}
            required
          />
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor="stock-on-hand">On hand now</Label>
          <Input
            id="stock-on-hand"
            inputMode="numeric"
            value={onHand}
            onChange={(event) => setOnHand(event.target.value)}
            required
          />
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor="stock-reorder">Reorder at</Label>
          <Input
            id="stock-reorder"
            inputMode="numeric"
            value={reorderLevel}
            onChange={(event) => setReorderLevel(event.target.value)}
            required
          />
        </div>
      </div>
      <div className="grid gap-2">
        <Label htmlFor="stock-menu-search">Sold as</Label>
        <Input
          id="stock-menu-search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Find the menu item"
          autoComplete="off"
        />
        <div className="grid max-h-40 gap-1 overflow-y-auto rounded-xl border p-2 sm:grid-cols-2">
          {shown.length === 0 ? (
            <p className="px-1 py-2 text-sm text-muted-foreground">No menu item matches that search.</p>
          ) : (
            shown.map((item) => (
              <label key={item.id} className="flex min-w-0 items-start gap-2 text-sm">
                <input
                  type="checkbox"
                  className="mt-0.5"
                  checked={picked.includes(item.id)}
                  onChange={(event) =>
                    setPicked((current) =>
                      event.target.checked ? [...current, item.id] : current.filter((id) => id !== item.id),
                    )
                  }
                />
                <span className="min-w-0 break-words">{item.name}</span>
              </label>
            ))
          )}
        </div>
      </div>
      <div>
        <Button type="submit" disabled={pending}>
          Add stock item
        </Button>
      </div>
    </form>
  );
}

const SUPPLY_IDS = new Set(["inv_lid", "inv_sleeve", "inv_bbox", "inv_cbox"]);

function StockCard({
  item,
  menu,
  featured = false,
}: {
  item: StockItem;
  menu: { id: string; name: string }[];
  featured?: boolean;
}) {
  const low = item.onHand <= item.reorderLevel;
  const [action, setAction] = useState<"receive" | "waste" | "count" | null>(null);
  const [linking, setLinking] = useState(false);
  const canLink = !item.isCup && !SUPPLY_IDS.has(item.id);
  return (
    <article className={`rounded-2xl border bg-card p-4 ${low ? "border-primary" : ""}`}>
      <p className="text-sm text-muted-foreground">
        {item.name}
        {item.cupOz ? ` · ${item.cupOz} oz` : ""}
        {item.hotOnly ? " · hot drinks" : ""}
      </p>
      {item.vendorName ? <p className="text-xs text-muted-foreground">{item.vendorName}</p> : null}
      {canLink && item.soldAs.length > 0 ? (
        <p className="text-xs text-muted-foreground">Sold as {item.soldAs.join(", ")}</p>
      ) : null}
      <p className={`num font-display ${featured ? "text-5xl" : "text-3xl"}`}>{item.onHand}</p>
      <p className="text-xs text-muted-foreground">Reorder at {item.reorderLevel}</p>
      <div className="mt-3 flex flex-wrap gap-2">
        <Button size="sm" variant="outline" onClick={() => setAction("receive")}>
          Receive
        </Button>
        <Button size="sm" variant="outline" onClick={() => setAction("waste")}>
          Waste
        </Button>
        <Button size="sm" variant="outline" onClick={() => setAction("count")}>
          Count
        </Button>
        {canLink ? (
          <Button size="sm" variant="outline" onClick={() => setLinking(true)}>
            Sold as
          </Button>
        ) : null}
      </div>
      <MoveDialog item={item} action={action} onClose={() => setAction(null)} />
      {canLink && linking ? <LinkDialog item={item} menu={menu} onClose={() => setLinking(false)} /> : null}
    </article>
  );
}

function MoveDialog({
  item,
  action,
  onClose,
}: {
  item: StockItem;
  action: "receive" | "waste" | "count" | null;
  onClose: () => void;
}) {
  const router = useRouter();
  const [qty, setQty] = useState("");
  const [note, setNote] = useState("");
  const [pending, setPending] = useState(false);
  const title = action === "receive" ? "Receive" : action === "waste" ? "Waste" : "Shelf count";

  return (
    <Dialog
      open={action != null}
      onOpenChange={(open) => {
        if (!open) {
          setQty("");
          setNote("");
          onClose();
        }
      }}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>
            {title} · {item.name}
          </DialogTitle>
          <DialogDescription>
            {action === "count"
              ? `The book says ${item.onHand}. Enter what you can see.`
              : `On hand now: ${item.onHand}.`}
          </DialogDescription>
        </DialogHeader>
        <form
          className="grid gap-3"
          onSubmit={async (event) => {
            event.preventDefault();
            setPending(true);
            try {
              await postJson("/api/stock", { action, itemId: item.id, qty, note });
              toast.success("Stock updated.");
              setQty("");
              setNote("");
              onClose();
              router.refresh();
            } catch (error) {
              toast.error(error instanceof Error ? error.message : "Could not update stock.");
            } finally {
              setPending(false);
            }
          }}
        >
          <div className="grid gap-1.5">
            <Label htmlFor={`qty-${item.id}`}>{action === "count" ? "Counted" : "Quantity"}</Label>
            <Input id={`qty-${item.id}`} inputMode="numeric" value={qty} onChange={(event) => setQty(event.target.value)} required />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor={`note-${item.id}`}>Note</Label>
            <Input id={`note-${item.id}`} value={note} onChange={(event) => setNote(event.target.value)} required={action !== "receive"} />
          </div>
          <Button type="submit" disabled={pending}>
            Save
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function LinkDialog({
  item,
  menu,
  onClose,
}: {
  item: StockItem;
  menu: { id: string; name: string }[];
  onClose: () => void;
}) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [picked, setPicked] = useState<string[]>(item.soldAsIds);
  const [pending, setPending] = useState(false);
  const needle = query.trim().toLowerCase();
  const shown = needle ? menu.filter((entry) => entry.name.toLowerCase().includes(needle)) : menu;

  return (
    <Dialog open onOpenChange={(next) => { if (!next) onClose(); }}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Sold as · {item.name}</DialogTitle>
          <DialogDescription>
            Tick the menu item that uses one of these when it is sold. Leave all unticked if this count is only for deliveries.
          </DialogDescription>
        </DialogHeader>
        <form
          className="grid gap-3"
          onSubmit={async (event) => {
            event.preventDefault();
            setPending(true);
            try {
              await postJson("/api/stock", { action: "link", itemId: item.id, menuItemIds: picked });
              toast.success("Stock link saved.");
              onClose();
              router.refresh();
            } catch (error) {
              toast.error(error instanceof Error ? error.message : "Could not save that link.");
            } finally {
              setPending(false);
            }
          }}
        >
          <Input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Find the menu item"
            aria-label="Find the menu item"
            autoComplete="off"
          />
          <div className="grid max-h-48 gap-1 overflow-y-auto rounded-xl border p-2">
            {shown.map((entry) => (
              <label key={entry.id} className="flex min-w-0 items-start gap-2 text-sm">
                <input
                  type="checkbox"
                  className="mt-0.5"
                  checked={picked.includes(entry.id)}
                  onChange={(event) =>
                    setPicked((current) =>
                      event.target.checked ? [...current, entry.id] : current.filter((id) => id !== entry.id),
                    )
                  }
                />
                <span className="min-w-0 break-words">{entry.name}</span>
              </label>
            ))}
          </div>
          <Button type="submit" disabled={pending}>
            Save
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
