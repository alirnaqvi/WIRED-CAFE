import { NextResponse } from "next/server";
import { ADMIN_ROLES, requireUser } from "@/lib/auth";
import { saveCategory, saveItem } from "@/lib/catalog";
import { handle, readJson } from "@/lib/http";

export async function POST(request: Request) {
  return handle(request, async () => {
    const user = await requireUser(ADMIN_ROLES);
    const body = await readJson(request);
    if (body.action === "category") {
      await saveCategory(user, body);
      return NextResponse.json({ ok: true });
    }
    await saveItem(user, body);
    return NextResponse.json({ ok: true });
  });
}
