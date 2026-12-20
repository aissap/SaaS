import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth";
import { getProperty, updateProperty, deleteProperty } from "@/lib/data";

export const instant = false;;

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }): Promise<Response> {
  try { await requireUser(req.headers); } catch { return NextResponse.json({ error: "Unauthorized" }, { status: 401 }); }
  const { id } = await params;
  const property = getProperty(id);
  if (!property) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return NextResponse.json({ property });
}

export async function PUT(req: Request, { params }: { params: Promise<{ id: string }> }): Promise<Response> {
  try { await requireUser(req.headers); } catch { return NextResponse.json({ error: "Unauthorized" }, { status: 401 }); }
  const { id } = await params;
  const body = await req.json();
  try {
    const property = updateProperty(id, body);
    return NextResponse.json({ property });
  } catch (e: any) {
    return NextResponse.json({ error: e.message || "Failed to update" }, { status: 500 });
  }
}

export async function DELETE(req: Request, { params }: { params: Promise<{ id: string }> }): Promise<Response> {
  try { await requireUser(req.headers); } catch { return NextResponse.json({ error: "Unauthorized" }, { status: 401 }); }
  const { id } = await params;
  deleteProperty(id);
  return NextResponse.json({ ok: true });
}
