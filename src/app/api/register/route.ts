import { NextResponse } from "next/server";
import { createUser } from "@/lib/data";

export const instant = false;;

export async function POST(req: Request): Promise<Response> {
  try {
    const { email, password, role = "agent", name } = await req.json();
    if (!email || !password) {
      return NextResponse.json({ error: "Email and password required" }, { status: 400 });
    }
    // Single-tenant: first user becomes owner, subsequent users are agents
    const existingAgency = await (async () => {
      const { getAgency } = await import("@/lib/data");
      return getAgency("agency_1");
    })();
    const agencyId = existingAgency?.id || "agency_1";
    const user = createUser({ agency_id: agencyId, email, password, role, name });
    return NextResponse.json({ ok: true, user: { id: user.id, email: user.email, role: user.role } });
  } catch (e: any) {
    return NextResponse.json({ error: e.message || "Registration failed" }, { status: 500 });
  }
}
