import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth";
import { listProperties, createProperty, getAgency } from "@/lib/data";

export const instant = false;;

export async function GET(req: Request): Promise<Response> {
  try {
    await requireUser(req.headers);
  } catch {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const agency = getAgency("agency_1");
  const properties = listProperties(agency?.id);
  return NextResponse.json({ properties });
}

export async function POST(req: Request): Promise<Response> {
  try {
    const user = await requireUser(req.headers);
    const body = await req.json();
    const agency = getAgency(user.agency_id);
    const property = createProperty({
      agency_id: agency!.id,
      title: body.title,
      slug: body.slug,
      description: body.description,
      location: body.location,
      address: body.address,
      city: body.city,
      country: body.country,
      price_per_night: Number(body.price_per_night || 0),
      currency: body.currency || "EUR",
      max_guests: Number(body.max_guests || 2),
      bedrooms: Number(body.bedrooms || 1),
      bathrooms: Number(body.bathrooms || 1),
      amenities: body.amenities || [],
      policies: body.policies || {},
      cover_image: body.cover_image,
      is_published: true,
    });
    return NextResponse.json({ property }, { status: 201 });
  } catch (e: any) {
    return NextResponse.json({ error: e.message || "Failed to create property" }, { status: 500 });
  }
}
