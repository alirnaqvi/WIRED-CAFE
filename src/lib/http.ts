import { NextResponse } from "next/server";

export class HttpError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export function assertWrite(request: Request): NextResponse | null {
  const site = request.headers.get("sec-fetch-site");
  if (site) {
    if (site !== "same-origin" && site !== "none") {
      return NextResponse.json({ error: "Cross-site request blocked." }, { status: 403 });
    }
    return null;
  }
  const origin = request.headers.get("origin");
  if (!origin || origin === "null") {
    return NextResponse.json({ error: "This request needs an origin." }, { status: 403 });
  }
  return null;
}

export async function handle(request: Request, fn: () => Promise<NextResponse>) {
  const blocked = assertWrite(request);
  if (blocked) return blocked;
  try {
    return await fn();
  } catch (error) {
    if (error instanceof HttpError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    console.error(error instanceof Error ? error.message : "register error");
    return NextResponse.json(
      { error: "The register hit an unexpected error." },
      { status: 500 },
    );
  }
}

export async function readJson(request: Request): Promise<Record<string, unknown>> {
  let value: unknown;
  try {
    value = await request.json();
  } catch {
    throw new HttpError(400, "The request body has to be JSON.");
  }
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new HttpError(400, "The request body has to be an object.");
  }
  return value as Record<string, unknown>;
}

export function text(value: unknown, label: string, min = 1, max = 80): string {
  if (typeof value !== "string") throw new HttpError(400, `Enter ${label}.`);
  const trimmed = value.trim();
  if (trimmed.length < min || trimmed.length > max) {
    throw new HttpError(400, `${label} needs to be ${min}–${max} characters.`);
  }
  return trimmed;
}
