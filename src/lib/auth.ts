import { verifySession, signSession } from "./crypto";
import { getDb, normalizeRow } from "./db";
import type { User, AuthSession } from "./types";

const SESSION_COOKIE = "360view_session";

export function getSessionCookie(headers: Headers): string | undefined {
  const cookie = headers.get("cookie");
  if (!cookie) return undefined;
  const match = cookie.match(new RegExp(`(?:^|; )${SESSION_COOKIE}=([^;]+)`));
  return match ? match[1] : undefined;
}

export async function getCurrentUser(headers: Headers): Promise<User | null> {
  const token = getSessionCookie(headers);
  if (!token) return null;
  const session = verifySession<AuthSession>(token);
  if (!session) return null;
  const db = getDb();
  const row = db
    .prepare("SELECT * FROM users WHERE id = ?")
    .get(session.userId);
  if (!row) return null;
  return normalizeRow<User>(row);
}

export async function requireUser(headers: Headers): Promise<User> {
  const user = await getCurrentUser(headers);
  if (!user) throw new Error("Unauthorized");
  return user;
}

export function createSessionToken(user: User): string {
  return signSession({
    userId: user.id,
    email: user.email,
    role: user.role,
    agencyId: user.agency_id,
  });
}

export function setSessionCookie(value: string): string {
  return `${SESSION_COOKIE}=${value}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${60 * 60 * 24 * 7}`;
}

export function clearSessionCookie(): string {
  return `${SESSION_COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`;
}

export function isOwner(user: User): boolean {
  return user.role === "owner";
}
