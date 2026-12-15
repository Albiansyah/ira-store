export const targetKinds = {
  phone: "Pulsa, paket data, atau saldo ke HP",
  pln: "Token PLN prabayar",
  mlbb: "Mobile Legends",
  freefire: "Free Fire",
  voucher: "Voucher kode (nomor HP sebagai tujuan penyedia)",
} as const;

export type TargetKind = keyof typeof targetKinds;
export type TargetFormat = "plain" | "concat" | "dot";
export type TargetPolicy = {
  kind: TargetKind;
  format: TargetFormat;
  prefixes: string[];
  max_cost: number;
};

export type TargetCheck = {
  input: string;
  zone: string;
  destination: string;
  nickname: string | null;
  note: string;
  token: string;
};

export function isTargetKind(value: unknown): value is TargetKind {
  return typeof value === "string" && Object.hasOwn(targetKinds, value);
}

export function parseTargetPolicy(value: unknown): TargetPolicy | null {
  if (!value || typeof value !== "object") return null;
  const { kind, format, prefixes, max_cost } = value as TargetPolicy;
  if (!isTargetKind(kind) || !Array.isArray(prefixes) || prefixes.length > 30 ||
      prefixes.some(prefix => typeof prefix !== "string" || !/^08\d{2,4}$/.test(prefix)) ||
      (kind !== "phone" && prefixes.length > 0) ||
      !Number.isSafeInteger(max_cost) || max_cost < 1 || max_cost > 100_000_000 ||
      (kind === "mlbb" ? !["concat", "dot"].includes(format) : format !== "plain")) return null;
  return { kind, format, prefixes: [...new Set(prefixes)].sort(), max_cost };
}

export function normalizeTarget(policy: TargetPolicy, raw: unknown, rawZone: unknown) {
  if (typeof raw !== "string" || raw.length > 32) return null;
  const value = raw.trim();
  const zone = typeof rawZone === "string" ? rawZone.trim() : "";
  if (policy.kind !== "mlbb" && zone) return null;
  if (policy.kind === "phone" || policy.kind === "voucher") {
    if (!/^[+\d\s()-]+$/.test(value)) return null;
    const input = value.replace(/[\s()-]/g, "").replace(/^\+?62/, "0");
    if (!/^08\d{7,11}$/.test(input) ||
        (policy.prefixes.length && !policy.prefixes.some(prefix => input.startsWith(prefix)))) return null;
    return { input, zone: "", customer: input, destination: input };
  }
  if (policy.kind === "pln") {
    if (!/^\d{11,12}$/.test(value)) return null;
    return { input: value, zone: "", customer: value, destination: value };
  }
  if (policy.kind === "mlbb") {
    if (!/^\d{5,15}$/.test(value) || !/^\d{3,8}$/.test(zone)) return null;
    const customer = policy.format === "dot" ? value + "." + zone : value + zone;
    return { input: value, zone, customer, destination: value + " (" + zone + ")" };
  }
  if (!/^\d{5,20}$/.test(value)) return null;
  return { input: value, zone: "", customer: value, destination: value };
}
