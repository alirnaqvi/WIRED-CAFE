import { NextResponse } from "next/server";
import { clearSession } from "@/lib/auth";
import { handle } from "@/lib/http";

export async function POST(request: Request) {
  return handle(request, async () => {
    await clearSession();
    return NextResponse.json({ ok: true });
  });
}
