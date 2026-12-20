"use client";

import { useEffect, useState } from "react";
import { WiredMark } from "@/components/wired-mark";
import { formatPkr, ticketNo } from "@/lib/money";
import {
  isCustomerDisplayLive,
  readCustomerDisplay,
  subscribeCustomerDisplay,
  type CustomerDisplay,
} from "@/lib/customer-display";

export function CustomerScreen() {
  const [view, setView] = useState<CustomerDisplay | null>(null);
  const [now, setNow] = useState(0);

  useEffect(() => {
    const refresh = () => {
      setView(readCustomerDisplay());
      setNow(Date.now());
    };
    refresh();
    return subscribeCustomerDisplay(refresh);
  }, []);

  const live = isCustomerDisplayLive(view, now) ? view : null;
  const paid = live?.paid ?? null;
  const ordering = live && live.lines.length > 0 && !paid;

  return (
    <main className="customer-board">
      {ordering ? <TicketView view={live} /> : paid ? <PaidView paid={paid} name={live?.customerName ?? null} /> : <Welcome />}
    </main>
  );
}

function Welcome() {
  return (
    <section className="relative z-10 grid h-full place-items-center px-8 text-center">
      <div className="customer-blob customer-blob-a" aria-hidden />
      <div className="customer-blob customer-blob-b" aria-hidden />
      <div className="customer-blob customer-blob-c" aria-hidden />
      <div className="relative">
        <WiredMark size="lg" />
        <p className="mt-10 font-display text-[clamp(1.8rem,4vw,3.2rem)]">Your order shows here.</p>
        <p className="mt-3 text-[clamp(1.1rem,2vw,1.6rem)] opacity-70">Pay at the counter.</p>
      </div>
    </section>
  );
}

function TicketView({ view }: { view: CustomerDisplay }) {
  const hero = view.changePaisa != null ? "change" : view.shortPaisa != null ? "short" : "due";
  return (
    <section className="relative z-10 grid h-full min-h-0 grid-rows-[auto_minmax(0,1fr)_auto] px-6 py-5 sm:px-10">
      <header className="flex items-end justify-between gap-4 border-b border-current/15 pb-3">
        <WiredMark size="sm" />
        <div className="text-right">
          <p className="font-display text-[clamp(1.6rem,3vw,2.4rem)]">Your order</p>
          {view.customerName ? <p className="text-[clamp(1.15rem,2vw,1.7rem)] opacity-80">For {view.customerName}</p> : null}
        </div>
      </header>
      <ul className="min-h-0 divide-y divide-current/10 overflow-y-auto">
        {view.lines.map((line, index) => (
          <li key={`${line.name}-${line.detail ?? ""}-${index}`} className="flex items-start justify-between gap-6 py-3">
            <div className="min-w-0">
              <p className="text-[clamp(1.35rem,2.6vw,2.15rem)] leading-tight">
                <span className="num mr-3 opacity-70">{line.qty}</span>
                {line.name}
              </p>
              {line.detail ? <p className="mt-1 text-[clamp(1.1rem,1.8vw,1.45rem)] opacity-75">{line.detail}</p> : null}
            </div>
            <p className="num text-[clamp(1.35rem,2.4vw,2rem)]">{formatPkr(line.amountPaisa)}</p>
          </li>
        ))}
      </ul>
      <footer className="grid gap-3 border-t border-current/15 pt-4">
        <MoneyRow label="Due" amount={view.totalPaisa} hero={hero === "due"} />
        {view.method === "cash" && view.cashPaisa != null ? (
          <MoneyRow label="Cash" amount={view.cashPaisa} />
        ) : null}
        {view.changePaisa != null ? <MoneyRow label="Change" amount={view.changePaisa} hero={hero === "change"} /> : null}
        {view.shortPaisa != null ? <MoneyRow label="Still to pay" amount={view.shortPaisa} hero={hero === "short"} /> : null}
      </footer>
    </section>
  );
}

function MoneyRow({ label, amount, hero = false }: { label: string; amount: number; hero?: boolean }) {
  return (
    <div className={`flex items-baseline justify-between gap-4 ${hero ? "customer-hero" : ""}`}>
      <p className={hero ? "text-[clamp(1.2rem,2vw,1.6rem)]" : "text-xl opacity-70"}>{label}</p>
      <p className={`num font-display leading-none ${hero ? "text-[clamp(3.2rem,8vh,6.5rem)]" : "text-[clamp(1.8rem,4vh,2.8rem)]"}`}>
        {formatPkr(amount)}
      </p>
    </div>
  );
}

function PaidView({ paid, name }: { paid: NonNullable<CustomerDisplay["paid"]>; name: string | null }) {
  return (
    <section className="relative z-10 grid h-full place-items-center px-8 text-center">
      <div>
        <div className="flex justify-center">
          <WiredMark size="md" />
        </div>
        <p className="mt-8 text-[clamp(1.2rem,2vw,1.6rem)] tracking-[0.18em] uppercase">Your number</p>
        <h1 className="mt-3 font-display text-[clamp(6rem,18vw,12rem)] leading-none">{ticketNo(paid.number)}</h1>
        {name ? <p className="mt-3 font-display text-[clamp(1.6rem,3.4vw,2.6rem)]">For {name}</p> : null}
        <p className="mt-4 font-display text-[clamp(1.8rem,4vw,3rem)]">Pick up at the counter.</p>
        <p className="num mt-6 text-[clamp(1.4rem,2.5vw,2rem)] opacity-75">
          {paid.method === "card"
            ? `Paid by card · ${formatPkr(paid.totalPaisa)}`
            : `Change ${formatPkr(paid.changePaisa ?? 0)}`}
        </p>
      </div>
    </section>
  );
}
