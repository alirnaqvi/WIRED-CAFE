import { sql, withTransaction } from "@/lib/db";
import {
  assertPassword,
  assertUsername,
  hashPassword,
  isAdmin,
  logActivity,
  type Role,
  type User,
} from "@/lib/auth";
import { HttpError, text } from "@/lib/http";
import { asInt } from "@/lib/money";

export async function listStaff(viewer: User) {
  if (viewer.role === "developer") {
    return sql<{ id: string; name: string; username: string; role: Role; active: boolean }>(
      `select id, name, username, role, active from users order by role, name`,
    );
  }
  return sql<{ id: string; name: string; username: string; role: Role; active: boolean }>(
    `select id, name, username, role, active from users where role <> 'developer' order by role, name`,
  );
}

export async function listActivity() {
  return sql<{
    id: string;
    action: string;
    detail: string;
    created_at: string | Date;
    user_name: string | null;
  }>(
    `select a.id, a.action, a.detail, a.created_at, u.name as user_name
     from activity a
     left join users u on u.id = a.user_id
     order by a.created_at desc
     limit 200`,
  );
}

function roleOf(viewer: User, value: unknown): Role {
  if (!isAdmin(viewer.role)) throw new HttpError(403, "Your login cannot add people.");
  if (viewer.role !== "developer") return "cashier";
  if (value === "developer" || value === "superadmin" || value === "cashier") return value;
  throw new HttpError(400, "Choose a role.");
}

export async function createStaff(viewer: User, body: Record<string, unknown>) {
  const role = roleOf(viewer, body.role);
  const name = text(body.name, "Name", 2, 60);
  const username = assertUsername(body.username);
  const password = assertPassword(body.password);
  const passwordHash = await hashPassword(password);
  await withTransaction(async (q) => {
    const taken = await q(`select id from users where username = $1`, [username]);
    if (taken[0]) throw new HttpError(400, "That username is already in use.");
    await q(
      `insert into users (id, name, username, password_hash, role) values ($1, $2, $3, $4, $5)`,
      [crypto.randomUUID(), name, username, passwordHash, role],
    );
    await logActivity(q, viewer.id, "staff.create", `${viewer.name} added ${name} as ${role}.`);
  });
}

export async function updateStaff(viewer: User, body: Record<string, unknown>) {
  const id = text(body.id, "Person", 8, 80);
  await withTransaction(async (q) => {
    const rows = await q<{ id: string; role: Role; name: string; active: boolean }>(
      `select id, role, name, active from users where id = $1`,
      [id],
    );
    const person = rows[0];
    if (!person) throw new HttpError(400, "That person does not exist.");
    if (viewer.role !== "developer" && person.role !== "cashier") {
      throw new HttpError(403, "A superadmin can change barista logins only.");
    }
    if (body.action === "password") {
      const password = assertPassword(body.password);
      const passwordHash = await hashPassword(password);
      await q(`update users set password_hash = $2 where id = $1`, [id, passwordHash]);
      await logActivity(q, viewer.id, "staff.password", `${viewer.name} set a new password for ${person.name}.`);
      return;
    }
    if (body.action === "active") {
      const active = body.active === true;
      if (!active && person.id === viewer.id) {
        throw new HttpError(400, "You cannot turn off your own login.");
      }
      if (!active && person.role === "developer") {
        const left = await q<{ count: unknown }>(
          `select count(*) as count from users where role = 'developer' and active = true and id <> $1`,
          [person.id],
        );
        if (asInt(left[0]?.count) < 1) {
          throw new HttpError(400, "Keep at least one active developer login.");
        }
      }
      await q(`update users set active = $2 where id = $1`, [id, active]);
      await q(`delete from sessions where user_id = $1`, [id]);
      await logActivity(
        q,
        viewer.id,
        "staff.active",
        `${viewer.name} ${active ? "turned on" : "turned off"} ${person.name}.`,
      );
      return;
    }
    throw new HttpError(400, "That staff action is not available.");
  });
}
