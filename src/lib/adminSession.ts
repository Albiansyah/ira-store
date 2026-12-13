import { createHmac, timingSafeEqual } from "node:crypto";

export const adminCookie = "istore_admin";
const duration = 8 * 60 * 60;

export function equalSecret(a: string, b: string) {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  return left.length === right.length && timingSafeEqual(left, right);
}

export function adminCredentials() {
  return {
    username: process.env.ADMIN_USERNAME,
    password: process.env.ADMIN_PASSWORD,
    secret: process.env.ADMIN_SESSION_SECRET ?? process.env.ADMIN_PASSWORD,
  };
}

export function issueAdminSession(secret: string) {
  const expiry = String(Math.floor(Date.now() / 1000) + duration);
  return { value: expiry + "." + createHmac("sha256", secret).update(expiry).digest("hex"), maxAge: duration };
}

export function hasAdminSession(value?: string) {
  const { secret } = adminCredentials();
  if (!secret || !value) return false;
  const [expiry, signature, extra] = value.split(".");
  if (extra || !expiry || !signature || !/^\d+$/.test(expiry) || Number(expiry) <= Date.now() / 1000) return false;
  return equalSecret(signature, createHmac("sha256", secret).update(expiry).digest("hex"));
}
