"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { formatPkr } from "@/lib/money";
import {
  EXTRA_SHOT_PAISA,
  type Serve,
  normalizeServe,
  serveUpcharge,
} from "@/lib/serve";

export function ServePicker({
  name,
  pricePaisa,
  initial,
  onClose,
  onSave,
  confirm = "Add",
}: {
  name: string;
  pricePaisa: number;
  initial: Serve;
  onClose: () => void;
  onSave: (serve: Serve) => void;
  confirm?: string;
}) {
  const [serve, setServe] = useState<Serve>(normalizeServe(initial));
  const due = pricePaisa + serveUpcharge(serve);

  function patch(next: Partial<Serve>) {
    setServe((current) => normalizeServe({ ...current, ...next }));
  }

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="font-display text-3xl">{name}</DialogTitle>
          <DialogDescription>
            Hot coffee is an 8 oz cup. Iced coffee is a 12 oz cup, then cubed or blended. Sugar is
            written on the cup. An extra shot is {formatPkr(EXTRA_SHOT_PAISA)}.
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-4">
          <ChoiceRow label="Coffee">
            <Choice selected={serve.temperature === "hot"} onClick={() => patch({ temperature: "hot" })}>
              Hot
            </Choice>
            <Choice
              selected={serve.temperature === "iced"}
              onClick={() => patch({ temperature: "iced", ice: serve.ice ?? "cubed" })}
            >
              Iced
            </Choice>
          </ChoiceRow>
          {serve.temperature === "iced" ? (
            <ChoiceRow label="Ice">
              <Choice selected={serve.ice === "cubed"} onClick={() => patch({ ice: "cubed" })}>
                Cubed
              </Choice>
              <Choice selected={serve.ice === "blended"} onClick={() => patch({ ice: "blended" })}>
                Blended
              </Choice>
            </ChoiceRow>
          ) : null}
          <ChoiceRow label="Sugar">
            <Choice selected={serve.sugar === "regular"} onClick={() => patch({ sugar: "regular" })}>
              Regular
            </Choice>
            <Choice selected={serve.sugar === "less"} onClick={() => patch({ sugar: "less" })}>
              Less
            </Choice>
            <Choice selected={serve.sugar === "none"} onClick={() => patch({ sugar: "none" })}>
              None
            </Choice>
          </ChoiceRow>
          <ChoiceRow label="Shot">
            <Choice selected={!serve.extraShot} onClick={() => patch({ extraShot: false })}>
              One shot
            </Choice>
            <Choice selected={serve.extraShot} onClick={() => patch({ extraShot: true })}>
              Extra shot · +{formatPkr(EXTRA_SHOT_PAISA)}
            </Choice>
          </ChoiceRow>
          <Button type="button" className="h-11" onClick={() => onSave(normalizeServe(serve))}>
            {confirm} · {formatPkr(due)}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function ChoiceRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <fieldset className="grid gap-2">
      <legend className="text-xs tracking-wide text-muted-foreground uppercase">{label}</legend>
      <div className="flex flex-wrap gap-2">{children}</div>
    </fieldset>
  );
}

function Choice({
  selected,
  children,
  onClick,
}: {
  selected: boolean;
  children: React.ReactNode;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`rounded-full px-3 py-1.5 text-sm ${
        selected ? "bg-primary text-primary-foreground" : "border bg-card"
      }`}
    >
      {children}
    </button>
  );
}
