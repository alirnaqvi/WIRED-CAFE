export function SampleNote({ confirmed }: { confirmed: boolean }) {
  if (confirmed) return null;
  return (
    <p className="rounded-2xl border border-primary/40 bg-primary/10 px-4 py-3 text-sm">
      The vendor percentages on a new register are samples, so you can sell before the real deals
      are typed in. Change them under Vendor deals and confirm them before anyone is paid from a
      report. A paid ticket keeps the split from the moment it was sold.
    </p>
  );
}
