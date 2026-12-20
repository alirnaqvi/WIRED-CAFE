import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { CustomerScreenLauncher } from "@/components/customer-screen-launcher";
import { LoginForm } from "@/components/login-form";
import { currentUser, userCount } from "@/lib/auth";
import { live } from "@/lib/time";

export default function LoginPage() {
  return (
    <Suspense fallback={<p className="p-8 text-muted-foreground">Opening the register…</p>}>
      <LoginBody />
    </Suspense>
  );
}

async function LoginBody() {
  await live();
  const [count, user] = await Promise.all([userCount(), currentUser()]);
  if (count === 0) redirect("/setup");
  if (user) redirect(user.role === "cashier" ? "/counter" : "/today");
  return (
    <div className="min-h-dvh">
      <CustomerScreenLauncher />
      <div className="grid min-h-dvh lg:grid-cols-2">
      <section className="flex flex-col justify-between border-b px-6 py-8 lg:border-r lg:border-b-0 lg:px-10 lg:py-12">
        <div>
          <p className="font-display text-5xl leading-none">WIRED</p>
          <p className="mt-2 text-xs tracking-[0.28em] text-primary">CAFE</p>
        </div>
        <div className="mt-10 max-w-md">
          <h1 className="font-display text-4xl leading-tight">
            Pay at the counter.
            <br />
            Pick up at the counter.
          </h1>
          <p className="mt-4 text-muted-foreground">
            One register for the drawer, the cups, coffee and food discounts, and what each
            vendor is owed.
          </p>
          <ul className="mt-6 grid gap-2 text-sm text-muted-foreground">
            <li>One ticket. Pay here, pick up here.</li>
            <li>Coffee discounts and food discounts stay apart.</li>
            <li>Each vendor’s share is calculated on the sale.</li>
            <li>One cup leaves the count for every coffee.</li>
          </ul>
        </div>
      </section>
      <section className="flex items-center px-6 py-10 lg:px-12">
        <div className="w-full max-w-sm">
          <LoginForm />
          <p className="mt-6 text-sm text-muted-foreground">
            First time on this register? The setup screen appears before any login exists.
          </p>
          <Link href="/" className="mt-2 inline-block text-sm text-primary">
            Back to the door
          </Link>
        </div>
      </section>
      </div>
    </div>
  );
}
