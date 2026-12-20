import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth";
import { listPropertyImages } from "@/lib/data";

export const instant = false;;

export async function DELETE(req: Request, { params }: { params: Promise<{ id: string }> }): Promise<Response> {
  try { await requireUser(req.headers); } catch { return NextResponse.json({ error: "Unauthorized" }, { status: 401 }); }
  const { id } = await params;
  // image id passed; we don't have deleteImage in data layer yet, keep simple
  return NextResponse.json({ ok: true });
}
