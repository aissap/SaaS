import crypto from "node:crypto";

const SALT_LEN = 16;
const KEY_LEN = 64;
const COST = 16384; // scrypt N parameter

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(SALT_LEN).toString("hex");
  const derived = crypto.scryptSync(password, salt, KEY_LEN, { N: COST });
  return `${salt}:${derived.toString("hex")}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const [saltHex, keyHex] = stored.split(":");
  if (!saltHex || !keyHex) return false;
  const salt = Buffer.from(saltHex, "hex");
  const key = Buffer.from(keyHex, "hex");
  const derived = crypto.scryptSync(password, salt, KEY_LEN, { N: COST });
  return crypto.timingSafeEqual(key, derived);
}

const SESSION_SECRET = process.env.SESSION_SECRET || "dev-secret-change-me-32-chars";

export function signSession(payload: Record<string, unknown>): string {
  const data = JSON.stringify(payload);
  const hmac = crypto
    .createHmac("sha256", SESSION_SECRET)
    .update(data)
    .digest("hex");
  return `${Buffer.from(data).toString("base64url")}.${hmac}`;
}

export function verifySession<T = Record<string, unknown>>(token: string): T | null {
  try {
    const [payloadB64, sig] = token.split(".");
    if (!payloadB64 || !sig) return null;
    const expected = crypto
      .createHmac("sha256", SESSION_SECRET)
      .update(payloadB64)
      .digest("hex");
    if (!crypto.timingSafeEqual(Buffer.from(sig, "hex"), Buffer.from(expected, "hex"))) {
      return null;
    }
    const json = Buffer.from(payloadB64, "base64url").toString("utf8");
    return JSON.parse(json) as T;
  } catch {
    return null;
  }
}
