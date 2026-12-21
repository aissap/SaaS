import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth";
import { listScenes, createScene, getProperty } from "@/lib/data";

export const instant = false;;

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }): Promise<Response> {
  try { await requireUser(req.headers); } catch { return NextResponse.json({ error: "Unauthorized" }, { status: 401 }); }
  const { id } = await params;
  const scenes = listScenes(id);
  return NextResponse.json({ scenes });
}

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }): Promise<Response> {
  try { await requireUser(req.headers); } catch { return NextResponse.json({ error: "Unauthorized" }, { status: 401 }); }
  const { id } = await params;
  const property = getProperty(id);
  if (!property) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const body = await req.json();
  try {
    const scene = createScene({
      property_id: id,
      title: body.title,
      description: body.description,
      image_url: body.image_url,
      thumbnail_url: body.thumbnail_url,
      yaw: Number(body.yaw || 0),
      pitch: Number(body.pitch || 0),
      hfov: Number(body.hfov || 100),
      pitch_min: Number(body.pitch_min || -90),
      pitch_max: Number(body.pitch_max || 90),
      order_index: Number(body.order_index || 0),
      is_cover: !!body.is_cover,
    });
    return NextResponse.json({ scene }, { status: 201 });
  } catch (e: any) {
    return NextResponse.json({ error: e.message || "Failed to create scene" }, { status: 500 });
  }
}
