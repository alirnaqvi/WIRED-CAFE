import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth";
import { handle, readJson } from "@/lib/http";
import { closeShift, openShift } from "@/lib/shifts";

export async function POST(request: Request) {
  return handle(request, async () => {
    const user = await requireUser();
    const body = await readJson(request);
    if (body.action === "open") {
      const shift = await openShift(user, body.float);
      return NextResponse.json({ ok: true, shift });
    }
    if (body.action === "close") {
      const shift = await closeShift(user, body.counted, body.note);
      return NextResponse.json({ ok: true, shift });
    }
    return NextResponse.json({ error: "Choose open or close." }, { status: 400 });
  });
}
