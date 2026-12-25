import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth";
import { getAgency, updateAgency } from "@/lib/data";

export const instant = false;;

export async function GET(): Promise<Response> {
  const agency = getAgency("agency_1");
  if (!agency) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return NextResponse.json({ agency });
}

export async function PUT(req: Request): Promise<Response> {
  try { await requireUser(req.headers); } catch { return NextResponse.json({ error: "Unauthorized" }, { status: 401 }); }
  const body = await req.json();
  try {
    const agency = updateAgency("agency_1", {
      name: body.name,
      description: body.description,
      currency: body.currency,
      brand_color: body.brand_color,
      logo_url: body.logo_url,
    });
    return NextResponse.json({ agency });
  } catch (e: any) {
    return NextResponse.json({ error: e.message || "Failed to update agency" }, { status: 500 });
  }
}
