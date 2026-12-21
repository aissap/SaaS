import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth";
import { listActivity, getAgency } from "@/lib/data";

export const instant = false;;

export async function GET(req: Request): Promise<Response> {
  try { await requireUser(req.headers); } catch { return NextResponse.json({ error: "Unauthorized" }, { status: 401 }); }
  const agency = getAgency("agency_1");
  const activity = listActivity(agency!.id);
  return NextResponse.json({ activity });
}
