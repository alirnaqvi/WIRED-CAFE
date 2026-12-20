"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { postJson } from "@/lib/client";

export function DiscardButton({ id }: { id: string }) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  return (
    <Button
      variant="outline"
      size="sm"
      disabled={pending}
      onClick={async () => {
        setPending(true);
        try {
          await postJson(`/api/orders/${id}`, { action: "discard" });
          toast.success("Held ticket discarded.");
          router.refresh();
        } catch (error) {
          toast.error(error instanceof Error ? error.message : "Could not discard that ticket.");
          setPending(false);
        }
      }}
    >
      Discard
    </Button>
  );
}

export function VoidForm({ id }: { id: string }) {
  const router = useRouter();
  const [reason, setReason] = useState("");
  const [pending, setPending] = useState(false);

  return (
    <form
      className="no-print grid gap-2 rounded-2xl border p-4"
      onSubmit={async (event) => {
        event.preventDefault();
        setPending(true);
        try {
          await postJson(`/api/orders/${id}`, { action: "void", reason });
          toast.success("Ticket voided. Stock was put back.");
          router.refresh();
        } catch (error) {
          toast.error(error instanceof Error ? error.message : "Could not void that ticket.");
          setPending(false);
        }
      }}
    >
      <Label htmlFor="void-reason">Void this paid ticket</Label>
      <Input
        id="void-reason"
        value={reason}
        onChange={(event) => setReason(event.target.value)}
        placeholder="Why it is being voided"
        required
        minLength={3}
      />
      <Button type="submit" variant="destructive" disabled={pending} className="w-fit">
        Void ticket
      </Button>
    </form>
  );
}

export function PrintButton({ label = "Print" }: { label?: string }) {
  return (
    <Button type="button" variant="outline" className="no-print" onClick={() => window.print()}>
      {label}
    </Button>
  );
}
