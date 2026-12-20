import { NextResponse } from "next/server";
import { ADMIN_ROLES, requireUser } from "@/lib/auth";
import { handle, readJson } from "@/lib/http";
import { discardHeld, voidOrder } from "@/lib/orders";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  return handle(request, async () => {
    const { id } = await context.params;
    const body = await readJson(request);
    if (body.action === "discard") {
      const user = await requireUser();
      await discardHeld(user, id);
      return NextResponse.json({ ok: true });
    }
    const user = await requireUser(ADMIN_ROLES);
    await voidOrder(user, id, body.reason);
    return NextResponse.json({ ok: true });
  });
}
