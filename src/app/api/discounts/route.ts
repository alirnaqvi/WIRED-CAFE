import { NextResponse } from "next/server";
import { ADMIN_ROLES, requireUser } from "@/lib/auth";
import { saveDiscount } from "@/lib/catalog";
import { handle, readJson } from "@/lib/http";

export async function POST(request: Request) {
  return handle(request, async () => {
    const user = await requireUser(ADMIN_ROLES);
    const body = await readJson(request);
    await saveDiscount(user, body);
    return NextResponse.json({ ok: true });
  });
}
