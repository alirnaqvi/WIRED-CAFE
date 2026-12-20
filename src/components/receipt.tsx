import { WiredMark } from "@/components/wired-mark";
import { formatPkr, ticketNo } from "@/lib/money";

export type ReceiptLine = {
  name: string;
  qty: number;
  lineNetPaisa: number;
  serveLabel: string | null;
};

export function Receipt({
  number,
  customerName,
  when,
  lines,
  subtotalPaisa,
  coffeeDiscountPaisa,
  foodDiscountPaisa,
  coffeeDiscountLabel,
  foodDiscountLabel,
  totalPaisa,
  paymentMethod,
  tenderedPaisa,
  changePaisa,
  note,
  voidReason,
  className = "",
}: {
  number: number | null;
  customerName: string | null;
  when: string | null;
  lines: ReceiptLine[];
  subtotalPaisa: number;
  coffeeDiscountPaisa: number;
  foodDiscountPaisa: number;
  coffeeDiscountLabel?: string | null;
  foodDiscountLabel?: string | null;
  totalPaisa: number;
  paymentMethod: string | null;
  tenderedPaisa: number | null;
  changePaisa: number | null;
  note?: string | null;
  voidReason?: string | null;
  className?: string;
}) {
  return (
    <article className={`receipt receipt-slip ${className}`}>
      <WiredMark size="md" />
      <p className="receipt-kicker">Pickup number</p>
      <p className="receipt-number">{number ? ticketNo(number) : "Held"}</p>
      {customerName ? <p className="receipt-for">For {customerName}</p> : null}
      {when ? <p className="receipt-when">{when} · Islamabad</p> : null}
      <ul className="receipt-lines">
        {lines.map((line, index) => (
          <li key={`${line.name}-${line.serveLabel ?? ""}-${index}`}>
            <span>
              <b>{line.qty}</b> {line.name}
              {line.serveLabel ? <small>{line.serveLabel}</small> : null}
            </span>
            <span>{formatPkr(line.lineNetPaisa)}</span>
          </li>
        ))}
      </ul>
      <dl className="receipt-sums">
        <div>
          <dt>Subtotal</dt>
          <dd>{formatPkr(subtotalPaisa)}</dd>
        </div>
        {coffeeDiscountPaisa > 0 ? (
          <div>
            <dt>{coffeeDiscountLabel ?? "Coffee discount"}</dt>
            <dd>−{formatPkr(coffeeDiscountPaisa)}</dd>
          </div>
        ) : null}
        {foodDiscountPaisa > 0 ? (
          <div>
            <dt>{foodDiscountLabel ?? "Food discount"}</dt>
            <dd>−{formatPkr(foodDiscountPaisa)}</dd>
          </div>
        ) : null}
        <div className="receipt-total">
          <dt>Total</dt>
          <dd>{formatPkr(totalPaisa)}</dd>
        </div>
        {totalPaisa === 0 && paymentMethod ? (
          <div>
            <dt>Paid</dt>
            <dd>Complimentary</dd>
          </div>
        ) : paymentMethod ? (
          <div>
            <dt>Paid</dt>
            <dd>{paymentMethod === "card" ? "Card" : "Cash"}</dd>
          </div>
        ) : null}
        {totalPaisa > 0 && tenderedPaisa != null ? (
          <div>
            <dt>Cash received</dt>
            <dd>{formatPkr(tenderedPaisa)}</dd>
          </div>
        ) : null}
        {totalPaisa > 0 && changePaisa != null ? (
          <div>
            <dt>Change</dt>
            <dd>{formatPkr(changePaisa)}</dd>
          </div>
        ) : null}
      </dl>
      {note ? <p className="receipt-note">{note}</p> : null}
      {voidReason ? <p className="receipt-void">Voided. {voidReason}</p> : null}
      <p className="receipt-close">Show this when we call your number.</p>
      <p className="receipt-thanks">See you soon.</p>
    </article>
  );
}
