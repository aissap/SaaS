import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";

export const instant = false;;

export async function GET(req: Request): Promise<Response> {
  const user = await getCurrentUser(req.headers);
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  return NextResponse.json({ user: { id: user.id, email: user.email, role: user.role, name: user.name, agency_id: user.agency_id } });
}
