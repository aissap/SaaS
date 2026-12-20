import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth";
import { listBlackouts, createBlackout, deleteBlackout, getAgency } from "@/lib/data";

export const instant = false;;

export async function GET(req: Request): Promise<Response> {
  try { await requireUser(req.headers); } catch { return NextResponse.json({ error: "Unauthorized" }, { status: 401 }); }
  const { searchParams } = new URL(req.url);
  const propertyId = searchParams.get("property_id");
  if (!propertyId) return NextResponse.json({ error: "property_id required" }, { status: 400 });
  const blackouts = listBlackouts(propertyId);
  return NextResponse.json({ blackouts });
}

export async function POST(req: Request): Promise<Response> {
  try { await requireUser(req.headers); } catch { return NextResponse.json({ error: "Unauthorized" }, { status: 401 }); }
  const body = await req.json();
  try {
    const blackout = createBlackout({
      property_id: body.property_id,
      start_date: body.start_date,
      end_date: body.end_date,
      reason: body.reason,
    });
    return NextResponse.json({ blackout }, { status: 201 });
  } catch (e: any) {
    return NextResponse.json({ error: e.message || "Failed to create blackout" }, { status: 500 });
  }
}

export async function DELETE(req: Request): Promise<Response> {
  try { await requireUser(req.headers); } catch { return NextResponse.json({ error: "Unauthorized" }, { status: 401 }); }
  const { searchParams } = new URL(req.url);
  deleteBlackout(searchParams.get("id")!);
  return NextResponse.json({ ok: true });
}

