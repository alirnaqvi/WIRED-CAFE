import { sql, withTransaction, type Sql } from "@/lib/db";
import { logActivity, type User } from "@/lib/auth";
import { HttpError } from "@/lib/http";
import { asInt, formatPkr, parseRupees } from "@/lib/money";

export type ShiftFigures = {
  id: string;
  openingPaisa: number;
  cashSalesPaisa: number;
  drawerNetPaisa: number;
  expectedPaisa: number;
  openedAt: string;
};

type ShiftRow = {
  id: string;
  opening_float_paisa: number;
  opened_at: string | Date;
};

async function figuresFrom(q: Sql, shiftId: string): Promise<ShiftFigures | null> {
  const shifts = await q<ShiftRow>(
    `select id, opening_float_paisa, opened_at from shifts where id = $1`,
    [shiftId],
  );
  const shift = shifts[0];
  if (!shift) return null;
  const sales = await q<{ total: unknown }>(
    `select coalesce(sum(total_paisa), 0) as total
     from orders
     where shift_id = $1 and status = 'paid' and payment_method = 'cash'`,
    [shiftId],
  );
  const drawer = await q<{ total: unknown }>(
    `select coalesce(sum(case when direction = 'in' then amount_paisa else -amount_paisa end), 0) as total
     from petty_cash
     where shift_id = $1 and source = 'drawer'`,
    [shiftId],
  );
  const openingPaisa = asInt(shift.opening_float_paisa);
  const cashSalesPaisa = asInt(sales[0]?.total);
  const drawerNetPaisa = asInt(drawer[0]?.total);
  return {
    id: shift.id,
    openingPaisa,
    cashSalesPaisa,
    drawerNetPaisa,
    expectedPaisa: openingPaisa + cashSalesPaisa + drawerNetPaisa,
    openedAt: new Date(shift.opened_at).toISOString(),
  };
}

export function shiftFigures(shiftId: string) {
  return figuresFrom(sql, shiftId);
}

export async function openShiftFor(userId: string) {
  const rows = await sql<{ id: string }>(
    `select id from shifts where user_id = $1 and closed_at is null limit 1`,
    [userId],
  );
  if (!rows[0]) return null;
  return shiftFigures(rows[0].id);
}

export async function openShift(user: User, floatInput: unknown) {
  let opening: number;
  try {
    opening = parseRupees(floatInput);
  } catch (error) {
    throw new HttpError(400, error instanceof Error ? error.message : "Enter how much cash is in the drawer.");
  }
  if (opening > 1_000_000_00) throw new HttpError(400, "That cash amount is too large.");
  const existing = await openShiftFor(user.id);
  if (existing) throw new HttpError(400, "You already have a drawer open.");
  const id = crypto.randomUUID();
  await withTransaction(async (q) => {
    await q(
      `insert into shifts (id, user_id, opening_float_paisa) values ($1, $2, $3)`,
      [id, user.id, opening],
    );
    await logActivity(q, user.id, "shift.open", `${user.name} opened a drawer with ${formatPkr(opening)}.`);
  });
  return shiftFigures(id);
}

export async function closeShift(user: User, countedInput: unknown, noteInput: unknown) {
  const open = await openShiftFor(user.id);
  if (!open) throw new HttpError(400, "You do not have a drawer open.");
  const held = await sql<{ count: unknown }>(
    `select count(*) as count from orders where shift_id = $1 and status = 'held'`,
    [open.id],
  );
  if (asInt(held[0]?.count) > 0) {
    throw new HttpError(400, "Pay or discard held tickets before closing the drawer.");
  }
  let counted: number;
  try {
    counted = parseRupees(countedInput);
  } catch (error) {
    throw new HttpError(400, error instanceof Error ? error.message : "Enter the counted cash.");
  }
  const note = typeof noteInput === "string" ? noteInput.trim() : "";
  const variance = counted - open.expectedPaisa;
  if (variance !== 0 && note.length < 3) {
    throw new HttpError(400, "The drawer does not match. Add a short note before closing.");
  }
  await withTransaction(async (q) => {
    await q(
      `update shifts
       set closed_at = now(), counted_cash_paisa = $2, expected_cash_paisa = $3, variance_paisa = $4, note = $5
       where id = $1 and closed_at is null`,
      [open.id, counted, open.expectedPaisa, variance, note || null],
    );
    await logActivity(
      q,
      user.id,
      "shift.close",
      `${user.name} closed the drawer. Expected ${formatPkr(open.expectedPaisa)}, counted ${formatPkr(counted)}.`,
    );
  });
  return { ...open, countedPaisa: counted, variancePaisa: variance };
}
