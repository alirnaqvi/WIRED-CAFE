"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { postJson } from "@/lib/client";
import { PETTY_CATEGORIES } from "@/lib/constants";

export function PettyForm() {
  const router = useRouter();
  const [direction, setDirection] = useState<"in" | "out">("out");
  const [source, setSource] = useState<"box" | "drawer">("box");
  const [category, setCategory] = useState<string>(PETTY_CATEGORIES[0]);
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");
  const [pending, setPending] = useState(false);

  return (
    <form
      className="grid gap-3 rounded-2xl border bg-card p-4"
      onSubmit={async (event) => {
        event.preventDefault();
        setPending(true);
        try {
          await postJson("/api/petty", { direction, source, category, amount, note });
          setAmount("");
          setNote("");
          toast.success("Petty cash recorded.");
          router.refresh();
        } catch (error) {
          toast.error(error instanceof Error ? error.message : "Could not record that.");
        } finally {
          setPending(false);
        }
      }}
    >
      <div className="grid grid-cols-2 gap-2">
        <Choice pressed={direction === "out"} onClick={() => setDirection("out")}>
          Money out
        </Choice>
        <Choice pressed={direction === "in"} onClick={() => setDirection("in")}>
          Money in
        </Choice>
        <Choice pressed={source === "box"} onClick={() => setSource("box")}>
          Petty box
        </Choice>
        <Choice pressed={source === "drawer"} onClick={() => setSource("drawer")}>
          Sales drawer
        </Choice>
      </div>
      <div className="grid gap-1.5">
        <Label htmlFor="petty-category">Category</Label>
        <select
          id="petty-category"
          className="select"
          value={category}
          onChange={(event) => setCategory(event.target.value)}
        >
          {PETTY_CATEGORIES.map((item) => (
            <option key={item} value={item}>
              {item}
            </option>
          ))}
        </select>
      </div>
      <div className="grid gap-1.5">
        <Label htmlFor="petty-amount">Amount in rupees</Label>
        <Input
          id="petty-amount"
          inputMode="decimal"
          value={amount}
          onChange={(event) => setAmount(event.target.value)}
          required
        />
      </div>
      <div className="grid gap-1.5">
        <Label htmlFor="petty-note">What it was for</Label>
        <Input
          id="petty-note"
          value={note}
          onChange={(event) => setNote(event.target.value)}
          required
          minLength={3}
        />
      </div>
      <Button type="submit" disabled={pending} className="h-10">
        {pending ? "Saving…" : "Record"}
      </Button>
    </form>
  );
}

function Choice({
  pressed,
  children,
  onClick,
}: {
  pressed: boolean;
  children: React.ReactNode;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`rounded-xl border px-3 py-2 text-sm ${pressed ? "bg-primary text-primary-foreground" : "bg-background"}`}
      aria-pressed={pressed}
    >
      {children}
    </button>
  );
}
