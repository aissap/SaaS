import { NextResponse } from "next/server";
import { requireUser, getCurrentUser } from "@/lib/auth";
import { listBookings, createBooking, getAgency } from "@/lib/data";
import { logActivity } from "@/lib/data";

export const instant = false;;

export async function GET(req: Request): Promise<Response> {
  try { await requireUser(req.headers); } catch { return NextResponse.json({ error: "Unauthorized" }, { status: 401 }); }
  const { searchParams } = new URL(req.url);
  const propertyId = searchParams.get("property_id") || undefined;
  const status = searchParams.get("status") || undefined;
  const agency = getAgency("agency_1");
  const bookings = listBookings(propertyId, status);
  return NextResponse.json({ bookings });
}

export async function POST(req: Request): Promise<Response> {
  let user;
  try { user = await getCurrentUser(req.headers); } catch {}
  const body = await req.json();
  const agency = getAgency("agency_1");
  try {
    const { getProperty, isDateAvailable, quotePrice } = await import("@/lib/data");
    const property = getProperty(body.property_id);
    if (!property) {
      return NextResponse.json({ error: "Property not found" }, { status: 404 });
    }
    if (!body.check_in || !body.check_out) {
      return NextResponse.json({ error: "check_in and check_out required" }, { status: 400 });
    }
    if (body.check_out <= body.check_in) {
      return NextResponse.json({ error: "check_out must be after check_in" }, { status: 400 });
    }
    if (Number(body.guests) > property.max_guests) {
      return NextResponse.json({ error: `This property allows a maximum of ${property.max_guests} guests` }, { status: 400 });
    }
    if (!isDateAvailable(body.property_id, body.check_in, body.check_out)) {
      return NextResponse.json({ error: "Those dates are not available for this property" }, { status: 409 });
    }
    let quote = { base_price: 0, cleaning_fee: 0, total_price: 0, nights: 0 };
    if (body.base_price === undefined) {
      try {
        quote = quotePrice(body.property_id, body.check_in, body.check_out, property.price_per_night);
      } catch {
        quote = { base_price: 0, cleaning_fee: 0, total_price: 0, nights: 0 };
      }
    }
    const booking = createBooking({
      property_id: body.property_id,
      agency_id: agency!.id,
      guest_name: body.guest_name,
      guest_email: body.guest_email,
      guest_phone: body.guest_phone,
      check_in: body.check_in,
      check_out: body.check_out,
      guests: Number(body.guests || 1),
      nights: quote.nights || Number(body.nights || 0),
      base_price: quote.base_price || Number(body.base_price || 0),
      cleaning_fee: quote.cleaning_fee || Number(body.cleaning_fee || 0),
      total_price: quote.total_price || Number(body.total_price || 0),
      currency: body.currency || property.currency || "EUR",
      status: body.status || "pending",
      source: user ? "staff" : "guest",
      staff_user_id: user?.id,
      note: body.note,
    });
    logActivity({ agency_id: agency!.id, user_id: user?.id, action: "booking_created", subject: "booking", subject_id: booking.id, meta: { guest: booking.guest_name } });
    return NextResponse.json({ booking }, { status: 201 });
  } catch (e: any) {
    return NextResponse.json({ error: e.message || "Failed to create booking" }, { status: 500 });
  }
}
