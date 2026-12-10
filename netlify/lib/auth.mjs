import { env } from "./env.mjs";
import { timingSafeEqual } from "node:crypto";
export const checkPassword = (req) => {
  const real = env("ADMIN_PASSWORD") || "", given = req.headers.get("x-admin-password") || "";
  if (!real || !given) return false;
  const a = Buffer.from(given), b = Buffer.from(real);
  return a.length === b.length && timingSafeEqual(a, b);
};
