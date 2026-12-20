import { sql, withTransaction, type Sql } from "@/lib/db";
import { isAdmin, logActivity, type User } from "@/lib/auth";
import { HttpError, text } from "@/lib/http";
import {
  asInt,
  formatPkr,
  parseRupees,
  priceCart,
  ticketNo,
  type DiscountSpec,
  type Kind,
  type PricedLine,
} from "@/lib/money";
import { parseServe, serveLabel, serveUpcharge, type Serve } from "@/lib/serve";
import { karachiDate } from "@/lib/time";

type ItemRow = {
  id: string;
  name: string;
  price_paisa: number;
  purchase_paisa: number;
  category_name: string;
  kind: Kind;
  vendor_name: string;
  vendor_bp: number;
  owner_bp: number;
};

type RuleRow = {
  id: string;
  name: string;
  kind: Kind;
  mode: "percent" | "fixed";
  percent_bp: number | null;
  amount_paisa: number | null;
  active: boolean;
};

export type PosDiscount = {
  id: string;
  name: string;
  kind: Kind;
  mode: "percent" | "fixed";
  percentBp: number | null;
  amountPaisa: number | null;
};

export type PosItem = {
  id: string;
  categoryId: string;
  name: string;
  pricePaisa: number;
  kind: Kind;
  categoryName: string;
};

export type HeldTicket = {
  id: string;
  createdAt: string;
  lines: { menuItemId: string; qty: number; serve: Serve | null }[];
  note: string;
  customerName: string;
  coffeeDiscountId: string | null;
  foodDiscountId: string | null;
};

function spec(rule: RuleRow | undefined): DiscountSpec {
  if (!rule) return null;
  return { mode: rule.mode, percentBp: rule.percent_bp, amountPaisa: rule.amount_paisa };
}

async function loadRule(q: Sql, id: unknown, kind: Kind): Promise<RuleRow | undefined> {
  if (id == null || id === "") return undefined;
  if (typeof id !== "string") throw new HttpError(400, "Pick a discount from the list.");
  const rows = await q<RuleRow>(
    `select id, name, kind, mode, percent_bp, amount_paisa, active from discount_rules where id = $1`,
    [id],
  );
  const rule = rows[0];
  if (!rule || !rule.active || rule.kind !== kind) {
    throw new HttpError(400, `That ${kind} discount is not available.`);
  }
  return rule;
}

type RawLine = { menuItemId: string; qty: number; serve: Serve | null };

function readCustomerName(value: unknown) {
  if (value == null || value === "") return "";
  if (typeof value !== "string") throw new HttpError(400, "The customer name is invalid.");
  return value.trim().replace(/\s+/g, " ").slice(0, 40);
}

function readLines(input: unknown): RawLine[] {
  if (!Array.isArray(input) || input.length === 0) {
    throw new HttpError(400, "Add something to the ticket first.");
  }
  if (input.length > 30) throw new HttpError(400, "That ticket has too many lines.");
  const merged = new Map<string, RawLine>();
  for (const entry of input) {
    if (!entry || typeof entry !== "object") throw new HttpError(400, "A ticket line is invalid.");
    const row = entry as { menuItemId?: unknown; qty?: unknown; serve?: unknown };
    if (typeof row.menuItemId !== "string") throw new HttpError(400, "A ticket line is invalid.");
    const qty = typeof row.qty === "number" ? row.qty : Number(row.qty);
    if (!Number.isInteger(qty) || qty < 1 || qty > 50) {
      throw new HttpError(400, "Quantity has to be between 1 and 50.");
    }
    let serve: Serve | null;
    try {
      serve = parseServe(row.serve, false);
    } catch (error) {
      throw new HttpError(400, error instanceof Error ? error.message : "That coffee serve is invalid.");
    }
    const key = `${row.menuItemId}|${serve ? serveLabel(serve) : ""}|${serve?.extraShot ? "1" : "0"}`;
    const existing = merged.get(key);
    const nextQty = (existing?.qty ?? 0) + qty;
    if (nextQty > 50) throw new HttpError(400, "Quantity has to be between 1 and 50.");
    merged.set(key, { menuItemId: row.menuItemId, qty: nextQty, serve });
  }
  return [...merged.values()];
}

async function priceLines(q: Sql, rawLines: RawLine[], coffeeId: unknown, foodId: unknown) {
  const ids = [...new Set(rawLines.map((line) => line.menuItemId))];
  const placeholders = ids.map((_, index) => `$${index + 1}`).join(", ");
  const [items, coffeeRule, foodRule] = await Promise.all([
    q<ItemRow>(
      `select i.id, i.name, i.price_paisa, i.purchase_paisa, c.name as category_name, c.kind,
              coalesce(nullif(i.vendor_name, ''), c.vendor_name) as vendor_name,
              c.vendor_bp, c.owner_bp
       from menu_items i
       join categories c on c.id = i.category_id
       where i.id in (${placeholders}) and i.active = true and c.active = true`,
      ids,
    ),
    loadRule(q, coffeeId, "coffee"),
    loadRule(q, foodId, "food"),
  ]);
  if (items.length !== ids.length) {
    throw new HttpError(400, "One of those items is no longer on the menu.");
  }
  const byId = new Map(items.map((item) => [item.id, item]));
  const cart = rawLines.map((line) => {
    const item = byId.get(line.menuItemId)!;
    if (item.kind === "coffee" && !line.serve) {
      throw new HttpError(400, `Choose hot or iced for ${item.name}.`);
    }
    if (item.kind === "food" && line.serve) {
      throw new HttpError(400, `${item.name} does not take a coffee serve.`);
    }
    const extra = line.serve ? serveUpcharge(line.serve) : 0;
    return {
      menuItemId: item.id,
      name: item.name,
      categoryName: item.category_name,
      kind: item.kind,
      vendorName: item.vendor_name,
      vendorBp: item.vendor_bp,
      ownerBp: item.owner_bp,
      unitPricePaisa: item.price_paisa + extra,
      purchaseUnitPaisa: asInt(item.purchase_paisa),
      qty: line.qty,
      serveLabel: line.serve ? serveLabel(line.serve) : null,
      sizeOz: line.serve?.sizeOz ?? null,
      temperature: line.serve?.temperature ?? null,
    };
  });
  const hasCoffee = cart.some((line) => line.kind === "coffee");
  const hasFood = cart.some((line) => line.kind === "food");
  if (coffeeRule && !hasCoffee) throw new HttpError(400, "There is no coffee on this ticket to discount.");
  if (foodRule && !hasFood) throw new HttpError(400, "There is no food on this ticket to discount.");
  const priced = priceCart(cart, spec(coffeeRule), spec(foodRule));
  return { priced, coffeeRule, foodRule };
}

async function insertRows(q: Sql, prefix: string, rows: unknown[][]) {
  if (rows.length === 0) return;
  const width = rows[0].length;
  const values: unknown[] = [];
  const chunks = rows.map((row, index) => {
    const start = index * width;
    values.push(...row);
    return `(${row.map((_, column) => `$${start + column + 1}`).join(", ")})`;
  });
  await q(`${prefix} values ${chunks.join(", ")}`, values);
}

async function deductStock(q: Sql, orderId: string, lines: PricedLine[], userId: string) {
  const menuIds = [...new Set(lines.map((line) => line.menuItemId))];
  const [cups, recipes] = await Promise.all([
    q<{ id: string; cup_oz: number }>(
      `select id, cup_oz from inventory_items where active = true and cup_oz is not null order by name`,
    ),
    menuIds.length
      ? q<{
          menu_item_id: string;
          inventory_item_id: string;
          qty: number;
          is_cup: boolean;
          hot_only: boolean;
        }>(
          `select r.menu_item_id, r.inventory_item_id, r.qty, i.is_cup, i.hot_only
           from recipes r
           join inventory_items i on i.id = r.inventory_item_id
           where r.menu_item_id = any($1::text[])`,
          [menuIds],
        )
      : Promise.resolve([]),
  ]);
  const cupByOz = new Map<number, string>();
  for (const cup of cups) {
    const oz = asInt(cup.cup_oz);
    if (!cupByOz.has(oz)) cupByOz.set(oz, cup.id);
  }
  const usage = new Map<string, number>();
  const recipesByItem = new Map<string, typeof recipes>();
  for (const recipe of recipes) {
    const list = recipesByItem.get(recipe.menu_item_id) ?? [];
    list.push(recipe);
    recipesByItem.set(recipe.menu_item_id, list);
  }
  for (const line of lines) {
    for (const recipe of recipesByItem.get(line.menuItemId) ?? []) {
      if (recipe.is_cup) continue;
      if (line.temperature === "iced" && recipe.hot_only) continue;
      usage.set(
        recipe.inventory_item_id,
        (usage.get(recipe.inventory_item_id) ?? 0) + recipe.qty * line.qty,
      );
    }
    if (line.kind === "coffee") {
      const oz = line.sizeOz === 8 ? 8 : 12;
      const cupId = cupByOz.get(oz);
      if (!cupId) throw new HttpError(400, `Add a ${oz} oz cup in Stock before selling that size.`);
      usage.set(cupId, (usage.get(cupId) ?? 0) + line.qty);
    }
  }
  const moves = [...usage.entries()];
  if (moves.length === 0) return;
  await insertRows(
    q,
    `insert into stock_moves (id, inventory_item_id, qty_delta, reason, note, order_id, user_id)`,
    moves.map(([inventoryId, qty]) => [
      crypto.randomUUID(),
      inventoryId,
      -qty,
      "sale",
      "Sold with ticket",
      orderId,
      userId,
    ]),
  );
  await q(
    `update inventory_items as item
     set on_hand = item.on_hand - delta.qty
     from unnest($1::text[], $2::int[]) as delta(id, qty)
     where item.id = delta.id`,
    [moves.map(([inventoryId]) => inventoryId), moves.map(([, qty]) => qty)],
  );
}

export async function payOrder(user: User, body: Record<string, unknown>) {
  const rawLines = readLines(body.lines);
  const method = body.paymentMethod === "card" ? "card" : body.paymentMethod === "cash" ? "cash" : null;
  if (!method) throw new HttpError(400, "Choose cash or card.");
  const note = typeof body.note === "string" ? body.note.trim().slice(0, 160) : "";
  const customerName = readCustomerName(body.customerName);
  const heldId = typeof body.heldId === "string" && body.heldId ? body.heldId : null;

  return withTransaction(async (q) => {
    const { priced, coffeeRule, foodRule } = await priceLines(
      q,
      rawLines,
      body.coffeeDiscountId,
      body.foodDiscountId,
    );
    let tendered: number | null = null;
    let change: number | null = null;
    if (method === "cash") {
      const blankTender = body.tendered == null || body.tendered === "";
      try {
        tendered = priced.totalPaisa === 0 && blankTender ? 0 : parseRupees(body.tendered);
      } catch (error) {
        throw new HttpError(400, error instanceof Error ? error.message : "Enter the cash received.");
      }
      if (tendered < priced.totalPaisa) {
        throw new HttpError(400, `Cash is short. The ticket is ${formatPkr(priced.totalPaisa)}.`);
      }
      change = tendered - priced.totalPaisa;
    }

    const day = karachiDate();
    let orderId = crypto.randomUUID();
    if (heldId) {
      const held = await q<{ id: string; cashier_id: string; status: string }>(
        `select id, cashier_id, status from orders where id = $1`,
        [heldId],
      );
      const row = held[0];
      if (!row || row.status !== "held") throw new HttpError(400, "That held ticket is already gone.");
      if (row.cashier_id !== user.id && !isAdmin(user.role)) {
        throw new HttpError(403, "That held ticket belongs to someone else.");
      }
      orderId = row.id;
      await q(`delete from held_lines where order_id = $1`, [orderId]);
    }

    const numbers = await q<{ last_number: number }>(
      `insert into day_counters (business_date, last_number) values ($1, 1)
       on conflict (business_date) do update set last_number = day_counters.last_number + 1
       returning last_number`,
      [day],
    );
    const number = numbers[0].last_number;

    if (heldId) {
      await q(
        `update orders set
           number = $2, business_date = $3, status = 'paid', cashier_id = $4, shift_id = $5,
           subtotal_paisa = $6, coffee_discount_paisa = $7, food_discount_paisa = $8, total_paisa = $9,
           payment_method = $10, tendered_paisa = $11, change_paisa = $12,
           coffee_discount_label = $13, food_discount_label = $14, note = $15,
           customer_name = $16, paid_at = now()
         where id = $1`,
        [
          orderId,
          number,
          day,
          user.id,
          null,
          priced.subtotalPaisa,
          priced.coffeeDiscountPaisa,
          priced.foodDiscountPaisa,
          priced.totalPaisa,
          method,
          tendered,
          change,
          coffeeRule?.name ?? null,
          foodRule?.name ?? null,
          note || null,
          customerName || null,
        ],
      );
    } else {
      await q(
        `insert into orders (
           id, number, business_date, status, cashier_id, shift_id,
           subtotal_paisa, coffee_discount_paisa, food_discount_paisa, total_paisa,
           payment_method, tendered_paisa, change_paisa,
           coffee_discount_label, food_discount_label, note, customer_name, paid_at
         ) values (
           $1,$2,$3,'paid',$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16, now()
         )`,
        [
          orderId,
          number,
          day,
          user.id,
          null,
          priced.subtotalPaisa,
          priced.coffeeDiscountPaisa,
          priced.foodDiscountPaisa,
          priced.totalPaisa,
          method,
          tendered,
          change,
          coffeeRule?.name ?? null,
          foodRule?.name ?? null,
          note || null,
          customerName || null,
        ],
      );
    }

    await insertRows(
      q,
      `insert into order_lines (
         id, order_id, menu_item_id, name, category_name, kind, vendor_name, vendor_bp, owner_bp,
         unit_price_paisa, qty, line_subtotal_paisa, discount_paisa, line_net_paisa,
         vendor_share_paisa, owner_share_paisa, serve_label
       )`,
      priced.lines.map((line) => [
        crypto.randomUUID(),
        orderId,
        line.menuItemId,
        line.name,
        line.categoryName,
        line.kind,
        line.vendorName,
        line.vendorBp,
        line.ownerBp,
        line.unitPricePaisa,
        line.qty,
        line.lineSubtotalPaisa,
        line.discountPaisa,
        line.lineNetPaisa,
        line.vendorSharePaisa,
        line.ownerSharePaisa,
        line.serveLabel ?? null,
      ]),
    );
    await deductStock(q, orderId, priced.lines, user.id);
    await logActivity(
      q,
      user.id,
      "order.pay",
      `${user.name} took ${formatPkr(priced.totalPaisa)} on ${ticketNo(number)} by ${method}.`,
    );
    return {
      id: orderId,
      number,
      totalPaisa: priced.totalPaisa,
      changePaisa: change,
      paymentMethod: method,
    };
  });
}

export async function holdOrder(user: User, body: Record<string, unknown>) {
  const rawLines = readLines(body.lines);
  const note = typeof body.note === "string" ? body.note.trim().slice(0, 160) : "";
  const customerName = readCustomerName(body.customerName);
  const heldId = typeof body.heldId === "string" && body.heldId ? body.heldId : null;
  const day = karachiDate();
  const orderId = heldId ?? crypto.randomUUID();
  await withTransaction(async (q) => {
    const pricedHold = await priceLines(q, rawLines, body.coffeeDiscountId, body.foodDiscountId);
    if (heldId) {
      const held = await q<{ id: string; cashier_id: string; status: string }>(
        `select id, cashier_id, status from orders where id = $1`,
        [heldId],
      );
      const row = held[0];
      if (!row || row.status !== "held") throw new HttpError(400, "That held ticket is already gone.");
      if (row.cashier_id !== user.id && !isAdmin(user.role)) {
        throw new HttpError(403, "That held ticket belongs to someone else.");
      }
      await q(
        `update orders
         set note = $2, customer_name = $3, coffee_rule_id = $4, food_rule_id = $5
         where id = $1 and status = 'held'`,
        [
          heldId,
          note || null,
          customerName || null,
          pricedHold.coffeeRule?.id ?? null,
          pricedHold.foodRule?.id ?? null,
        ],
      );
      await q(`delete from held_lines where order_id = $1`, [heldId]);
    } else {
      await q(
        `insert into orders (
           id, business_date, status, cashier_id, shift_id, note, customer_name, coffee_rule_id, food_rule_id
         ) values ($1, $2, 'held', $3, $4, $5, $6, $7, $8)`,
        [
          orderId,
          day,
          user.id,
          null,
          note || null,
          customerName || null,
          pricedHold.coffeeRule?.id ?? null,
          pricedHold.foodRule?.id ?? null,
        ],
      );
    }
    await insertRows(
      q,
      `insert into held_lines (id, order_id, menu_item_id, qty, size_oz, temperature, ice_style, sugar, extra_shot)`,
      rawLines.map((line) => [
        crypto.randomUUID(),
        orderId,
        line.menuItemId,
        line.qty,
        line.serve?.sizeOz ?? null,
        line.serve?.temperature ?? null,
        line.serve?.ice ?? null,
        line.serve?.sugar ?? null,
        line.serve?.extraShot ?? false,
      ]),
    );
    await logActivity(
      q,
      user.id,
      "order.hold",
      heldId ? `${user.name} updated a held ticket.` : `${user.name} held a ticket.`,
    );
  });
  return { id: orderId };
}

export async function discardHeld(user: User, orderId: string) {
  const rows = await sql<{ cashier_id: string; status: string }>(
    `select cashier_id, status from orders where id = $1`,
    [orderId],
  );
  const row = rows[0];
  if (!row || row.status !== "held") throw new HttpError(400, "That ticket is not held.");
  if (row.cashier_id !== user.id && !isAdmin(user.role)) {
    throw new HttpError(403, "That held ticket belongs to someone else.");
  }
  await withTransaction(async (q) => {
    await q(`delete from orders where id = $1 and status = 'held'`, [orderId]);
    await logActivity(q, user.id, "order.discard", `${user.name} discarded a held ticket.`);
  });
}

export async function voidOrder(user: User, orderId: string, reasonInput: unknown) {
  if (!isAdmin(user.role)) throw new HttpError(403, "Only a superadmin or developer can void a paid ticket.");
  const reason = text(reasonInput, "A void reason", 3, 160);
  await withTransaction(async (q) => {
    const rows = await q<{ id: string; status: string; number: number; total_paisa: number }>(
      `select id, status, number, total_paisa from orders where id = $1`,
      [orderId],
    );
    const order = rows[0];
    if (!order || order.status !== "paid") throw new HttpError(400, "Only a paid ticket can be voided.");
    await q(
      `update orders set status = 'void', voided_at = now(), void_reason = $2, voided_by = $3 where id = $1`,
      [orderId, reason, user.id],
    );
    const moves = await q<{ inventory_item_id: string; qty: unknown }>(
      `select inventory_item_id, sum(-qty_delta) as qty
       from stock_moves
       where order_id = $1 and reason = 'sale'
       group by inventory_item_id`,
      [orderId],
    );
    for (const move of moves) {
      const qty = asInt(move.qty);
      if (qty === 0) continue;
      await q(
        `insert into stock_moves (id, inventory_item_id, qty_delta, reason, note, order_id, user_id)
         values ($1, $2, $3, 'void', $4, $5, $6)`,
        [crypto.randomUUID(), move.inventory_item_id, qty, `Void ${ticketNo(order.number)}`, orderId, user.id],
      );
      await q(`update inventory_items set on_hand = on_hand + $2 where id = $1`, [
        move.inventory_item_id,
        qty,
      ]);
    }
    await logActivity(
      q,
      user.id,
      "order.void",
      `${user.name} voided ${ticketNo(order.number)} (${formatPkr(order.total_paisa)}). ${reason}`,
    );
  });
}

export async function loadPos() {
  const [categories, items, discounts] = await Promise.all([
    sql<{ id: string; name: string; kind: Kind }>(
      `select id, name, kind from categories where active = true order by sort, name`,
    ),
    sql<{
      id: string;
      category_id: string;
      name: string;
      price_paisa: number;
      kind: Kind;
      category_name: string;
    }>(
      `select i.id, i.category_id, i.name, i.price_paisa, c.kind, c.name as category_name
       from menu_items i
       join categories c on c.id = i.category_id
       where i.active = true and c.active = true
       order by c.sort, i.sort, i.name`,
    ),
    sql<RuleRow>(
      `select id, name, kind, mode, percent_bp, amount_paisa, active
       from discount_rules where active = true order by kind, name`,
    ),
  ]);
  return {
    categories,
    items: items.map((item) => ({
      id: item.id,
      categoryId: item.category_id,
      name: item.name,
      pricePaisa: item.price_paisa,
      kind: item.kind,
      categoryName: item.category_name,
    })),
    discounts: discounts.map((rule) => ({
      id: rule.id,
      name: rule.name,
      kind: rule.kind,
      mode: rule.mode,
      percentBp: rule.percent_bp,
      amountPaisa: rule.amount_paisa,
    })),
  };
}

export async function listHeld(): Promise<HeldTicket[]> {
  const rows = await sql<{
    id: string;
    created_at: string | Date;
    note: string | null;
    customer_name: string | null;
    coffee_rule_id: string | null;
    food_rule_id: string | null;
    menu_item_id: string | null;
    qty: number | null;
    size_oz: number | null;
    temperature: string | null;
    ice_style: string | null;
    sugar: string | null;
    extra_shot: boolean | null;
  }>(
    `select o.id, o.created_at, o.note, o.customer_name, o.coffee_rule_id, o.food_rule_id,
            l.menu_item_id, l.qty, l.size_oz, l.temperature, l.ice_style, l.sugar, l.extra_shot
     from orders o
     left join held_lines l on l.order_id = o.id
     where o.status = 'held'
     order by o.created_at, l.id`,
  );
  const tickets = new Map<string, HeldTicket>();
  for (const row of rows) {
    let ticket = tickets.get(row.id);
    if (!ticket) {
      ticket = {
        id: row.id,
        createdAt: new Date(row.created_at).toISOString(),
        note: row.note ?? "",
        customerName: row.customer_name ?? "",
        coffeeDiscountId: row.coffee_rule_id,
        foodDiscountId: row.food_rule_id,
        lines: [],
      };
      tickets.set(row.id, ticket);
    }
    if (!row.menu_item_id || row.qty == null) continue;
    ticket.lines.push({
      menuItemId: row.menu_item_id,
      qty: row.qty,
      serve: heldServe({
        size_oz: row.size_oz,
        temperature: row.temperature,
        ice_style: row.ice_style,
        sugar: row.sugar,
        extra_shot: row.extra_shot === true,
      }),
    });
  }
  return [...tickets.values()];
}

function heldServe(line: {
  size_oz: number | null;
  temperature: string | null;
  ice_style: string | null;
  sugar: string | null;
  extra_shot: boolean;
}): Serve | null {
  if (line.temperature !== "hot" && line.temperature !== "iced") return null;
  return parseServe(
    {
      sizeOz: asInt(line.size_oz) === 8 ? 8 : 12,
      temperature: line.temperature,
      ice: line.ice_style,
      sugar: line.sugar ?? "regular",
      extraShot: line.extra_shot === true,
    },
    true,
  );
}
