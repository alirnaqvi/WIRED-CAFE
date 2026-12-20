import { sql } from "@/lib/db";
import { asInt } from "@/lib/money";
import { HttpError } from "@/lib/http";
import { parseRange } from "@/lib/time";
import { cupReport } from "@/lib/stock";

export type SettlementRow = {
  vendorName: string;
  categoryName: string;
  itemName: string;
  vendorBp: number;
  ownerBp: number;
  qty: number;
  gross: number;
  discount: number;
  net: number;
  vendorShare: number;
  ownerShare: number;
};

function rowMoney(value: unknown) {
  return asInt(value);
}

function isCafeVendor(name: string) {
  const cleaned = name.trim().toLowerCase();
  return cleaned === "wired" || cleaned === "wired cafe" || cleaned === "owner";
}

export async function loadReport(fromInput: string | undefined, toInput: string | undefined) {
  let range: { from: string; to: string };
  try {
    range = parseRange(fromInput, toInput);
  } catch (error) {
    throw new HttpError(400, error instanceof Error ? error.message : "Pick a valid range.");
  }
  const { from, to } = range;
  const [settlement, totals, discounts, petty, cups] = await Promise.all([
    sql<{
      vendor_name: string;
      category_name: string;
      name: string;
      vendor_bp: number;
      owner_bp: number;
      qty: unknown;
      gross: unknown;
      discount: unknown;
      net: unknown;
      vendor_share: unknown;
      owner_share: unknown;
    }>(
      `select l.vendor_name, l.category_name, l.name, l.vendor_bp, l.owner_bp,
              sum(l.qty) as qty,
              sum(l.line_subtotal_paisa) as gross,
              sum(l.discount_paisa) as discount,
              sum(l.line_net_paisa) as net,
              sum(l.vendor_share_paisa) as vendor_share,
              sum(l.owner_share_paisa) as owner_share
       from order_lines l
       join orders o on o.id = l.order_id
       where o.status = 'paid' and o.business_date between $1::date and $2::date
       group by l.vendor_name, l.category_name, l.name, l.vendor_bp, l.owner_bp
       order by l.vendor_name, l.category_name, l.name`,
      [from, to],
    ),
    sql<{
      orders: unknown;
      gross: unknown;
      coffee_discount: unknown;
      food_discount: unknown;
      net: unknown;
      cash: unknown;
      card: unknown;
      voids: unknown;
      void_total: unknown;
      given_away: unknown;
    }>(
      `select
         count(*) filter (where status = 'paid') as orders,
         coalesce(sum(subtotal_paisa) filter (where status = 'paid'), 0) as gross,
         coalesce(sum(coffee_discount_paisa) filter (where status = 'paid'), 0) as coffee_discount,
         coalesce(sum(food_discount_paisa) filter (where status = 'paid'), 0) as food_discount,
         coalesce(sum(
           case when coffee_discount_label like 'Complimentary%' then coffee_discount_paisa else 0 end
           + case when food_discount_label like 'Complimentary%' then food_discount_paisa else 0 end
         ) filter (where status = 'paid'), 0) as given_away,
         coalesce(sum(total_paisa) filter (where status = 'paid'), 0) as net,
         coalesce(sum(total_paisa) filter (where status = 'paid' and payment_method = 'cash'), 0) as cash,
         coalesce(sum(total_paisa) filter (where status = 'paid' and payment_method = 'card'), 0) as card,
         count(*) filter (where status = 'void') as voids,
         coalesce(sum(total_paisa) filter (where status = 'void'), 0) as void_total
       from orders
       where business_date between $1::date and $2::date`,
      [from, to],
    ),
    sql<{ label: string; kind: string; amount: unknown; orders: unknown }>(
      `select label, kind, sum(amount) as amount, count(*) as orders from (
         select coffee_discount_label as label, 'coffee' as kind, coffee_discount_paisa as amount
         from orders
         where status = 'paid' and coffee_discount_paisa > 0
           and business_date between $1::date and $2::date
         union all
         select food_discount_label, 'food', food_discount_paisa
         from orders
         where status = 'paid' and food_discount_paisa > 0
           and business_date between $1::date and $2::date
       ) d
       group by label, kind
       order by kind, label`,
      [from, to],
    ),
    sql<{ category: string; direction: string; source: string; amount: unknown }>(
      `select category, direction, source, coalesce(sum(amount_paisa), 0) as amount
       from petty_cash
       where (created_at at time zone 'Asia/Karachi')::date between $1::date and $2::date
       group by category, direction, source
       order by category`,
      [from, to],
    ),
    cupReport(from, to),
  ]);
  const rows: SettlementRow[] = settlement.map((row) => ({
    vendorName: row.vendor_name,
    categoryName: row.category_name,
    itemName: row.name,
    vendorBp: row.vendor_bp,
    ownerBp: row.owner_bp,
    qty: rowMoney(row.qty),
    gross: rowMoney(row.gross),
    discount: rowMoney(row.discount),
    net: rowMoney(row.net),
    vendorShare: rowMoney(row.vendor_share),
    ownerShare: rowMoney(row.owner_share),
  }));

  const headline = totals[0];
  const parties = new Map<string, number>();
  let wired = 0;
  for (const row of rows) {
    wired += row.ownerShare;
    if (isCafeVendor(row.vendorName)) wired += row.vendorShare;
    else parties.set(row.vendorName, (parties.get(row.vendorName) ?? 0) + row.vendorShare);
  }
  return {
    from,
    to,
    rows,
    parties: [
      { name: "WIRED", paisa: wired },
      ...[...parties.entries()].map(([name, paisa]) => ({ name, paisa })),
    ],
    sales: {
      orders: rowMoney(headline?.orders),
      gross: rowMoney(headline?.gross),
      coffeeDiscount: rowMoney(headline?.coffee_discount),
      foodDiscount: rowMoney(headline?.food_discount),
      net: rowMoney(headline?.net),
      cash: rowMoney(headline?.cash),
      card: rowMoney(headline?.card),
      voids: rowMoney(headline?.voids),
      voidTotal: rowMoney(headline?.void_total),
      givenAway: rowMoney(headline?.given_away),
    },
    discounts: discounts.map((row) => ({
      label: row.label,
      kind: row.kind,
      amount: rowMoney(row.amount),
      orders: rowMoney(row.orders),
    })),
    petty: petty.map((row) => ({
      category: row.category,
      direction: row.direction,
      source: row.source,
      amount: rowMoney(row.amount),
    })),
    cups,
  };
}

export async function listOrders(day: string) {
  return sql<{
    id: string;
    number: number | null;
    status: string;
    total_paisa: number;
    payment_method: string | null;
    created_at: string | Date;
    paid_at: string | Date | null;
    cashier_name: string;
    customer_name: string | null;
    coffee_discount_paisa: number;
    food_discount_paisa: number;
  }>(
    `select o.id, o.number, o.status, o.total_paisa, o.payment_method, o.created_at, o.paid_at,
            u.name as cashier_name, o.customer_name, o.coffee_discount_paisa, o.food_discount_paisa
     from orders o
     join users u on u.id = o.cashier_id
     where o.business_date = $1::date
     order by o.created_at desc
     limit 200`,
    [day],
  );
}

export async function getOrder(id: string) {
  const [orders, lines] = await Promise.all([
    sql<{
      id: string;
      number: number | null;
      status: string;
      business_date: string | Date;
      subtotal_paisa: number;
      coffee_discount_paisa: number;
      food_discount_paisa: number;
      total_paisa: number;
      payment_method: string | null;
      tendered_paisa: number | null;
      change_paisa: number | null;
      coffee_discount_label: string | null;
      food_discount_label: string | null;
      note: string | null;
      customer_name: string | null;
      paid_at: string | Date | null;
      void_reason: string | null;
      cashier_name: string;
    }>(
      `select o.id, o.number, o.status, o.business_date::text as business_date,
              o.subtotal_paisa, o.coffee_discount_paisa, o.food_discount_paisa, o.total_paisa,
              o.payment_method, o.tendered_paisa, o.change_paisa,
              o.coffee_discount_label, o.food_discount_label, o.note, o.customer_name, o.paid_at, o.void_reason,
              u.name as cashier_name
       from orders o
       join users u on u.id = o.cashier_id
       where o.id = $1`,
      [id],
    ),
    sql<{
      id: string;
      name: string;
      qty: number;
      unit_price_paisa: number;
      line_subtotal_paisa: number;
      discount_paisa: number;
      line_net_paisa: number;
      vendor_name: string;
      vendor_share_paisa: number;
      owner_share_paisa: number;
      kind: string;
      serve_label: string | null;
    }>(
      `select id, name, qty, unit_price_paisa, line_subtotal_paisa, discount_paisa, line_net_paisa,
              vendor_name, vendor_share_paisa, owner_share_paisa, kind, serve_label
       from order_lines where order_id = $1 order by name`,
      [id],
    ),
  ]);
  const order = orders[0];
  if (!order) return null;
  return { order, lines };
}

export type DaySaleLine = {
  name: string;
  qty: number;
  lineNetPaisa: number;
  serveLabel: string | null;
};

export type DaySaleTicket = {
  id: string;
  number: number | null;
  status: "paid" | "void";
  businessDate: string;
  cashierName: string;
  customerName: string | null;
  paidAt: string | Date | null;
  paymentMethod: string | null;
  subtotalPaisa: number;
  coffeeDiscountPaisa: number;
  foodDiscountPaisa: number;
  totalPaisa: number;
  voidReason: string | null;
  lines: DaySaleLine[];
};

export async function loadDaySales(fromInput: string | undefined, toInput: string | undefined) {
  const { from, to } = parseRange(fromInput, toInput);
  const [rows, held] = await Promise.all([
    sql<{
      id: string;
      number: number | null;
      status: "paid" | "void";
      business_date: string;
      cashier_name: string;
      customer_name: string | null;
      paid_at: string | Date | null;
      payment_method: string | null;
      subtotal_paisa: number;
      coffee_discount_paisa: number;
      food_discount_paisa: number;
      total_paisa: number;
      void_reason: string | null;
      line_name: string | null;
      qty: number | null;
      line_net_paisa: number | null;
      serve_label: string | null;
    }>(
      `select o.id, o.number, o.status, o.business_date::text as business_date,
              u.name as cashier_name, o.customer_name, o.paid_at, o.payment_method,
              o.subtotal_paisa, o.coffee_discount_paisa, o.food_discount_paisa, o.total_paisa, o.void_reason,
              l.name as line_name, l.qty, l.line_net_paisa, l.serve_label
       from orders o
       join users u on u.id = o.cashier_id
       left join order_lines l on l.order_id = o.id
       where o.business_date >= $1::date
         and o.business_date <= $2::date
         and o.status in ('paid', 'void')
       order by o.business_date, o.paid_at nulls last, o.number nulls last, l.name`,
      [from, to],
    ),
    sql<{ count: number }>(
      `select count(*)::int as count
       from orders
       where business_date >= $1::date
         and business_date <= $2::date
         and status = 'held'`,
      [from, to],
    ),
  ]);

  const tickets: DaySaleTicket[] = [];
  const byId = new Map<string, DaySaleTicket>();
  for (const row of rows) {
    let ticket = byId.get(row.id);
    if (!ticket) {
      ticket = {
        id: row.id,
        number: row.number,
        status: row.status,
        businessDate: row.business_date,
        cashierName: row.cashier_name,
        customerName: row.customer_name,
        paidAt: row.paid_at,
        paymentMethod: row.payment_method,
        subtotalPaisa: asInt(row.subtotal_paisa),
        coffeeDiscountPaisa: asInt(row.coffee_discount_paisa),
        foodDiscountPaisa: asInt(row.food_discount_paisa),
        totalPaisa: asInt(row.total_paisa),
        voidReason: row.void_reason,
        lines: [],
      };
      byId.set(row.id, ticket);
      tickets.push(ticket);
    }
    if (row.line_name) {
      ticket.lines.push({
        name: row.line_name,
        qty: asInt(row.qty),
        lineNetPaisa: asInt(row.line_net_paisa),
        serveLabel: row.serve_label,
      });
    }
  }

  const paid = tickets.filter((ticket) => ticket.status === "paid");
  const voids = tickets.filter((ticket) => ticket.status === "void");
  return {
    from,
    to,
    tickets,
    heldOpen: asInt(held[0]?.count),
    paidCount: paid.length,
    voidCount: voids.length,
    netPaisa: paid.reduce((sum, ticket) => sum + ticket.totalPaisa, 0),
    cashPaisa: paid
      .filter((ticket) => ticket.paymentMethod === "cash" && ticket.totalPaisa > 0)
      .reduce((sum, ticket) => sum + ticket.totalPaisa, 0),
    cardPaisa: paid
      .filter((ticket) => ticket.paymentMethod === "card" && ticket.totalPaisa > 0)
      .reduce((sum, ticket) => sum + ticket.totalPaisa, 0),
    complimentaryCount: paid.filter((ticket) => ticket.totalPaisa === 0).length,
    voidPaisa: voids.reduce((sum, ticket) => sum + ticket.totalPaisa, 0),
  };
}
