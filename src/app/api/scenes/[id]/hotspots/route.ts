import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth";
import { listHotspots, createHotspot, deleteHotspot } from "@/lib/data";

export const instant = false;;

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }): Promise<Response> {
  try { await requireUser(req.headers); } catch { return NextResponse.json({ error: "Unauthorized" }, { status: 401 }); }
  const { id } = await params;
  const hotspots = listHotspots(id);
  return NextResponse.json({ hotspots });
}

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }): Promise<Response> {
  try { await requireUser(req.headers); } catch { return NextResponse.json({ error: "Unauthorized" }, { status: 401 }); }
  const { id } = await params;
  const body = await req.json();
  try {
    const hotspot = createHotspot({
      scene_id: id,
      type: body.type,
      yaw: Number(body.yaw || 0),
      pitch: Number(body.pitch || 0),
      target_scene_id: body.target_scene_id,
      title: body.title,
      content: body.content,
      image_url: body.image_url,
      order_index: Number(body.order_index || 0),
    });
    return NextResponse.json({ hotspot }, { status: 201 });
  } catch (e: any) {
    return NextResponse.json({ error: e.message || "Failed to create hotspot" }, { status: 500 });
  }
}

export async function DELETE(req: Request, { params }: { params: Promise<{ id: string }> }): Promise<Response> {
  try { await requireUser(req.headers); } catch { return NextResponse.json({ error: "Unauthorized" }, { status: 401 }); }
  const { id } = await params;
  deleteHotspot(id);
  return NextResponse.json({ ok: true });
}
