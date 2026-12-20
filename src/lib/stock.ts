import { sql, withTransaction } from "@/lib/db";
import { logActivity, type User } from "@/lib/auth";
import { HttpError, text } from "@/lib/http";
import { asInt } from "@/lib/money";

export type StockItem = {
  id: string;
  name: string;
  vendorName: string;
  unit: string;
  onHand: number;
  reorderLevel: number;
  isCup: boolean;
  cupOz: number | null;
  hotOnly: boolean;
  active: boolean;
  soldAs: string[];
  soldAsIds: string[];
};

export async function listStock(): Promise<StockItem[]> {
  const rows = await sql<{
    id: string;
    name: string;
    vendor_name: string;
    unit: string;
    on_hand: number;
    reorder_level: number;
    is_cup: boolean;
    cup_oz: number | null;
    hot_only: boolean;
    active: boolean;
  }>(
    `select id, name, vendor_name, unit, on_hand, reorder_level, is_cup, cup_oz, hot_only, active
     from inventory_items order by is_cup desc, vendor_name, name`,
  );
  const links = await sql<{ inventory_item_id: string; menu_item_id: string; name: string }>(
    `select r.inventory_item_id, r.menu_item_id, m.name
     from recipes r
     join menu_items m on m.id = r.menu_item_id
     where m.active = true
     order by m.name`,
  );
  const soldAs = new Map<string, string[]>();
  const soldAsIds = new Map<string, string[]>();
  for (const link of links) {
    const names = soldAs.get(link.inventory_item_id) ?? [];
    names.push(link.name);
    soldAs.set(link.inventory_item_id, names);
    const ids = soldAsIds.get(link.inventory_item_id) ?? [];
    ids.push(link.menu_item_id);
    soldAsIds.set(link.inventory_item_id, ids);
  }
  return rows.map((row) => ({
    id: row.id,
    name: row.name,
    vendorName: row.vendor_name,
    unit: row.unit,
    onHand: row.on_hand,
    reorderLevel: row.reorder_level,
    isCup: row.is_cup,
    cupOz: row.cup_oz == null ? null : asInt(row.cup_oz),
    hotOnly: row.hot_only === true,
    active: row.active,
    soldAs: soldAs.get(row.id) ?? [],
    soldAsIds: soldAsIds.get(row.id) ?? [],
  }));
}

export async function lowCups() {
  const rows = await sql<{ name: string; on_hand: number }>(
    `select name, on_hand
     from inventory_items
     where active = true and is_cup = true and on_hand <= reorder_level
     order by name`,
  );
  return rows.map((row) => ({ name: row.name, onHand: asInt(row.on_hand) }));
}

export async function recentMoves() {
  return sql<{
    id: string;
    name: string;
    qty_delta: number;
    reason: string;
    note: string | null;
    created_at: string | Date;
    user_name: string | null;
  }>(
    `select m.id, i.name, m.qty_delta, m.reason, m.note, m.created_at, u.name as user_name
     from stock_moves m
     join inventory_items i on i.id = m.inventory_item_id
     left join users u on u.id = m.user_id
     order by m.created_at desc
     limit 40`,
  );
}

function qtyOf(value: unknown, label: string) {
  const qty = typeof value === "number" ? value : Number(value);
  if (!Number.isInteger(qty) || qty < 0 || qty > 100000) {
    throw new HttpError(400, `${label} has to be a whole number.`);
  }
  return qty;
}

function menuIdsOf(value: unknown) {
  if (value == null) return [];
  if (!Array.isArray(value)) throw new HttpError(400, "Pick the menu items this stock is sold as.");
  const ids: string[] = [];
  for (const entry of value) {
    if (typeof entry !== "string" || entry.trim().length < 2 || entry.trim().length > 80) {
      throw new HttpError(400, "Pick the menu items this stock is sold as.");
    }
    ids.push(entry.trim());
  }
  if (ids.length > 12) throw new HttpError(400, "One stock item can be sold as at most 12 menu items.");
  return [...new Set(ids)];
}

export async function addStockItem(user: User, body: Record<string, unknown>) {
  const name = text(body.name, "Stock name", 2, 60);
  const vendorName = text(body.vendorName, "Vendor", 2, 60);
  const onHand = qtyOf(body.onHand, "The opening count");
  const reorderLevel = qtyOf(body.reorderLevel === "" || body.reorderLevel == null ? 0 : body.reorderLevel, "The reorder number");
  const menuItemIds = menuIdsOf(body.menuItemIds);
  const id = crypto.randomUUID();
  await withTransaction(async (q) => {
    const duplicate = await q<{ id: string }>(
      `select id from inventory_items where active = true and lower(name) = lower($1)`,
      [name],
    );
    if (duplicate[0]) throw new HttpError(400, "That stock item is already on the list.");
    if (menuItemIds.length) {
      const placeholders = menuItemIds.map((_, index) => `$${index + 1}`).join(", ");
      const found = await q<{ id: string }>(
        `select id from menu_items where active = true and id in (${placeholders})`,
        menuItemIds,
      );
      if (found.length !== menuItemIds.length) throw new HttpError(400, "One of those menu items is missing.");
    }
    await q(
      `insert into inventory_items (id, name, vendor_name, unit, on_hand, reorder_level, is_cup, active)
       values ($1, $2, $3, 'pcs', $4, $5, false, true)`,
      [id, name, vendorName, onHand, reorderLevel],
    );
    await q(
      `insert into stock_moves (id, inventory_item_id, qty_delta, reason, note, user_id)
       values ($1, $2, $3, 'count', $4, $5)`,
      [crypto.randomUUID(), id, onHand, "Opening count", user.id],
    );
    for (const menuItemId of menuItemIds) {
      await q(
        `insert into recipes (menu_item_id, inventory_item_id, qty)
         values ($1, $2, 1)
         on conflict (menu_item_id, inventory_item_id) do update set qty = 1`,
        [menuItemId, id],
      );
    }
    await logActivity(q, user.id, "stock.add", `${user.name} added ${name} from ${vendorName}, ${onHand} on hand.`);
  });
}

export async function linkStockItem(user: User, body: Record<string, unknown>) {
  const itemId = text(body.itemId, "Stock item", 2, 80);
  const menuItemIds = menuIdsOf(body.menuItemIds);
  await withTransaction(async (q) => {
    const rows = await q<{ id: string; name: string; is_cup: boolean }>(
      `select id, name, is_cup from inventory_items where id = $1 and active = true`,
      [itemId],
    );
    const item = rows[0];
    if (!item) throw new HttpError(400, "That stock item does not exist.");
    if (item.is_cup || ["inv_lid", "inv_sleeve", "inv_bbox", "inv_cbox"].includes(item.id)) {
      throw new HttpError(400, "That stock item is already used by the register.");
    }
    if (menuItemIds.length) {
      const placeholders = menuItemIds.map((_, index) => `$${index + 1}`).join(", ");
      const found = await q<{ id: string }>(
        `select id from menu_items where active = true and id in (${placeholders})`,
        menuItemIds,
      );
      if (found.length !== menuItemIds.length) throw new HttpError(400, "One of those menu items is missing.");
    }
    await q(`delete from recipes where inventory_item_id = $1`, [item.id]);
    for (const menuItemId of menuItemIds) {
      await q(
        `insert into recipes (menu_item_id, inventory_item_id, qty)
         values ($1, $2, 1)
         on conflict (menu_item_id, inventory_item_id) do update set qty = 1`,
        [menuItemId, item.id],
      );
    }
    await logActivity(q, user.id, "stock.link", `${user.name} set what ${item.name} is sold as.`);
  });
}

export async function moveStock(user: User, body: Record<string, unknown>) {
  const action = body.action;
  const itemId = text(body.itemId, "Stock item", 2, 80);
  await withTransaction(async (q) => {
    const rows = await q<{ id: string; name: string; on_hand: number }>(
      `select id, name, on_hand from inventory_items where id = $1`,
      [itemId],
    );
    const item = rows[0];
    if (!item) throw new HttpError(400, "That stock item does not exist.");
    if (action === "receive") {
      const qty = qtyOf(body.qty, "Quantity received");
      if (qty < 1) throw new HttpError(400, "Enter how many you received.");
      const note = typeof body.note === "string" ? body.note.trim().slice(0, 160) : "";
      await q(
        `insert into stock_moves (id, inventory_item_id, qty_delta, reason, note, user_id)
         values ($1, $2, $3, 'receive', $4, $5)`,
        [crypto.randomUUID(), item.id, qty, note || "Received", user.id],
      );
      await q(`update inventory_items set on_hand = on_hand + $2 where id = $1`, [item.id, qty]);
      await logActivity(q, user.id, "stock.receive", `${user.name} received ${qty} ${item.name}.`);
      return;
    }
    if (action === "waste") {
      const qty = qtyOf(body.qty, "Quantity wasted");
      if (qty < 1) throw new HttpError(400, "Enter how many were wasted.");
      if (qty > item.on_hand) {
        throw new HttpError(400, `Only ${item.on_hand} ${item.name} are on the count.`);
      }
      const note = text(body.note, "A waste note", 3, 160);
      await q(
        `insert into stock_moves (id, inventory_item_id, qty_delta, reason, note, user_id)
         values ($1, $2, $3, 'waste', $4, $5)`,
        [crypto.randomUUID(), item.id, -qty, note, user.id],
      );
      await q(`update inventory_items set on_hand = on_hand - $2 where id = $1`, [item.id, qty]);
      await logActivity(q, user.id, "stock.waste", `${user.name} marked ${qty} ${item.name} as waste. ${note}`);
      return;
    }
    if (action === "count") {
      const counted = qtyOf(body.qty, "The counted number");
      const delta = counted - item.on_hand;
      const note = text(body.note, "A count note", 3, 160);
      await q(
        `insert into stock_moves (id, inventory_item_id, qty_delta, reason, note, user_id)
         values ($1, $2, $3, 'count', $4, $5)`,
        [crypto.randomUUID(), item.id, delta, note, user.id],
      );
      await q(`update inventory_items set on_hand = $2 where id = $1`, [item.id, counted]);
      await logActivity(
        q,
        user.id,
        "stock.count",
        `${user.name} counted ${item.name}: book ${item.on_hand}, shelf ${counted}. ${note}`,
      );
      return;
    }
    throw new HttpError(400, "Choose receive, waste, or count.");
  });
}

export async function cupReport(from: string, to: string) {
  const [items, used, coffees] = await Promise.all([
    listStock(),
    sql<{ inventory_item_id: string; qty: unknown }>(
      `select inventory_item_id, coalesce(sum(-qty_delta), 0) as qty
       from stock_moves
       where reason in ('sale', 'void')
         and (created_at at time zone 'Asia/Karachi')::date between $1::date and $2::date
       group by inventory_item_id`,
      [from, to],
    ),
    sql<{ qty: unknown }>(
      `select coalesce(sum(l.qty), 0) as qty
       from order_lines l
       join orders o on o.id = l.order_id
       where o.status = 'paid' and l.kind = 'coffee' and o.business_date between $1::date and $2::date`,
      [from, to],
    ),
  ]);
  const usedById = new Map(used.map((row) => [row.inventory_item_id, asInt(row.qty)]));
  const cups = items.filter((item) => item.isCup);
  return {
    coffeesSold: asInt(coffees[0]?.qty),
    cupsUsed: cups.reduce((sum, cup) => sum + (usedById.get(cup.id) ?? 0), 0),
    items: items.map((item) => ({ ...item, used: usedById.get(item.id) ?? 0 })),
  };
}
