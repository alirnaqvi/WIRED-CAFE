"use client";

import { useEffect, useMemo, useRef, useState } from "react";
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
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Receipt } from "@/components/receipt";
import { ServePicker } from "@/components/serve-picker";
import {
  idleCustomerDisplay,
  publishCustomerDisplay,
  type CustomerDisplay,
} from "@/lib/customer-display";
import { postJson } from "@/lib/client";
import { formatPkr, previewTender, priceCart, ticketNo, type DiscountSpec } from "@/lib/money";
import { formatWhen } from "@/lib/time";
import type { HeldTicket, PosDiscount, PosItem } from "@/lib/orders";
import {
  defaultServe,
  normalizeServe,
  serveKey,
  serveLabel,
  serveUpcharge,
  type Serve,
} from "@/lib/serve";
type CartLine = {
  key: string;
  menuItemId: string;
  qty: number;
  serve: Serve | null;
};

type Paid = {
  number: number;
  totalPaisa: number;
  changePaisa: number | null;
  paymentMethod: "cash" | "card";
  customerName: string | null;
  tenderedPaisa: number | null;
  subtotalPaisa: number;
  coffeeDiscountPaisa: number;
  foodDiscountPaisa: number;
  coffeeDiscountLabel: string | null;
  foodDiscountLabel: string | null;
  note: string | null;
  when: string;
  lines: { name: string; qty: number; lineNetPaisa: number; serveLabel: string | null }[];
};

export function Register({
  categories,
  items,
  discounts,
  held,
}: {
  categories: { id: string; name: string; kind: "coffee" | "food" }[];
  items: PosItem[];
  discounts: PosDiscount[];
  held: HeldTicket[];
}) {
  const [categoryId, setCategoryId] = useState("all");
  const [query, setQuery] = useState("");
  const [heldTickets, setHeldTickets] = useState(held);
  useEffect(() => {
    let stop = false;
    fetch("/api/orders")
      .then((response) => response.json())
      .then((data: { held?: HeldTicket[] }) => {
        if (!stop && Array.isArray(data.held)) setHeldTickets(data.held);
      })
      .catch(() => undefined);
    return () => {
      stop = true;
    };
  }, []);
  const [cart, setCart] = useState<CartLine[]>([]);
  const [serveFor, setServeFor] = useState<{ itemId: string; key: string | null } | null>(null);
  const [coffeeDiscountId, setCoffeeDiscountId] = useState<string | null>(null);
  const [foodDiscountId, setFoodDiscountId] = useState<string | null>(null);
  const [method, setMethod] = useState<"cash" | "card">("cash");
  const [tender, setTender] = useState("");
  const [note, setNote] = useState("");
  const [customerName, setCustomerName] = useState("");
  const [heldId, setHeldId] = useState<string | null>(null);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [paid, setPaid] = useState<Paid | null>(null);
  const [pending, setPending] = useState(false);

  const itemById = useMemo(() => new Map(items.map((item) => [item.id, item])), [items]);
  const qtyByItem = useMemo(() => {
    const counts = new Map<string, number>();
    for (const line of cart) counts.set(line.menuItemId, (counts.get(line.menuItemId) ?? 0) + line.qty);
    return counts;
  }, [cart]);
  const needle = query.trim().toLowerCase();
  const visible = items.filter((item) => {
    if (needle) {
      return item.name.toLowerCase().includes(needle) || item.categoryName.toLowerCase().includes(needle);
    }
    return categoryId === "all" || item.categoryId === categoryId;
  });
  const priced = useMemo(() => {
    const lines = cart.flatMap((entry) => {
      const item = itemById.get(entry.menuItemId);
      if (!item) return [];
      const serve = item.kind === "coffee" ? normalizeServe(entry.serve ?? defaultServe()) : null;
      return [
        {
          lineKey: entry.key,
          menuItemId: item.id,
          name: item.name,
          serveLabel: serve ? serveLabel(serve) : null,
          categoryName: item.categoryName,
          kind: item.kind,
          vendorName: "",
          vendorBp: 0,
          ownerBp: 10000,
          unitPricePaisa: item.pricePaisa + (serve ? serveUpcharge(serve) : 0),
          qty: entry.qty,
        },
      ];
    });
    return priceCart(lines, discountSpec(discounts, coffeeDiscountId), discountSpec(discounts, foodDiscountId));
  }, [cart, itemById, discounts, coffeeDiscountId, foodDiscountId]);

  const lastPaidRef = useRef<CustomerDisplay["paid"]>(null);
  const lastPaidNameRef = useRef<string | null>(null);
  const received =
    method === "cash" ? (priced.totalPaisa === 0 && tender.trim() === "" ? 0 : previewTender(tender)) : null;
  const cashGap = received == null ? null : received - priced.totalPaisa;

  useEffect(() => {
    const paidNow = paid
      ? {
          number: paid.number,
          totalPaisa: paid.totalPaisa,
          changePaisa: paid.changePaisa,
          method: paid.paymentMethod,
        }
      : null;
    if (paidNow) {
      lastPaidRef.current = paidNow;
      lastPaidNameRef.current = paid?.customerName ?? null;
    } else if (cart.length > 0) {
      lastPaidRef.current = null;
      lastPaidNameRef.current = null;
    }
    const shownPaid = cart.length > 0 ? null : (paidNow ?? lastPaidRef.current);
    const view: CustomerDisplay = {
      at: Date.now(),
      open: true,
      lines: priced.lines.map((line) => ({
        name: line.name,
        detail: line.serveLabel ?? null,
        qty: line.qty,
        amountPaisa: line.lineNetPaisa,
      })),
      totalPaisa: priced.totalPaisa,
      method,
      cashPaisa: shownPaid ? null : received,
      changePaisa: shownPaid ? null : cashGap != null && cashGap >= 0 ? cashGap : null,
      shortPaisa: shownPaid ? null : cashGap != null && cashGap < 0 ? -cashGap : null,
      customerName: shownPaid ? (paid?.customerName ?? lastPaidNameRef.current) : customerName.trim() || null,
      paid: shownPaid,
    };
    const send = () => publishCustomerDisplay({ ...view, at: Date.now() });
    const frame = window.requestAnimationFrame(send);
    const timer = window.setInterval(send, 2500);
    return () => {
      window.cancelAnimationFrame(frame);
      window.clearInterval(timer);
    };
  }, [priced, method, tender, paid, customerName, cart.length, received, cashGap]);

  useEffect(() => {
    return () => publishCustomerDisplay(idleCustomerDisplay());
  }, []);

  const count = cart.reduce((sum, line) => sum + line.qty, 0);
  const hasCoffee = priced.lines.some((line) => line.kind === "coffee");
  const hasFood = priced.lines.some((line) => line.kind === "food");

  function addFood(itemId: string) {
    setCart((current) => {
      const existing = current.find((line) => line.menuItemId === itemId && !line.serve);
      if (!existing) return [...current, { key: crypto.randomUUID(), menuItemId: itemId, qty: 1, serve: null }];
      return current.map((line) =>
        line.key === existing.key ? { ...line, qty: Math.min(50, line.qty + 1) } : line,
      );
    });
  }

  function saveServe(itemId: string, serve: Serve, editKey: string | null) {
    const ready = normalizeServe(serve);
    const signature = serveKey(ready);
    setCart((current) => {
      const editing = editKey ? current.find((line) => line.key === editKey) : undefined;
      const qty = editing?.qty ?? 1;
      const without = editKey ? current.filter((line) => line.key !== editKey) : current;
      const existing = without.find((line) => line.menuItemId === itemId && serveKey(line.serve) === signature);
      if (existing) {
        return without.map((line) =>
          line.key === existing.key ? { ...line, qty: Math.min(50, line.qty + qty) } : line,
        );
      }
      return [...without, { key: editKey ?? crypto.randomUUID(), menuItemId: itemId, qty, serve: ready }];
    });
    setServeFor(null);
  }

  function setQty(key: string, qty: number) {
    setCart((current) =>
      qty <= 0
        ? current.filter((line) => line.key !== key)
        : current.map((line) => (line.key === key ? { ...line, qty: Math.min(50, qty) } : line)),
    );
  }

  function resetTicket() {
    setCart([]);
    setCoffeeDiscountId(null);
    setFoodDiscountId(null);
    setTender("");
    setNote("");
    setCustomerName("");
    setHeldId(null);
    setMethod("cash");
  }

  function resume(ticket: HeldTicket) {
    setCart(
      ticket.lines.map((line) => {
        const item = items.find((candidate) => candidate.id === line.menuItemId);
        const serve =
          line.serve ?? (item?.kind === "coffee" ? defaultServe() : null);
        return { key: crypto.randomUUID(), menuItemId: line.menuItemId, qty: line.qty, serve };
      }),
    );
    setHeldId(ticket.id);
    setNote(ticket.note);
    setCustomerName(ticket.customerName);
    setCoffeeDiscountId(ticket.coffeeDiscountId);
    setFoodDiscountId(ticket.foodDiscountId);
    setSheetOpen(!window.matchMedia("(min-width: 1024px)").matches);
  }

  async function submit(action: "pay" | "hold") {
    if (action === "pay" && method === "cash" && (received == null || cashGap == null || cashGap < 0)) {
      toast.error("Enter enough cash before taking the ticket.");
      return;
    }
    setPending(true);
    try {
      if (action === "hold") {
        const saved = await postJson<{ id: string }>("/api/orders", {
          action: "hold",
          lines: cart.map((line) => ({ menuItemId: line.menuItemId, qty: line.qty, serve: line.serve })),
          coffeeDiscountId,
          foodDiscountId,
          note,
          customerName,
          heldId,
        });
        setHeldTickets((current) => [
          ...current.filter((ticket) => ticket.id !== saved.id),
          {
            id: saved.id,
            createdAt: new Date().toISOString(),
            lines: cart.map((line) => ({ menuItemId: line.menuItemId, qty: line.qty, serve: line.serve })),
            note,
            customerName,
            coffeeDiscountId,
            foodDiscountId,
          },
        ]);
        resetTicket();
        setSheetOpen(false);
        toast.success(heldId ? "Held ticket updated." : "Ticket held.");
        return;
      }
      const slipLines = priced.lines.map((line) => ({
        name: line.name,
        qty: line.qty,
        lineNetPaisa: line.lineNetPaisa,
        serveLabel: line.serveLabel ?? null,
      }));
      const result = await postJson<{
        number: number;
        totalPaisa: number;
        changePaisa: number | null;
        paymentMethod: "cash" | "card";
      }>("/api/orders", {
        lines: cart.map((line) => ({ menuItemId: line.menuItemId, qty: line.qty, serve: line.serve })),
        coffeeDiscountId,
        foodDiscountId,
        paymentMethod: method,
        tendered: tender,
        note,
        customerName,
        heldId,
      });
      setPaid({
        ...result,
        lines: slipLines,
        customerName: customerName.trim() || null,
        tenderedPaisa: method === "cash" ? received : null,
        subtotalPaisa: priced.subtotalPaisa,
        coffeeDiscountPaisa: priced.coffeeDiscountPaisa,
        foodDiscountPaisa: priced.foodDiscountPaisa,
        coffeeDiscountLabel: discounts.find((rule) => rule.id === coffeeDiscountId)?.name ?? null,
        foodDiscountLabel: discounts.find((rule) => rule.id === foodDiscountId)?.name ?? null,
        note: note.trim() || null,
        when: formatWhen(new Date()),
      });
      const paidHeld = heldId;
      if (paidHeld) setHeldTickets((current) => current.filter((ticket) => ticket.id !== paidHeld));
      resetTicket();
      setSheetOpen(false);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "The ticket did not go through.");
    } finally {
      setPending(false);
    }
  }

  const serveTarget = serveFor ? (itemById.get(serveFor.itemId) ?? null) : null;
  const serveDraft = serveFor?.key ? (cart.find((line) => line.key === serveFor.key)?.serve ?? null) : null;

  return (
    <div className="grid min-w-0 gap-4 lg:h-full lg:min-h-0 lg:grid-cols-[minmax(0,1fr)_22rem] lg:overflow-hidden">
      <section className="flex min-w-0 flex-col gap-4 lg:min-h-0 lg:overflow-y-auto lg:overscroll-contain lg:pr-1">
        {heldTickets.length > 0 ? (
          <div className="flex shrink-0 gap-2 overflow-x-auto">
            {heldTickets.map((ticketHeld) => (
              <button
                key={ticketHeld.id}
                type="button"
                onClick={() => resume(ticketHeld)}
                className={`rounded-full border px-3 py-1.5 text-sm whitespace-nowrap ${
                  heldId === ticketHeld.id ? "border-primary bg-primary text-primary-foreground" : "bg-card"
                }`}
              >
                Held · {ticketHeld.customerName || `${ticketHeld.lines.reduce((sum, line) => sum + line.qty, 0)} items`}
              </button>
            ))}
          </div>
        ) : null}

        <div className="flex min-w-0 shrink-0 items-center gap-2">
          <Input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search the menu"
            aria-label="Search the menu"
            className="h-11 w-auto min-w-0 flex-1"
            autoComplete="off"
          />
          {query ? (
            <Button type="button" variant="outline" className="h-11" onClick={() => setQuery("")}>
              Clear
            </Button>
          ) : null}
        </div>

        <div className="flex min-w-0 shrink-0 gap-2 overflow-x-auto">
          <FilterButton active={categoryId === "all"} onClick={() => setCategoryId("all")}>
            All
          </FilterButton>
          {categories.map((category) => (
            <FilterButton
              key={category.id}
              active={categoryId === category.id}
              onClick={() => setCategoryId(category.id)}
            >
              {category.name}
            </FilterButton>
          ))}
        </div>

        {visible.length === 0 ? (
          <p className="rounded-2xl border border-dashed px-4 py-10 text-center text-muted-foreground">
            {needle ? "No item matches that search." : "Nothing is on this part of the menu. An owner can add it from Menu."}
          </p>
        ) : (
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {visible.map((item) => {
              const qty = qtyByItem.get(item.id) ?? 0;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() =>
                    item.kind === "coffee"
                      ? setServeFor({ itemId: item.id, key: null })
                      : addFood(item.id)
                  }
                  className="rounded-2xl border bg-card px-3 py-4 text-left hover:border-primary"
                >
                  <div className="flex items-center justify-between text-[11px] tracking-wide text-muted-foreground uppercase">
                    <span>{needle ? item.categoryName : item.kind === "coffee" ? "Hot or iced" : "Food"}</span>
                    {qty > 0 ? <span className="text-primary">{qty}</span> : null}
                  </div>
                  <div className="mt-1 min-h-10 font-medium">{item.name}</div>
                  <div className="num mt-3 font-display text-2xl">{formatPkr(item.pricePaisa)}</div>
                </button>
              );
            })}
          </div>
        )}
      </section>

      <aside className="hidden lg:block lg:min-h-0 lg:overflow-y-auto lg:overscroll-contain">
        <Ticket
          ids="desk"
          priced={priced}
          discounts={discounts}
          coffeeDiscountId={coffeeDiscountId}
          foodDiscountId={foodDiscountId}
          hasCoffee={hasCoffee}
          hasFood={hasFood}
          method={method}
          tender={tender}
          note={note}
          customerName={customerName}
          pending={pending}
          cashCovered={method !== "cash" || (received != null && cashGap != null && cashGap >= 0)}
          onQty={setQty}
          onCoffee={setCoffeeDiscountId}
          onFood={setFoodDiscountId}
          onMethod={setMethod}
          onTender={setTender}
          onNote={setNote}
          onCustomerName={setCustomerName}
          onPay={() => submit("pay")}
          onHold={() => submit("hold")}
          holdLabel={heldId ? "Save changes" : "Hold"}
          editingHeld={heldId != null}
          onEdit={(key) => {
            const line = cart.find((entry) => entry.key === key);
            if (line) setServeFor({ itemId: line.menuItemId, key });
          }}
        />
      </aside>

      <div className="no-print sticky bottom-3 z-30 lg:hidden">
        <Button className="h-12 w-full text-base" onClick={() => setSheetOpen(true)}>
          Ticket · {count} · {formatPkr(priced.totalPaisa)}
        </Button>
      </div>

      <Sheet open={sheetOpen} onOpenChange={setSheetOpen}>
        <SheetContent
          side="bottom"
          className="max-h-[88vh] overflow-auto rounded-t-3xl bg-[oklch(0.96_0.016_90)] p-0 text-[oklch(0.24_0.02_55)] [&_[data-slot=sheet-close]]:bg-black/10 [&_[data-slot=sheet-close]]:text-[oklch(0.24_0.02_55)]"
        >
          <SheetHeader className="sr-only">
            <SheetTitle>Ticket</SheetTitle>
          </SheetHeader>
          <button
            type="button"
            className="mx-4 mt-3 rounded-full border border-black/20 px-3 py-1.5 text-sm"
            onClick={() => setSheetOpen(false)}
          >
            Back to menu
          </button>
          {sheetOpen ? (
            <Ticket
              ids="sheet"
              priced={priced}
              discounts={discounts}
              coffeeDiscountId={coffeeDiscountId}
              foodDiscountId={foodDiscountId}
              hasCoffee={hasCoffee}
              hasFood={hasFood}
              method={method}
              tender={tender}
              note={note}
              customerName={customerName}
              pending={pending}
              cashCovered={method !== "cash" || (received != null && cashGap != null && cashGap >= 0)}
              onQty={setQty}
              onCoffee={setCoffeeDiscountId}
              onFood={setFoodDiscountId}
              onMethod={setMethod}
              onTender={setTender}
              onNote={setNote}
              onCustomerName={setCustomerName}
              onPay={() => submit("pay")}
              onHold={() => submit("hold")}
              holdLabel={heldId ? "Save changes" : "Hold"}
              editingHeld={heldId != null}
              onEdit={(key) => {
                const line = cart.find((entry) => entry.key === key);
                if (line) setServeFor({ itemId: line.menuItemId, key });
              }}
            />
          ) : null}
        </SheetContent>
      </Sheet>

      <Dialog open={!!paid} onOpenChange={(open) => !open && setPaid(null)}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-sm">
          <DialogHeader>
            <DialogTitle className="font-display text-4xl">{paid ? ticketNo(paid.number) : ""}</DialogTitle>
            <DialogDescription>
              {paid?.customerName ? `Call ${paid.customerName}. They pick up at the counter.` : "Call the number. They pick up at the counter."}
            </DialogDescription>
          </DialogHeader>
          {paid ? (
            <Receipt
              className="receipt-preview"
              number={paid.number}
              customerName={paid.customerName}
              when={paid.when}
              lines={paid.lines}
              subtotalPaisa={paid.subtotalPaisa}
              coffeeDiscountPaisa={paid.coffeeDiscountPaisa}
              foodDiscountPaisa={paid.foodDiscountPaisa}
              coffeeDiscountLabel={paid.coffeeDiscountLabel}
              foodDiscountLabel={paid.foodDiscountLabel}
              totalPaisa={paid.totalPaisa}
              paymentMethod={paid.paymentMethod}
              tenderedPaisa={paid.tenderedPaisa}
              changePaisa={paid.changePaisa}
              note={paid.note}
            />
          ) : null}
          <div className="no-print flex gap-2">
            <Button type="button" variant="outline" className="h-10" onClick={() => window.print()}>
              Print receipt
            </Button>
            <Button className="h-10 flex-1" onClick={() => setPaid(null)}>
              New ticket
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {serveTarget ? (
        <ServePicker
          name={serveTarget.name}
          pricePaisa={serveTarget.pricePaisa}
          initial={serveDraft ?? defaultServe()}
          confirm={serveFor?.key ? "Update" : "Add"}
          onClose={() => setServeFor(null)}
          onSave={(serve) => saveServe(serveTarget.id, serve, serveFor?.key ?? null)}
        />
      ) : null}
    </div>
  );
}

function discountSpec(discounts: PosDiscount[], id: string | null): DiscountSpec {
  const rule = discounts.find((discount) => discount.id === id);
  if (!rule) return null;
  return { mode: rule.mode, percentBp: rule.percentBp, amountPaisa: rule.amountPaisa };
}

function FilterButton({
  active,
  children,
  onClick,
}: {
  active: boolean;
  children: React.ReactNode;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`rounded-full px-3 py-1.5 text-sm whitespace-nowrap ${
        active ? "bg-primary text-primary-foreground" : "border bg-card"
      }`}
    >
      {children}
    </button>
  );
}

function Ticket({
  ids,
  priced,
  discounts,
  coffeeDiscountId,
  foodDiscountId,
  hasCoffee,
  hasFood,
  method,
  tender,
  note,
  customerName,
  pending,
  cashCovered,
  onQty,
  onCoffee,
  onFood,
  onMethod,
  onTender,
  onNote,
  onCustomerName,
  onPay,
  onHold,
  holdLabel,
  editingHeld,
  onEdit,
}: {
  ids: string;
  priced: ReturnType<typeof priceCart>;
  discounts: PosDiscount[];
  coffeeDiscountId: string | null;
  foodDiscountId: string | null;
  hasCoffee: boolean;
  hasFood: boolean;
  method: "cash" | "card";
  tender: string;
  note: string;
  customerName: string;
  pending: boolean;
  cashCovered: boolean;
  onQty: (id: string, qty: number) => void;
  onCoffee: (id: string | null) => void;
  onFood: (id: string | null) => void;
  onMethod: (method: "cash" | "card") => void;
  onTender: (value: string) => void;
  onNote: (value: string) => void;
  onCustomerName: (value: string) => void;
  onPay: () => void;
  onHold: () => void;
  holdLabel: string;
  editingHeld: boolean;
  onEdit: (key: string) => void;
}) {
  return (
    <div className="ticket rounded-3xl p-4 shadow-2xl">
      <p className="text-xs tracking-[0.18em] uppercase">Ticket</p>
      {editingHeld ? (
        <p className="quiet mt-1 text-sm">Editing the held ticket. Save changes keeps this same ticket until it is paid.</p>
      ) : null}
      {priced.lines.length === 0 ? (
        <p className="quiet py-8 text-sm">Tap a drink, then choose hot or iced. Food goes straight onto the ticket.</p>
      ) : (
        <ul className="mt-3 divide-y divide-black/10">
          {priced.lines.map((line) => (
            <li key={line.lineKey ?? line.menuItemId} className="flex items-center gap-2 py-2">
              <div className="min-w-0 flex-1">
                <p className="truncate font-medium">{line.name}</p>
                {line.serveLabel ? <p className="quiet text-xs">{line.serveLabel}</p> : null}
                <p className="quiet num text-xs">
                  {formatPkr(line.unitPricePaisa)}
                  {line.discountPaisa > 0 ? ` · less ${formatPkr(line.discountPaisa)}` : ""}
                </p>
                {line.serveLabel ? (
                  <button
                    type="button"
                    className="text-xs underline"
                    onClick={() => onEdit(line.lineKey ?? line.menuItemId)}
                  >
                    Change
                  </button>
                ) : null}
              </div>
              <div className="flex items-center gap-1">
                <button type="button" className="size-8 rounded-full border" onClick={() => onQty(line.lineKey ?? line.menuItemId, line.qty - 1)} aria-label={`Remove one ${line.name}`}>
                  −
                </button>
                <span className="num w-5 text-center">{line.qty}</span>
                <button type="button" className="size-8 rounded-full border" onClick={() => onQty(line.lineKey ?? line.menuItemId, line.qty + 1)} aria-label={`Add one ${line.name}`}>
                  +
                </button>
              </div>
              <p className="num w-20 text-right font-medium">{formatPkr(line.lineNetPaisa)}</p>
            </li>
          ))}
        </ul>
      )}

      <DiscountRow
        label="Coffee discount"
        rules={discounts.filter((rule) => rule.kind === "coffee")}
        selected={coffeeDiscountId}
        disabled={!hasCoffee}
        onSelect={onCoffee}
      />
      <DiscountRow
        label="Food discount"
        rules={discounts.filter((rule) => rule.kind === "food")}
        selected={foodDiscountId}
        disabled={!hasFood}
        onSelect={onFood}
      />

      <dl className="mt-3 grid gap-1 text-sm">
        <div className="flex justify-between">
          <dt className="quiet">Subtotal</dt>
          <dd className="num">{formatPkr(priced.subtotalPaisa)}</dd>
        </div>
        <div className="flex justify-between">
          <dt className="quiet">Coffee discount</dt>
          <dd className="num">{formatPkr(priced.coffeeDiscountPaisa)}</dd>
        </div>
        <div className="flex justify-between">
          <dt className="quiet">Food discount</dt>
          <dd className="num">{formatPkr(priced.foodDiscountPaisa)}</dd>
        </div>
        <div className="mt-1 flex justify-between font-display text-3xl">
          <dt>Due</dt>
          <dd className="num">{formatPkr(priced.totalPaisa)}</dd>
        </div>
      </dl>

      <div className="mt-3 grid grid-cols-2 gap-2">
        <button type="button" onClick={() => onMethod("cash")} className={`rounded-xl border px-3 py-2 text-sm ${method === "cash" ? "bg-[oklch(0.24_0.02_55)] text-[oklch(0.96_0.02_90)]" : ""}`}>
          Cash
        </button>
        <button type="button" onClick={() => onMethod("card")} className={`rounded-xl border px-3 py-2 text-sm ${method === "card" ? "bg-[oklch(0.24_0.02_55)] text-[oklch(0.96_0.02_90)]" : ""}`}>
          Card
        </button>
      </div>
      {method === "cash" ? (
        <div className="mt-3 grid gap-2">
          <Label htmlFor={`${ids}-tender`} className="quiet">
            Cash received
          </Label>
          <Input
            id={`${ids}-tender`}
            inputMode="decimal"
            value={tender}
            onChange={(event) => onTender(event.target.value)}
            className="border-black/25 bg-white text-[oklch(0.22_0.02_55)] placeholder:text-[oklch(0.48_0.02_55)]"
          />
          <ChangeDue tender={tender} duePaisa={priced.totalPaisa} />
          <div className="flex flex-wrap gap-1">
            {[500, 1000, 2000, 5000].map((rupees) => (
              <button key={rupees} type="button" className="rounded-full border px-2 py-1 text-xs" onClick={() => onTender(String(rupees))}>
                {rupees}
              </button>
            ))}
            <button
              type="button"
              className="rounded-full border px-2 py-1 text-xs"
              onClick={() => onTender((priced.totalPaisa / 100).toFixed(priced.totalPaisa % 100 === 0 ? 0 : 2))}
            >
              Exact
            </button>
          </div>
        </div>
      ) : null}
      <Label htmlFor={`${ids}-customer-name`} className="quiet mt-3">
        Customer name
      </Label>
      <Input
        id={`${ids}-customer-name`}
        value={customerName}
        maxLength={40}
        onChange={(event) => onCustomerName(event.target.value)}
        className="mt-1 border-black/25 bg-white text-[oklch(0.22_0.02_55)] placeholder:text-[oklch(0.48_0.02_55)]"
        placeholder="Optional"
        autoComplete="off"
      />
      <Label htmlFor={`${ids}-note`} className="quiet mt-3">
        Note
      </Label>
      <Input
        id={`${ids}-note`}
        value={note}
        onChange={(event) => onNote(event.target.value)}
        className="mt-1 border-black/25 bg-white text-[oklch(0.22_0.02_55)] placeholder:text-[oklch(0.48_0.02_55)]"
        placeholder="Optional"
      />
      <div className="mt-4 grid grid-cols-[1fr_2fr] gap-2">
        <Button type="button" variant="outline" className="h-11" disabled={pending || priced.lines.length === 0} onClick={onHold}>
          {holdLabel}
        </Button>
        <Button
          type="button"
          className="h-11"
          disabled={pending || priced.lines.length === 0 || !cashCovered}
          onClick={onPay}
        >
          {pending ? "Saving…" : "Take payment"}
        </Button>
      </div>
    </div>
  );
}

function ChangeDue({ tender, duePaisa }: { tender: string; duePaisa: number }) {
  const received = duePaisa === 0 && tender.trim() === "" ? 0 : previewTender(tender);
  const change = received == null ? null : received - duePaisa;
  const give = change == null ? null : Math.max(0, change);
  return (
    <div aria-live="polite">
      <div className="flex items-baseline justify-between gap-3">
        <p className="text-sm">Change to give</p>
        <p className="num font-display text-3xl">{give == null ? "—" : formatPkr(give)}</p>
      </div>
      {change != null && change < 0 ? (
        <p className="text-sm">Short {formatPkr(-change)}. No change until the cash covers the ticket.</p>
      ) : null}
    </div>
  );
}

function chipClass(selected: boolean, disabled: boolean) {
  if (disabled) {
    return "cursor-not-allowed rounded-full border border-black/10 bg-transparent px-2 py-1 text-xs text-[oklch(0.62_0.015_55)] opacity-50";
  }
  if (selected) {
    return "rounded-full border border-[oklch(0.24_0.02_55)] bg-[oklch(0.24_0.02_55)] px-2 py-1 text-xs text-[oklch(0.96_0.02_90)]";
  }
  return "rounded-full border border-black/30 bg-white px-2 py-1 text-xs text-[oklch(0.28_0.02_55)]";
}

function DiscountRow({
  label,
  rules,
  selected,
  disabled,
  onSelect,
}: {
  label: string;
  rules: PosDiscount[];
  selected: string | null;
  disabled: boolean;
  onSelect: (id: string | null) => void;
}) {
  return (
    <div className="mt-3">
      <p className="quiet text-xs">{label}</p>
      <div className="mt-1 flex flex-wrap gap-1">
        <button type="button" disabled={disabled} onClick={() => onSelect(null)} className={chipClass(selected === null, disabled)}>
          None
        </button>
        {rules.map((rule) => (
          <button
            key={rule.id}
            type="button"
            disabled={disabled}
            onClick={() => onSelect(rule.id)}
            className={chipClass(selected === rule.id, disabled)}
          >
            {rule.name}
          </button>
        ))}
      </div>
    </div>
  );
}
