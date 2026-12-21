import { NextResponse } from "next/server";
import { getUserByEmail, createUser } from "@/lib/data";
import { verifyPassword } from "@/lib/crypto";
import { createSessionToken, setSessionCookie } from "@/lib/auth";

export const instant = false;;

export async function POST(req: Request): Promise<Response> {
  try {
    const { email, password } = await req.json();
    if (!email || !password) {
      return NextResponse.json({ error: "Email and password required" }, { status: 400 });
    }
    const user = getUserByEmail(email);
    if (!user || !(await verifyPassword(password, user.password_hash))) {
      return NextResponse.json({ error: "Invalid credentials" }, { status: 401 });
    }
    const token = createSessionToken(user);
    return NextResponse.json({ ok: true }, {
      headers: { "Set-Cookie": setSessionCookie(token) },
    });
  } catch {
    return NextResponse.json({ error: "Login failed" }, { status: 500 });
  }
}

export async function GET(req: Request): Promise<Response> {
  // Allow registration-less demo: if no users exist, create them
  return NextResponse.json({ ok: true });
}
