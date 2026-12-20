import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth";
import { handle, readJson } from "@/lib/http";
import { addStockItem, linkStockItem, moveStock } from "@/lib/stock";

export async function POST(request: Request) {
  return handle(request, async () => {
    const user = await requireUser();
    const body = await readJson(request);
    if (body.action === "add") await addStockItem(user, body);
    else if (body.action === "link") await linkStockItem(user, body);
    else await moveStock(user, body);
    return NextResponse.json({ ok: true });
  });
}
