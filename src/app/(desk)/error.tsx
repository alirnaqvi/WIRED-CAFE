"use client";

import { Button } from "@/components/ui/button";

export default function DeskError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="grid gap-3 rounded-2xl border p-6">
      <h1 className="font-display text-3xl">This page did not load</h1>
      <p className="text-sm text-muted-foreground">{error.message || "Try it again."}</p>
      <Button className="w-fit" onClick={reset}>
        Try again
      </Button>
    </div>
  );
}
