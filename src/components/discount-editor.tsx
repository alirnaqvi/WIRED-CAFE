"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { postJson } from "@/lib/client";
import { formatPkr } from "@/lib/money";

type Rule = {
  id: string;
  name: string;
  kind: "coffee" | "food";
  mode: "percent" | "fixed";
  percentBp: number | null;
  amountPaisa: number | null;
  active: boolean;
};

export function DiscountEditor({ rules }: { rules: Rule[] }) {
  return (
    <div className="grid gap-4">
      <p className="max-w-xl text-sm text-muted-foreground">
        A ticket can take one coffee discount and one food discount at the same time. They never
        cross. Complimentary coffee and Complimentary food are 100% off for family, friends, and tasting. The ticket is still
        saved, stock still moves, and a food vendor is still paid the purchase price. The sample
        10% rules are on so the counter can be tried; turn them off if you do not want them.
      </p>
      {rules.map((rule) => (
        <RuleForm key={rule.id} rule={rule} />
      ))}
      <RuleForm
        rule={{
          id: "",
          name: "",
          kind: "coffee",
          mode: "percent",
          percentBp: 1000,
          amountPaisa: null,
          active: true,
        }}
        fresh
      />
    </div>
  );
}

function RuleForm({ rule, fresh = false }: { rule: Rule; fresh?: boolean }) {
  const router = useRouter();
  const [name, setName] = useState(rule.name);
  const [kind, setKind] = useState(rule.kind);
  const [mode, setMode] = useState(rule.mode);
  const [percent, setPercent] = useState(rule.percentBp != null ? String(rule.percentBp / 100) : "10");
  const [amount, setAmount] = useState(rule.amountPaisa != null ? String(rule.amountPaisa / 100) : "");
  const [active, setActive] = useState(rule.active);
  const [pending, setPending] = useState(false);

  return (
    <form
      className="grid gap-3 rounded-2xl border bg-card p-4 sm:grid-cols-2"
      onSubmit={async (event) => {
        event.preventDefault();
        setPending(true);
        try {
          await postJson("/api/discounts", {
            id: rule.id || undefined,
            name,
            kind,
            mode,
            percent,
            amount,
            active,
          });
          toast.success("Discount saved.");
          router.refresh();
        } catch (error) {
          toast.error(error instanceof Error ? error.message : "Could not save the discount.");
        } finally {
          setPending(false);
        }
      }}
    >
      <div className="grid gap-1.5 sm:col-span-2">
        <Label htmlFor={`${rule.id}-name`}>{fresh ? "New discount" : rule.name}</Label>
        <Input id={`${rule.id}-name`} value={name} onChange={(event) => setName(event.target.value)} required />
        {!fresh && rule.mode === "fixed" && rule.amountPaisa != null ? (
          <p className="text-xs text-muted-foreground">Currently {formatPkr(rule.amountPaisa)} off {rule.kind}.</p>
        ) : null}
      </div>
      <select className="select" value={kind} onChange={(event) => setKind(event.target.value as "coffee" | "food")} aria-label="Applies to">
        <option value="coffee">Coffee</option>
        <option value="food">Food</option>
      </select>
      <select className="select" value={mode} onChange={(event) => setMode(event.target.value as "percent" | "fixed")} aria-label="Discount type">
        <option value="percent">Percent</option>
        <option value="fixed">Fixed rupees</option>
      </select>
      {mode === "percent" ? (
        <Input inputMode="decimal" value={percent} onChange={(event) => setPercent(event.target.value)} aria-label="Percent" required />
      ) : (
        <Input inputMode="decimal" value={amount} onChange={(event) => setAmount(event.target.value)} aria-label="Rupees off" required />
      )}
      <div className="flex items-center justify-between gap-3">
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={active} onChange={(event) => setActive(event.target.checked)} />
          Available at the counter
        </label>
        <Button type="submit" disabled={pending}>
          {fresh ? "Add" : "Save"}
        </Button>
      </div>
    </form>
  );
}
