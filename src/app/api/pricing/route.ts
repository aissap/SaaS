import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth";
import { listPricingRules, createPricingRule, deletePricingRule } from "@/lib/data";

export const instant = false;;

export async function GET(req: Request): Promise<Response> {
  try { await requireUser(req.headers); } catch { return NextResponse.json({ error: "Unauthorized" }, { status: 401 }); }
  const { searchParams } = new URL(req.url);
  const propertyId = searchParams.get("property_id");
  if (!propertyId) return NextResponse.json({ error: "property_id required" }, { status: 400 });
  const rules = listPricingRules(propertyId);
  return NextResponse.json({ rules });
}

export async function POST(req: Request): Promise<Response> {
  try { await requireUser(req.headers); } catch { return NextResponse.json({ error: "Unauthorized" }, { status: 401 }); }
  const body = await req.json();
  try {
    const rule = createPricingRule({
      property_id: body.property_id,
      name: body.name,
      type: body.type,
      start_date: body.start_date || null,
      end_date: body.end_date || null,
      weekdays: body.weekdays || [],
      price_multiplier: Number(body.price_multiplier || 1),
      min_nights: Number(body.min_nights || 1),
      cleaning_fee: Number(body.cleaning_fee || 0),
    });
    return NextResponse.json({ rule }, { status: 201 });
  } catch (e: any) {
    return NextResponse.json({ error: e.message || "Failed to create rule" }, { status: 500 });
  }
}

export async function DELETE(req: Request): Promise<Response> {
  try { await requireUser(req.headers); } catch { return NextResponse.json({ error: "Unauthorized" }, { status: 401 }); }
  const { searchParams } = new URL(req.url);
  deletePricingRule(searchParams.get("id")!);
  return NextResponse.json({ ok: true });
}

