import { sql, withTransaction } from "@/lib/db";
import { logActivity, type User } from "@/lib/auth";
import { HttpError, text } from "@/lib/http";
import { asInt, formatPkr, parseRupees } from "@/lib/money";
import { openShiftFor } from "@/lib/shifts";
import { PETTY_CATEGORIES } from "@/lib/constants";

export { PETTY_CATEGORIES };

export async function boxBalance() {
  const rows = await sql<{ total: unknown }>(
    `select coalesce(sum(case when direction = 'in' then amount_paisa else -amount_paisa end), 0) as total
     from petty_cash where source = 'box'`,
  );
  return asInt(rows[0]?.total);
}

export async function listPetty(limit = 80) {
  return sql<{
    id: string;
    direction: "in" | "out";
    source: "box" | "drawer";
    amount_paisa: number;
    category: string;
    note: string;
    created_at: string | Date;
    user_name: string;
  }>(
    `select p.id, p.direction, p.source, p.amount_paisa, p.category, p.note, p.created_at, u.name as user_name
     from petty_cash p
     join users u on u.id = p.user_id
     order by p.created_at desc
     limit $1`,
    [limit],
  );
}

export async function addPetty(user: User, body: Record<string, unknown>) {
  const direction = body.direction === "in" ? "in" : body.direction === "out" ? "out" : null;
  if (!direction) throw new HttpError(400, "Choose money in or money out.");
  const source = body.source === "drawer" ? "drawer" : body.source === "box" ? "box" : null;
  if (!source) throw new HttpError(400, "Choose the petty box or the sales drawer.");
  const category = text(body.category, "A category", 2, 40);
  if (!PETTY_CATEGORIES.includes(category as (typeof PETTY_CATEGORIES)[number])) {
    throw new HttpError(400, "Pick a petty cash category.");
  }
  const note = text(body.note, "A note", 3, 160);
  let amount: number;
  try {
    amount = parseRupees(body.amount);
  } catch (error) {
    throw new HttpError(400, error instanceof Error ? error.message : "Enter an amount.");
  }
  if (amount <= 0) throw new HttpError(400, "Enter an amount above zero.");
  if (amount > 500_000_00) throw new HttpError(400, "That petty cash amount is too large.");
  const shift = await openShiftFor(user.id);
  if (source === "box" && direction === "out") {
    const balance = await boxBalance();
    if (amount > balance) {
      throw new HttpError(400, `The petty box only has ${formatPkr(balance)}.`);
    }
  }
  await withTransaction(async (q) => {
    await q(
      `insert into petty_cash (id, direction, source, amount_paisa, category, note, shift_id, user_id)
       values ($1, $2, $3, $4, $5, $6, $7, $8)`,
      [
        crypto.randomUUID(),
        direction,
        source,
        amount,
        category,
        note,
        source === "drawer" ? shift?.id ?? null : null,
        user.id,
      ],
    );
    await logActivity(
      q,
      user.id,
      "petty",
      `${user.name} recorded ${formatPkr(amount)} ${direction} from the ${source}. ${note}`,
    );
  });
}
