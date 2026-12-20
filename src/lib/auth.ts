import { createHash, randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { cookies } from "next/headers";
import { cache } from "react";
import { redirect } from "next/navigation";
import { sql, type Sql } from "@/lib/db";
import { HttpError } from "@/lib/http";
import { live } from "@/lib/time";
import { type Role } from "@/lib/roles";

export type { Role } from "@/lib/roles";
export { ADMIN_ROLES, isAdmin, roleLabel } from "@/lib/roles";

const scryptAsync = promisify(scrypt);
export const SESSION_COOKIE = "wired_session";
const SESSION_MS = 14 * 60 * 60 * 1000;

export type User = {
  id: string;
  name: string;
  username: string;
  role: Role;
  active: boolean;
};

type UserRow = {
  id: string;
  name: string;
  username: string;
  role: Role;
  active: boolean;
  password_hash?: string;
};

const attempts = new Map<string, { count: number; since: number }>();

export async function hashPassword(password: string) {
  const salt = randomBytes(16).toString("hex");
  const derived = (await scryptAsync(password, salt, 64)) as Buffer;
  return `scrypt$${salt}$${derived.toString("hex")}`;
}

export async function verifyPassword(password: string, stored: string) {
  const [algo, salt, hex] = stored.split("$");
  if (algo !== "scrypt" || !salt || !hex) return false;
  const derived = (await scryptAsync(password, salt, 64)) as Buffer;
  const expected = Buffer.from(hex, "hex");
  if (expected.length !== derived.length) return false;
  return timingSafeEqual(expected, derived);
}

export function assertPassword(password: unknown): string {
  if (typeof password !== "string" || password.length < 8 || password.length > 72) {
    throw new HttpError(400, "Passwords need 8 to 72 characters.");
  }
  return password;
}

export function assertUsername(username: unknown): string {
  if (typeof username !== "string") throw new HttpError(400, "Enter a username.");
  const value = username.trim().toLowerCase();
  if (!/^[a-z0-9][a-z0-9._]{1,30}[a-z0-9]$/.test(value)) {
    throw new HttpError(
      400,
      "Usernames use letters, numbers, dots, and are 3–32 characters.",
    );
  }
  return value;
}

function noteAttempt(key: string) {
  const now = Date.now();
  const current = attempts.get(key);
  if (!current || now - current.since > 15 * 60 * 1000) {
    attempts.set(key, { count: 1, since: now });
    return;
  }
  current.count += 1;
  if (current.count > 8) {
    throw new HttpError(429, "Too many tries. Wait a few minutes and try again.");
  }
}

export function clearAttempts(key: string) {
  attempts.delete(key);
}

export function guardAttempts(key: string) {
  const current = attempts.get(key);
  if (current && Date.now() - current.since < 15 * 60 * 1000 && current.count > 8) {
    throw new HttpError(429, "Too many tries. Wait a few minutes and try again.");
  }
}

export const userCount = cache(async () => {
  const rows = await sql<{ count: string | number }>("select count(*)::int as count from users");
  const count = rows[0]?.count ?? 0;
  return typeof count === "number" ? count : Number(count);
});

export const currentUser = cache(async (): Promise<User | null> => {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (!token) return null;
  const hash = createHash("sha256").update(token).digest("hex");
  const rows = await sql<UserRow>(
    `select u.id, u.name, u.username, u.role, u.active
     from sessions s
     join users u on u.id = s.user_id
     where s.token_hash = $1 and s.expires_at > now() and u.active = true`,
    [hash],
  );
  return rows[0] ?? null;
});

export async function requireUser(roles?: Role[]): Promise<User> {
  const user = await currentUser();
  if (!user) throw new HttpError(401, "Sign in to use the register.");
  if (roles && !roles.includes(user.role)) {
    throw new HttpError(403, "Your login cannot do that.");
  }
  return user;
}

export const requirePageUser = cache(async (roles?: Role[]): Promise<User> => {
  await live();
  const user = await currentUser();
  if (user) {
    if (roles && !roles.includes(user.role)) {
      redirect(user.role === "cashier" ? "/counter" : "/today");
    }
    return user;
  }
  if ((await userCount()) === 0) redirect("/setup");
  redirect("/login");
});

export async function startSession(userId: string) {
  const token = randomBytes(32).toString("base64url");
  const hash = createHash("sha256").update(token).digest("hex");
  const expires = new Date(Date.now() + SESSION_MS);
  await sql(
    `insert into sessions (id, user_id, token_hash, expires_at) values ($1, $2, $3, $4)`,
    [crypto.randomUUID(), userId, hash, expires.toISOString()],
  );
  const jar = await cookies();
  jar.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    expires,
  });
}

export async function clearSession() {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (token) {
    const hash = createHash("sha256").update(token).digest("hex");
    await sql("delete from sessions where token_hash = $1", [hash]);
  }
  jar.set(SESSION_COOKIE, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 0,
  });
}

export async function logActivity(
  q: Sql,
  userId: string | null,
  action: string,
  detail: string,
) {
  await q(
    `insert into activity (id, user_id, action, detail) values ($1, $2, $3, $4)`,
    [crypto.randomUUID(), userId, action, detail.slice(0, 400)],
  );
}

export async function findLogin(username: string) {
  guardAttempts(username);
  const rows = await sql<UserRow & { password_hash: string }>(
    `select id, name, username, role, active, password_hash from users where username = $1`,
    [username],
  );
  return rows[0] ?? null;
}

export function markFailedLogin(username: string) {
  noteAttempt(username);
}
