import { redirect } from "next/navigation";
import { Suspense } from "react";
import { CustomerScreenLauncher } from "@/components/customer-screen-launcher";
import { SetupForm } from "@/components/setup-form";
import { userCount } from "@/lib/auth";
import { live } from "@/lib/time";

export default function SetupPage() {
  return (
    <Suspense fallback={<p className="p-8 text-muted-foreground">Opening the register…</p>}>
      <SetupBody />
    </Suspense>
  );
}

async function SetupBody() {
  await live();
  if ((await userCount()) > 0) redirect("/login");
  return (
    <main className="mx-auto w-full max-w-4xl px-4 py-8 sm:px-6">
      <CustomerScreenLauncher />
      <p className="font-display text-3xl">
        WIRED <span className="text-sm tracking-[0.25em] text-primary">CAFE</span>
      </p>
      <div className="mt-6">
        <SetupForm />
      </div>
    </main>
  );
}
