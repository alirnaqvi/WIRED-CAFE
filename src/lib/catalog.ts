import { sql, withTransaction, type Sql } from "@/lib/db";
import { logActivity, type User } from "@/lib/auth";
import { HttpError, text } from "@/lib/http";
import { parsePercentToBp, parseRupees, type Kind } from "@/lib/money";

function kindOf(value: unknown): Kind {
  if (value === "coffee" || value === "food") return value;
  throw new HttpError(400, "Choose coffee or food.");
}

export async function splitsConfirmed() {
  const rows = await sql<{ splits_confirmed: boolean }>(
    `select splits_confirmed from settings where id = 1`,
  );
  return rows[0]?.splits_confirmed ?? false;
}

export async function listCategories() {
  return sql<{
    id: string;
    name: string;
    kind: Kind;
    vendor_name: string;
    vendor_bp: number;
    owner_bp: number;
    active: boolean;
  }>(
    `select id, name, kind, vendor_name, vendor_bp, owner_bp, active
     from categories order by sort, name`,
  );
}

export async function listItems() {
  return sql<{
    id: string;
    category_id: string;
    name: string;
    price_paisa: number;
    purchase_paisa: number;
    vendor_name: string;
    active: boolean;
  }>(
    `select id, category_id, name, price_paisa, purchase_paisa, vendor_name, active from menu_items order by sort, name`,
  );
}

export async function listRecipes() {
  return sql<{ menu_item_id: string; inventory_item_id: string; qty: number }>(
    `select menu_item_id, inventory_item_id, qty from recipes`,
  );
}

export async function listDiscounts() {
  return sql<{
    id: string;
    name: string;
    kind: Kind;
    mode: "percent" | "fixed";
    percent_bp: number | null;
    amount_paisa: number | null;
    active: boolean;
  }>(`select id, name, kind, mode, percent_bp, amount_paisa, active from discount_rules order by kind, name`);
}

function readUses(value: unknown) {
  if (!Array.isArray(value)) return [];
  const uses: { inventoryItemId: string; qty: number }[] = [];
  for (const entry of value) {
    if (!entry || typeof entry !== "object") continue;
    const row = entry as { inventoryItemId?: unknown; qty?: unknown };
    const qty = typeof row.qty === "number" ? row.qty : Number(row.qty);
    if (typeof row.inventoryItemId !== "string" || !Number.isInteger(qty) || qty <= 0) continue;
    if (qty > 20) throw new HttpError(400, "A sale cannot use more than 20 of one stock item.");
    uses.push({ inventoryItemId: row.inventoryItemId, qty });
  }
  if (uses.length > 8) throw new HttpError(400, "A sale can use at most 8 stock items.");
  return uses;
}

async function saveRecipes(
  q: Sql,
  itemId: string,
  uses: { inventoryItemId: string; qty: number }[],
) {
  if (uses.length) {
    const placeholders = uses.map((_, index) => `$${index + 1}`).join(", ");
    const found = await q<{ id: string }>(
      `select id from inventory_items where id in (${placeholders}) and active = true`,
      uses.map((use) => use.inventoryItemId),
    );
    if (found.length !== new Set(uses.map((use) => use.inventoryItemId)).size) {
      throw new HttpError(400, "One of the stock items on that recipe is missing.");
    }
  }
  await q(`delete from recipes where menu_item_id = $1`, [itemId]);
  for (const use of uses) {
    await q(
      `insert into recipes (menu_item_id, inventory_item_id, qty) values ($1, $2, $3)`,
      [itemId, use.inventoryItemId, use.qty],
    );
  }
}

export async function saveCategory(user: User, body: Record<string, unknown>) {
  const name = text(body.name, "Category name", 2, 40);
  const kind = kindOf(body.kind);
  const vendorName = text(body.vendorName, "Vendor name", 2, 60);
  let vendorBp: number;
  try {
    vendorBp = parsePercentToBp(body.vendorPercent);
  } catch (error) {
    throw new HttpError(400, error instanceof Error ? error.message : "Enter the vendor percentage.");
  }
  const ownerBp = 10000 - vendorBp;
  const id = typeof body.id === "string" && body.id ? body.id : crypto.randomUUID();
  const active = body.active !== false;
  await withTransaction(async (q) => {
    const existing = await q<{ id: string }>(`select id from categories where id = $1`, [id]);
    if (existing[0]) {
      await q(
        `update categories
         set name = $2, kind = $3, vendor_name = $4, vendor_bp = $5, owner_bp = $6, active = $7
         where id = $1`,
        [id, name, kind, vendorName, vendorBp, ownerBp, active],
      );
    } else {
      const sort = await q<{ sort: number }>(`select coalesce(max(sort), 0) + 1 as sort from categories`);
      await q(
        `insert into categories (id, name, kind, vendor_name, vendor_bp, owner_bp, sort, active)
         values ($1, $2, $3, $4, $5, $6, $7, $8)`,
        [id, name, kind, vendorName, vendorBp, ownerBp, sort[0]?.sort ?? 1, active],
      );
    }
    await q(`update settings set splits_confirmed = false where id = 1`);
    await logActivity(q, user.id, "split.save", `${user.name} set ${name}: vendor ${vendorBp / 100}%, owner ${ownerBp / 100}%.`);
  });
}

export async function confirmSplits(user: User) {
  await withTransaction(async (q) => {
    await q(`update settings set splits_confirmed = true where id = 1`);
    await logActivity(q, user.id, "split.confirm", `${user.name} confirmed the vendor deals.`);
  });
}

export async function saveItem(user: User, body: Record<string, unknown>) {
  const name = text(body.name, "Item name", 2, 60);
  const categoryId = text(body.categoryId, "Category", 2, 80);
  let price: number;
  try {
    price = parseRupees(body.price);
  } catch (error) {
    throw new HttpError(400, error instanceof Error ? error.message : "Enter a price.");
  }
  if (price <= 0) throw new HttpError(400, "Price has to be more than zero.");
  let purchase = 0;
  if (body.purchase !== undefined && body.purchase !== "") {
    try {
      purchase = parseRupees(body.purchase);
    } catch (error) {
      throw new HttpError(400, error instanceof Error ? error.message : "Enter the purchase price.");
    }
  }
  if (purchase > price) throw new HttpError(400, "Purchase price cannot be above the sale price.");
  const active = body.active !== false;
  const id = typeof body.id === "string" && body.id ? body.id : crypto.randomUUID();
  const uses = readUses(body.uses);
  const requestedVendor = typeof body.vendorName === "string" ? body.vendorName.trim() : "";
  await withTransaction(async (q) => {
    const categories = await q<{ id: string; vendor_name: string }>(
      `select id, vendor_name from categories where id = $1`,
      [categoryId],
    );
    if (!categories[0]) throw new HttpError(400, "Pick a category.");
    const categoryVendor =
      categories[0].vendor_name === "Several vendors" ? "" : categories[0].vendor_name;
    const vendorName = text(requestedVendor || categoryVendor, "Vendor", 2, 60);
    const existing = await q<{ id: string }>(`select id from menu_items where id = $1`, [id]);
    if (existing[0]) {
      await q(
        `update menu_items
         set category_id = $2, name = $3, price_paisa = $4, purchase_paisa = $5, vendor_name = $6, active = $7
         where id = $1`,
        [id, categoryId, name, price, purchase, vendorName, active],
      );
    } else {
      const sort = await q<{ sort: number }>(
        `select coalesce(max(sort), 0) + 1 as sort from menu_items where category_id = $1`,
        [categoryId],
      );
      await q(
        `insert into menu_items (id, category_id, name, price_paisa, purchase_paisa, vendor_name, sort, active)
         values ($1, $2, $3, $4, $5, $6, $7, $8)`,
        [id, categoryId, name, price, purchase, vendorName, sort[0]?.sort ?? 1, active],
      );
    }
    await saveRecipes(q, id, uses);
    await logActivity(q, user.id, "menu.save", `${user.name} saved menu item ${name}.`);
  });
}

export async function saveDiscount(user: User, body: Record<string, unknown>) {
  const name = text(body.name, "Discount name", 2, 40);
  const kind = kindOf(body.kind);
  const mode = body.mode === "fixed" ? "fixed" : body.mode === "percent" ? "percent" : null;
  if (!mode) throw new HttpError(400, "Choose a percent or a fixed amount.");
  let percentBp: number | null = null;
  let amountPaisa: number | null = null;
  try {
    if (mode === "percent") percentBp = parsePercentToBp(body.percent);
    else amountPaisa = parseRupees(body.amount);
  } catch (error) {
    throw new HttpError(400, error instanceof Error ? error.message : "Enter the discount.");
  }
  if (mode === "percent" && (percentBp ?? 0) <= 0) throw new HttpError(400, "Enter a discount above 0%.");
  if (mode === "fixed" && (amountPaisa ?? 0) <= 0) throw new HttpError(400, "Enter a discount above zero.");
  const active = body.active !== false;
  const id = typeof body.id === "string" && body.id ? body.id : crypto.randomUUID();
  await withTransaction(async (q) => {
    const existing = await q(`select id from discount_rules where id = $1`, [id]);
    if (existing[0]) {
      await q(
        `update discount_rules
         set name = $2, kind = $3, mode = $4, percent_bp = $5, amount_paisa = $6, active = $7
         where id = $1`,
        [id, name, kind, mode, percentBp, amountPaisa, active],
      );
    } else {
      await q(
        `insert into discount_rules (id, name, kind, mode, percent_bp, amount_paisa, active)
         values ($1, $2, $3, $4, $5, $6, $7)`,
        [id, name, kind, mode, percentBp, amountPaisa, active],
      );
    }
    await logActivity(q, user.id, "discount.save", `${user.name} saved the ${kind} discount “${name}”.`);
  });
}
