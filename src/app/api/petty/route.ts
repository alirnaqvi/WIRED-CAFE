import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth";
import { handle, readJson } from "@/lib/http";
import { addPetty } from "@/lib/petty";

export async function POST(request: Request) {
  return handle(request, async () => {
    const user = await requireUser();
    const body = await readJson(request);
    await addPetty(user, body);
    return NextResponse.json({ ok: true });
  });
}
