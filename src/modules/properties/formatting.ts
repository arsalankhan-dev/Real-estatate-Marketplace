export function formatPkr(
  pricePkr: number | null | undefined,
  purpose?: string | null,
): string | null {
  if (pricePkr === null || pricePkr === undefined || !Number.isFinite(pricePkr) || pricePkr <= 0) {
    return null;
  }

  const isRent = purpose?.trim().toLowerCase() === "for rent";
  if (isRent) {
    return `PKR ${pricePkr.toLocaleString("en-PK")} / mo`;
  }

  if (pricePkr >= 10_000_000) {
    const crore = pricePkr / 10_000_000;
    const formatted = Number.isInteger(crore) ? crore.toString() : crore.toFixed(2).replace(/\.?0+$/, "");
    return `PKR ${formatted} Crore`;
  }

  if (pricePkr >= 100_000) {
    const lac = pricePkr / 100_000;
    const formatted = Number.isInteger(lac) ? lac.toString() : lac.toFixed(2).replace(/\.?0+$/, "");
    return `PKR ${formatted} Lac`;
  }

  return `PKR ${pricePkr.toLocaleString("en-PK")}`;
}

export function parseJsonStringArray(raw: string | null | undefined): string[] {
  if (!raw) return [];
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((item): item is string => typeof item === "string" && item.trim().length > 0);
  } catch {
    return [];
  }
}

export function parseJsonRecord(raw: string | null | undefined): Record<string, unknown> {
  if (!raw) return {};
  try {
    const parsed: unknown = JSON.parse(raw);
    if (parsed !== null && typeof parsed === "object" && !Array.isArray(parsed)) {
      return parsed as Record<string, unknown>;
    }
    return {};
  } catch {
    return {};
  }
}
