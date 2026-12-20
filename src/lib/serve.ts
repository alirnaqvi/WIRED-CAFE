export const EXTRA_SHOT_PAISA = 10000;

export type CupOz = 8 | 12;
export type Temperature = "hot" | "iced";
export type IceStyle = "cubed" | "blended";
export type Sugar = "regular" | "less" | "none";

export type Serve = {
  sizeOz: CupOz;
  temperature: Temperature;
  ice: IceStyle | null;
  sugar: Sugar;
  extraShot: boolean;
};

export function cupOzFor(temperature: Temperature): CupOz {
  return temperature === "iced" ? 12 : 8;
}

export function defaultServe(): Serve {
  return {
    sizeOz: 8,
    temperature: "hot",
    ice: null,
    sugar: "regular",
    extraShot: false,
  };
}

export function normalizeServe(serve: Serve): Serve {
  const sizeOz = cupOzFor(serve.temperature);
  if (serve.temperature === "hot") return { ...serve, sizeOz, ice: null };
  return { ...serve, sizeOz, ice: serve.ice === "blended" ? "blended" : "cubed" };
}

export function serveUpcharge(serve: Serve): number {
  return normalizeServe(serve).extraShot ? EXTRA_SHOT_PAISA : 0;
}

export function serveLabel(serve: Serve): string {
  const ready = normalizeServe(serve);
  const parts = [`${ready.sizeOz} oz`, ready.temperature === "hot" ? "Hot" : "Iced"];
  if (ready.temperature === "iced") parts.push(ready.ice === "blended" ? "Blended" : "Cubed");
  if (ready.sugar === "less") parts.push("Less sugar");
  if (ready.sugar === "none") parts.push("No sugar");
  if (ready.extraShot) parts.push("Extra shot");
  return parts.join(" · ");
}

export function serveKey(serve: Serve | null): string {
  if (!serve) return "";
  const ready = normalizeServe(serve);
  return [ready.sizeOz, ready.temperature, ready.ice ?? "", ready.sugar, ready.extraShot ? "shot" : ""].join("|");
}

export function parseServe(value: unknown, required: boolean): Serve | null {
  if (value == null) {
    if (required) throw new Error("Choose how this coffee is served.");
    return null;
  }
  if (typeof value !== "object") throw new Error("That coffee serve is invalid.");
  const row = value as Record<string, unknown>;
  if (row.temperature !== "hot" && row.temperature !== "iced") throw new Error("Choose hot or iced.");
  let ice: IceStyle | null = null;
  if (row.temperature === "iced") {
    if (row.ice !== "cubed" && row.ice !== "blended") throw new Error("Choose cubed or blended ice.");
    ice = row.ice;
  }
  if (row.sugar !== "regular" && row.sugar !== "less" && row.sugar !== "none") {
    throw new Error("Choose a sugar level.");
  }
  return normalizeServe({
    sizeOz: cupOzFor(row.temperature),
    temperature: row.temperature,
    ice,
    sugar: row.sugar,
    extraShot: row.extraShot === true,
  });
}
