import {
  scrypt as scryptCallback,
  randomBytes,
  createHmac,
  timingSafeEqual,
} from "node:crypto";
import { promisify } from "node:util";
const scrypt = promisify(scryptCallback);
export async function hashPassword(password) {
  const salt = randomBytes(16).toString("hex");
  const key = await scrypt(password, salt, 64);
  return `scrypt$${salt}$${key.toString("hex")}`;
}
export async function verifyPassword(password, hash) {
  if (typeof password !== "string" || password.length > 128) return false;
  const [type, salt, value] = String(hash || "").split("$");
  if (type !== "scrypt" || !salt || !value) return false;
  const expected = Buffer.from(value, "hex"),
    actual = await scrypt(password, salt, 64);
  return expected.length === actual.length && timingSafeEqual(expected, actual);
}
const mac = (text, secret) =>
  createHmac("sha256", secret).update(text).digest("base64url");
export function cookieName(dev = false) {
  return dev ? "choquer_crm_dev" : "__Host-choquer_crm";
}
export function makeSession(account, user, secret, now = Date.now()) {
  if (!secret || secret.length < 32)
    throw Error("Session configuration missing");
  const body = Buffer.from(
    JSON.stringify({
      account,
      exp: now + 8 * 60 * 60 * 1000,
      version: mac(user.hash, secret).slice(0, 20),
      nonce: randomBytes(16).toString("hex"),
    }),
  ).toString("base64url");
  return `${body}.${mac(body, secret)}`;
}
export function readSession(cookie, users, secret, now = Date.now()) {
  try {
    if (!secret || secret.length < 32) return null;
    const [body, signature, ...extra] = String(cookie || "").split(".");
    if (extra.length || !body || !signature) return null;
    const expected = Buffer.from(mac(body, secret)),
      actual = Buffer.from(signature);
    if (expected.length !== actual.length || !timingSafeEqual(expected, actual))
      return null;
    const data = JSON.parse(Buffer.from(body, "base64url"));
    const user = Object.hasOwn(users, data.account)
      ? users[data.account]
      : null;
    if (
      !user ||
      !Number.isFinite(data.exp) ||
      data.exp <= now ||
      data.exp > now + 8 * 60 * 60 * 1000 ||
      data.version !== mac(user.hash, secret).slice(0, 20)
    )
      return null;
    return {
      account: data.account,
      label: user.label,
      role: user.role || "client",
    };
  } catch {
    return null;
  }
}
export function sessionCookie(value, dev = false, maxAge = 28800) {
  return `${cookieName(dev)}=${value}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${maxAge}${dev ? "" : "; Secure"}`;
}
export function fromCookie(req, dev = false) {
  const key = cookieName(dev) + "=";
  return (
    String(req.headers.cookie || "")
      .split(";")
      .map((s) => s.trim())
      .find((s) => s.startsWith(key))
      ?.slice(key.length) || ""
  );
}
export async function bodyJSON(req, limit = 16384) {
  if (req.body !== undefined) {
    const value =
      typeof req.body === "string" ? req.body : JSON.stringify(req.body);
    if (Buffer.byteLength(value) > limit)
      throw Object.assign(Error("Request too large"), { status: 413 });
    return JSON.parse(value);
  }
  let length = 0;
  const chunks = [];
  for await (const part of req) {
    const b = Buffer.isBuffer(part) ? part : Buffer.from(part);
    length += b.length;
    if (length > limit)
      throw Object.assign(Error("Request too large"), { status: 413 });
    chunks.push(b);
  }
  return JSON.parse(Buffer.concat(chunks).toString("utf8") || "{}");
}
export function permittedOrigin(req, env) {
  const allowed = new Set(
    String(env.CRM_ALLOWED_ORIGINS || "")
      .split(",")
      .map((s) => s.trim()),
  );
  if (env.VERCEL_URL) allowed.add("https://" + env.VERCEL_URL);
  return (
    allowed.has(req.headers.origin) &&
    req.headers["sec-fetch-site"] !== "cross-site"
  );
}
export const privateHeaders = {
  "Cache-Control": "private, no-store, max-age=0",
  Vary: "Cookie",
  "X-Robots-Tag": "noindex, nofollow",
  "X-Content-Type-Options": "nosniff",
  "X-Frame-Options": "DENY",
  "Referrer-Policy": "strict-origin-when-cross-origin",
};
