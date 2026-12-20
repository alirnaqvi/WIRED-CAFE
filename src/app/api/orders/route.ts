import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth";
import { handle, readJson } from "@/lib/http";
import { holdOrder, listHeld, payOrder } from "@/lib/orders";

export async function GET() {
  try {
    await requireUser();
    return NextResponse.json({ held: await listHeld() });
  } catch (error) {
    const status = error instanceof Error && "status" in error ? Number(error.status) : 500;
    const message = error instanceof Error ? error.message : "The register hit an unexpected error.";
    return NextResponse.json({ error: message }, { status: status || 500 });
  }
}

export async function POST(request: Request) {
  return handle(request, async () => {
    const user = await requireUser();
    const body = await readJson(request);
    if (body.action === "hold") {
      const held = await holdOrder(user, body);
      return NextResponse.json({ ok: true, ...held });
    }
    const paid = await payOrder(user, body);
    return NextResponse.json({ ok: true, ...paid });
  });
}
