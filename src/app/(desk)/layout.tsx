import { Suspense } from "react";
import { Shell } from "@/components/shell";
import { requirePageUser } from "@/lib/auth";
import { lowCups } from "@/lib/stock";
import { formatTodayLabel, live } from "@/lib/time";

export default function DeskLayout({ children }: { children: React.ReactNode }) {
  return (
    <Suspense fallback={<p className="p-8 text-muted-foreground">Opening the register…</p>}>
      <Frame>{children}</Frame>
    </Suspense>
  );
}

async function Frame({ children }: { children: React.ReactNode }) {
  await live();
  const [user, cups] = await Promise.all([requirePageUser(), lowCups()]);
  return (
    <Shell
      user={{ name: user.name, role: user.role }}
      dayLabel={formatTodayLabel()}
      cups={cups.map((cup) => ({ name: cup.name, onHand: cup.onHand }))}
    >
      {children}
    </Shell>
  );
}
