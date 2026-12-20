import { NextResponse } from "next/server";
import {
  assertUsername,
  clearAttempts,
  findLogin,
  markFailedLogin,
  startSession,
  verifyPassword,
} from "@/lib/auth";
import { sql } from "@/lib/db";
import { handle, HttpError, readJson } from "@/lib/http";

export async function POST(request: Request) {
  return handle(request, async () => {
    const body = await readJson(request);
    const username = assertUsername(body.username);
    const password = typeof body.password === "string" ? body.password : "";
    const user = await findLogin(username);
    if (!user || !user.active || !(await verifyPassword(password, user.password_hash))) {
      markFailedLogin(username);
      throw new HttpError(401, "That username or password is wrong.");
    }
    clearAttempts(username);
    await startSession(user.id);
    await sql(
      `insert into activity (id, user_id, action, detail) values ($1, $2, 'login', $3)`,
      [crypto.randomUUID(), user.id, `${user.name} signed in.`],
    );
    return NextResponse.json({
      ok: true,
      role: user.role,
    });
  });
}
