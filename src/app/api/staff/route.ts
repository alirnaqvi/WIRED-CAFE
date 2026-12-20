import { NextResponse } from "next/server";
import { ADMIN_ROLES, requireUser } from "@/lib/auth";
import { handle, readJson } from "@/lib/http";
import { createStaff, updateStaff } from "@/lib/staff";

export async function POST(request: Request) {
  return handle(request, async () => {
    const user = await requireUser(ADMIN_ROLES);
    const body = await readJson(request);
    if (body.action === "create") {
      await createStaff(user, body);
      return NextResponse.json({ ok: true });
    }
    await updateStaff(user, body);
    return NextResponse.json({ ok: true });
  });
}
