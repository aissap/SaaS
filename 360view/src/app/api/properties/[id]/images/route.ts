import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth";
import { listPropertyImages } from "@/lib/data";

export const instant = false;;

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }): Promise<Response> {
  try { await requireUser(req.headers); } catch { return NextResponse.json({ error: "Unauthorized" }, { status: 401 }); }
  const { id } = await params;
  const images = listPropertyImages(id);
  return NextResponse.json({ images });
}
