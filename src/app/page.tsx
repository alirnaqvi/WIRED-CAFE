import { redirect } from "next/navigation";
import { Suspense } from "react";
import { currentUser, userCount } from "@/lib/auth";
import { live } from "@/lib/time";

export default function Home() {
  return (
    <Suspense fallback={<p className="p-8 text-muted-foreground">Opening the register…</p>}>
      <Gate />
    </Suspense>
  );
}

async function Gate() {
  await live();
  if ((await userCount()) === 0) redirect("/setup");
  const user = await currentUser();
  if (!user) redirect("/login");
  redirect(user.role === "cashier" ? "/counter" : "/today");
  return null;
}
