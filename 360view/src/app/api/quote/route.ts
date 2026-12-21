import { NextResponse } from "next/server";
import { quotePrice } from "@/lib/pricing";
import { getProperty } from "@/lib/data";

export const instant = false;;

export async function GET(req: Request): Promise<Response> {
  const { searchParams } = new URL(req.url);
  const propertyId = searchParams.get("property_id");
  const checkIn = searchParams.get("check_in");
  const checkOut = searchParams.get("check_out");
  if (!propertyId || !checkIn || !checkOut) {
    return NextResponse.json({ error: "Missing parameters" }, { status: 400 });
  }
  const property = getProperty(propertyId);
  if (!property) return NextResponse.json({ error: "Not found" }, { status: 404 });
  try {
    const quote = quotePrice(propertyId, checkIn, checkOut, property.price_per_night);
    return NextResponse.json(quote);
  } catch (e: any) {
    return NextResponse.json({ error: e.message || "Quote failed" }, { status: 400 });
  }
}
