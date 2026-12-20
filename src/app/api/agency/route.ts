import { NextResponse } from "next/server";
import { getAgency } from "@/lib/data";

export const instant = false;;

export async function GET(): Promise<Response> {
  const agency = getAgency("agency_1");
  if (!agency) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return NextResponse.json({ agency });
}
