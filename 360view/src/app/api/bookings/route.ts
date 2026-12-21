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
    const booking = createBooking({
      property_id: body.property_id,
      agency_id: agency!.id,
      guest_name: body.guest_name,
      guest_email: body.guest_email,
      guest_phone: body.guest_phone,
      check_in: body.check_in,
      check_out: body.check_out,
      guests: Number(body.guests || 1),
      nights: Number(body.nights || 0),
      base_price: Number(body.base_price || 0),
      cleaning_fee: Number(body.cleaning_fee || 0),
      total_price: Number(body.total_price || 0),
      currency: body.currency || "EUR",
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
