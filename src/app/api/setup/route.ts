import { NextResponse } from "next/server";
import {
  assertPassword,
  assertUsername,
  hashPassword,
  logActivity,
  startSession,
  userCount,
} from "@/lib/auth";
import { withTransaction } from "@/lib/db";
import { handle, HttpError, readJson, text } from "@/lib/http";

const ROLES = ["developer", "superadmin", "cashier", "cashier", "cashier"] as const;

export async function POST(request: Request) {
  return handle(request, async () => {
    if ((await userCount()) > 0) {
      throw new HttpError(400, "The register is already set up. Sign in instead.");
    }
    const body = await readJson(request);
    if (!Array.isArray(body.people) || body.people.length !== 5) {
      throw new HttpError(400, "Set up all five people.");
    }
    const people = body.people.map((person, index) => {
      if (!person || typeof person !== "object") throw new HttpError(400, "Each person needs a name.");
      const row = person as Record<string, unknown>;
      return {
        role: ROLES[index],
        name: text(row.name, "Name", 2, 60),
        username: assertUsername(row.username),
        password: assertPassword(row.password),
      };
    });
    const usernames = new Set(people.map((person) => person.username));
    if (usernames.size !== 5) throw new HttpError(400, "Each person needs a different username.");
    const hashes = await Promise.all(people.map((person) => hashPassword(person.password)));
    const developerId = crypto.randomUUID();
    await withTransaction(async (q) => {
      for (const [index, person] of people.entries()) {
        await q(
          `insert into users (id, name, username, password_hash, role) values ($1, $2, $3, $4, $5)`,
          [
            index === 0 ? developerId : crypto.randomUUID(),
            person.name,
            person.username,
            hashes[index],
            person.role,
          ],
        );
      }
      await logActivity(q, developerId, "setup", "WIRED Cafe register was set up with five logins.");
    });
    await startSession(developerId);
    return NextResponse.json({ ok: true });
  });
}
