import { NextResponse } from "next/server";
import { clearSessionCookie } from "@/lib/auth";

export const instant = false;;

export async function POST(): Promise<Response> {
  return NextResponse.json({ ok: true }, {
    headers: { "Set-Cookie": clearSessionCookie() },
  });
}
