import { connection } from "next/server";

export const ZONE = "Asia/Karachi";

export async function live() {
  await connection();
}

export function karachiDate(now = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
}

export function formatWhen(value: string | Date): string {
  const date = value instanceof Date ? value : new Date(value);
  return new Intl.DateTimeFormat("en-PK", {
    timeZone: ZONE,
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  }).format(date);
}

export function formatDay(iso: string): string {
  const [year, month, day] = iso.split("-").map(Number);
  if (!year || !month || !day) return iso;
  return new Intl.DateTimeFormat("en-PK", {
    timeZone: ZONE,
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(new Date(Date.UTC(year, month - 1, day, 12)));
}

export function formatTodayLabel(now = new Date()): string {
  return new Intl.DateTimeFormat("en-PK", {
    timeZone: ZONE,
    weekday: "long",
    day: "numeric",
    month: "long",
  }).format(now);
}

export function isIsoDate(value: string | undefined): value is string {
  return !!value && /^\d{4}-\d{2}-\d{2}$/.test(value);
}

export function parseRange(from: string | undefined, to: string | undefined) {
  const today = karachiDate();
  let start = isIsoDate(from) ? from : today;
  let end = isIsoDate(to) ? to : today;
  if (start > end) {
    const swap = start;
    start = end;
    end = swap;
  }
  const startMs = Date.parse(`${start}T00:00:00Z`);
  const endMs = Date.parse(`${end}T00:00:00Z`);
  const days = (endMs - startMs) / 86_400_000;
  if (!Number.isFinite(days) || days > 366) {
    throw new Error("Pick a range of a year or less.");
  }
  return { from: start, to: end };
}
