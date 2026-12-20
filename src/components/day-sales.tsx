import { formatPkr, ticketNo } from "@/lib/money";
import type { DaySaleTicket } from "@/lib/reports";
import { formatDay, formatWhen } from "@/lib/time";

export function DaySalesSlip({
  from,
  to,
  tickets,
  heldOpen,
  paidCount,
  voidCount,
  netPaisa,
  cashPaisa,
  cardPaisa,
  complimentaryCount,
  voidPaisa,
}: {
  from: string;
  to: string;
  tickets: DaySaleTicket[];
  heldOpen: number;
  paidCount: number;
  voidCount: number;
  netPaisa: number;
  cashPaisa: number;
  cardPaisa: number;
  complimentaryCount: number;
  voidPaisa: number;
}) {
  const days = [...new Set(tickets.map((ticket) => ticket.businessDate))];
  return (
    <article className="day-sales">
      <p className="day-sales-brand">WIRED</p>
      <h1>Day sales</h1>
      <p className="day-sales-when">
        {formatDay(from)}
        {from === to ? "" : ` to ${formatDay(to)}`} · Islamabad
      </p>
      <dl className="day-sales-summary">
        <div>
          <dt>Paid tickets</dt>
          <dd>{paidCount}</dd>
        </div>
        <div>
          <dt>Cash</dt>
          <dd>{formatPkr(cashPaisa)}</dd>
        </div>
        <div>
          <dt>Card</dt>
          <dd>{formatPkr(cardPaisa)}</dd>
        </div>
        <div>
          <dt>Complimentary</dt>
          <dd>{complimentaryCount}</dd>
        </div>
        <div>
          <dt>Voided</dt>
          <dd>
            {voidCount}
            {voidCount > 0 ? ` · ${formatPkr(voidPaisa)}` : ""}
          </dd>
        </div>
        <div className="day-sales-net">
          <dt>Net sales</dt>
          <dd>{formatPkr(netPaisa)}</dd>
        </div>
      </dl>
      {heldOpen > 0 ? <p className="day-sales-held">{heldOpen} held tickets are not in these sales.</p> : null}
      {tickets.length === 0 ? <p className="day-sales-empty">No paid or voided tickets in this range.</p> : null}
      {days.map((day) => (
        <section key={day} className="day-sales-day">
          {from === to ? null : <h2>{formatDay(day)}</h2>}
          {tickets
            .filter((ticket) => ticket.businessDate === day)
            .map((ticket) => (
              <article key={ticket.id} className="day-sales-ticket">
                <header>
                  <b>{ticket.number ? ticketNo(ticket.number) : "Ticket"}</b>
                  <span>{ticket.paidAt ? formatWhen(ticket.paidAt) : "No time"}</span>
                </header>
                <p>Punched by {ticket.cashierName}</p>
                {ticket.customerName ? <p>For {ticket.customerName}</p> : null}
                {ticket.status === "void" ? <p className="day-sales-void">Voided. {ticket.voidReason}</p> : null}
                <ul>
                  {ticket.lines.map((line, index) => (
                    <li key={`${ticket.id}-${index}`}>
                      <span>
                        {line.qty} {line.name}
                        {line.serveLabel ? <small>{line.serveLabel}</small> : null}
                      </span>
                      <span>{formatPkr(line.lineNetPaisa)}</span>
                    </li>
                  ))}
                </ul>
                {ticket.coffeeDiscountPaisa > 0 ? <p>Coffee discount −{formatPkr(ticket.coffeeDiscountPaisa)}</p> : null}
                {ticket.foodDiscountPaisa > 0 ? <p>Food discount −{formatPkr(ticket.foodDiscountPaisa)}</p> : null}
                <p className="day-sales-total">
                  <span>{ticket.status === "void" ? "Voided total" : "Total"}</span>
                  <span>{formatPkr(ticket.totalPaisa)}</span>
                </p>
                <p>{paidLabel(ticket)}</p>
              </article>
            ))}
        </section>
      ))}
      <p className="day-sales-end">End of day sales · {formatPkr(netPaisa)}</p>
    </article>
  );
}

function paidLabel(ticket: DaySaleTicket) {
  if (ticket.status === "void") return "Not included in net sales";
  if (ticket.totalPaisa === 0) return "Complimentary";
  if (ticket.paymentMethod === "card") return "Paid by card";
  if (ticket.paymentMethod === "cash") return "Paid by cash";
  return "Paid";
}
