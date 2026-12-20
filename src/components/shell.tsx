"use client";

import { useEffect } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { toast } from "sonner";
import { CustomerScreenLauncher } from "@/components/customer-screen-launcher";
import { WiredMark } from "@/components/wired-mark";
import { Button } from "@/components/ui/button";
import { postJson } from "@/lib/client";
import { openCustomerScreenOnHdmi } from "@/lib/customer-screen-launch";
import { roleLabel, type Role } from "@/lib/roles";

const LINKS: { href: string; label: string; roles: Role[] }[] = [
  { href: "/counter", label: "Counter", roles: ["developer", "superadmin", "cashier"] },
  { href: "/orders", label: "Tickets", roles: ["developer", "superadmin", "cashier"] },
  { href: "/petty", label: "Petty cash", roles: ["developer", "superadmin", "cashier"] },
  { href: "/today", label: "Today", roles: ["developer", "superadmin"] },
  { href: "/reports", label: "Reports", roles: ["developer", "superadmin"] },
  { href: "/splits", label: "Vendor deals", roles: ["developer", "superadmin"] },
  { href: "/menu", label: "Menu", roles: ["developer", "superadmin"] },
  { href: "/discounts", label: "Discounts", roles: ["developer", "superadmin"] },
  { href: "/stock", label: "Stock", roles: ["developer", "superadmin", "cashier"] },
  { href: "/staff", label: "People", roles: ["developer", "superadmin"] },
  { href: "/activity", label: "Activity", roles: ["developer"] },
];

export function Shell({
  user,
  dayLabel,
  cups,
  children,
}: {
  user: { name: string; role: Role };
  dayLabel: string;
  cups: { name: string; onHand: number }[];
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const links = LINKS.filter((link) => link.roles.includes(user.role));

  useEffect(() => {
    for (const link of LINKS) {
      if (link.roles.includes(user.role)) router.prefetch(link.href);
    }
  }, [router, user.role]);

  function openCustomerScreen() {
    void openCustomerScreenOnHdmi({ allowSingleScreen: true }).then((result) => {
      if (result === "blocked") {
        toast.error("Allow popups for this site, then press Customer screen again.");
      } else if (result === "opened-unplaced") {
        toast.message("Allow this site to see your screens, then press Customer screen again.");
      }
    });
  }

  async function logout() {
    await postJson("/api/logout", {});
    window.location.assign("/login");
  }

  return (
    <div className="flex h-dvh flex-col">
      <CustomerScreenLauncher />
      <header className="no-print z-40 shrink-0 border-b bg-background">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2 px-4 py-3">
          <Link href={user.role === "cashier" ? "/counter" : "/today"} className="leading-none" aria-label="WIRED">
            <WiredMark size="xs" tag={false} />
          </Link>
          <p className="hidden text-sm text-muted-foreground sm:block">{dayLabel} · Islamabad</p>
          <div className="ml-auto flex flex-wrap items-center justify-end gap-2 text-sm">
            <span className="hidden sm:inline">{user.name}</span>
            <span className="hidden rounded-full border px-2 py-0.5 text-xs text-muted-foreground sm:inline">
              {roleLabel(user.role)}
            </span>
            <Button variant="ghost" size="sm" onClick={openCustomerScreen}>
              Customer screen
            </Button>
            <Button variant="ghost" size="sm" onClick={logout}>
              Sign out
            </Button>
          </div>
        </div>
        <nav className="flex gap-1 overflow-x-auto px-3 pb-3">
          {links.map((link) => {
            const active = pathname === link.href || pathname.startsWith(`${link.href}/`);
            return (
              <Link
                key={link.href}
                href={link.href}
                className={`rounded-full px-3 py-1.5 text-sm whitespace-nowrap ${
                  active ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-muted"
                }`}
              >
                {link.label}
              </Link>
            );
          })}
        </nav>
        {cups.length > 0 ? (
          <p className="border-t border-primary/30 bg-primary/10 px-4 py-2 text-sm">
            Cup count is low:{" "}
            {cups.map((cup) => `${cup.name} ${cup.onHand}`).join(" · ")}
          </p>
        ) : null}
      </header>
      <main className="mx-auto flex min-h-0 w-full max-w-6xl flex-1 flex-col overflow-y-auto px-4 py-5">{children}</main>
    </div>
  );
}
