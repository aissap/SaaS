import { NextResponse } from "next/server";
import { requireUser, getCurrentUser } from "@/lib/auth";
import { getBooking, updateBooking, deleteBooking } from "@/lib/data";
import { logActivity, getAgency } from "@/lib/data";

export const instant = false;;

export async function PUT(req: Request, { params }: { params: Promise<{ id: string }> }): Promise<Response> {
  try { await requireUser(req.headers); } catch { return NextResponse.json({ error: "Unauthorized" }, { status: 401 }); }
  const { id } = await params;
  const body = await req.json();
  try {
    const booking = updateBooking(id, body);
    const user = await getCurrentUser(req.headers);
    const agency = getAgency("agency_1");
    logActivity({ agency_id: agency!.id, user_id: user?.id, action: "booking_updated", subject: "booking", subject_id: id, meta: { status: body.status } });
    return NextResponse.json({ booking });
  } catch (e: any) {
    return NextResponse.json({ error: e.message || "Failed to update" }, { status: 500 });
  }
}

export async function DELETE(req: Request, { params }: { params: Promise<{ id: string }> }): Promise<Response> {
  try { await requireUser(req.headers); } catch { return NextResponse.json({ error: "Unauthorized" }, { status: 401 }); }
  const { id } = await params;
  deleteBooking(id);
  const user = await getCurrentUser(req.headers);
  const agency = getAgency("agency_1");
  logActivity({ agency_id: agency!.id, user_id: user?.id, action: "booking_deleted", subject: "booking", subject_id: id });
  return NextResponse.json({ ok: true });
}
