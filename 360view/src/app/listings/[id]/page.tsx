"use client";

import * as React from "react";
import { getProperty } from "@/lib/data";
import { formatCurrency } from "@/lib/format";
import { Image } from "@/components/Image";
import { Badge } from "@/components/Badge";
import { Button } from "@/components/Button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/Card";
import { Input } from "@/components/Input";
import { Skeleton } from "@/components/Skeleton";
import { LoadingSpinner } from "@/components/LoadingSpinner";
import { PanoViewer } from "@/components/PanoViewer";
import { useToast } from "@/components/Toast";
import { Calendar, Users, MapPin, ArrowRight } from "lucide-react";


interface ListingDetailPageProps {
  params: Promise<{ id: string }>;
}

async function resolveParams(params: Promise<{ id: string }>): Promise<{ id: string }> {
  return await params;
}

export default function ListingDetailPage({ params }: ListingDetailPageProps): React.JSX.Element {
  const [propertyId, setPropertyId] = React.useState<string | null>(null);
  const [data, setData] = React.useState<{ property: any; scenes: any[]; images: any[] } | null>(null);
  const [loading, setLoading] = React.useState(true);
  const { show } = useToast();

  React.useEffect(() => {
    resolveParams(params).then(({ id }) => setPropertyId(id));
  }, [params]);

  React.useEffect(() => {
    if (!propertyId) return;
    let cancelled = false;
    (async () => {
      try {
        const [pRes, sRes, iRes] = await Promise.all([
          fetch(`/api/properties/${propertyId}`),
          fetch(`/api/properties/${propertyId}/scenes`),
          fetch(`/api/properties/${propertyId}/images`),
        ]);
        if (!pRes.ok) throw new Error("Failed to load property");
        const property = await pRes.json();
        const scenes = sRes.ok ? (await sRes.json()).scenes || [] : [];
        const images = iRes.ok ? (await iRes.json()).images || [] : [];
        setData({ property, scenes, images });
      } catch (e) {
        console.error(e);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [propertyId]);

  if (loading) return <ListingSkeleton />;
  if (!data) return <div className="py-20 text-center">Failed to load property.</div>;

  const { property, scenes, images } = data;
  const [checkIn, setCheckIn] = React.useState("");
  const [checkOut, setCheckOut] = React.useState("");
  const [guests, setGuests] = React.useState(1);
  const [quote, setQuote] = React.useState<{ base_price: number; cleaning_fee: number; total_price: number; nights: number; rule_name?: string | null; multiplier_applied: number } | null>(null);
  const [quoting, setQuoting] = React.useState(false);

  const computeQuote = async () => {
    if (!checkIn || !checkOut) return;
    setQuoting(true);
    try {
      const res = await fetch(`/api/quote?property_id=${property.id}&check_in=${encodeURIComponent(checkIn)}&check_out=${encodeURIComponent(checkOut)}`);
      const json = await res.json();
      setQuote(json);
    } catch {
      // ignore
    } finally {
      setQuoting(false);
    }
  };

  React.useEffect(() => {
    let t: NodeJS.Timeout;
    if (checkIn && checkOut) t = setTimeout(computeQuote, 400);
    return () => clearTimeout(t);
  }, [checkIn, checkOut]);

  const handleBook = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!quote || !checkIn || !checkOut) return;
    try {
      const res = await fetch("/api/bookings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          property_id: property.id,
          guest_name: "",
          guest_email: "",
          check_in: checkIn,
          check_out: checkOut,
          guests,
          nights: quote.nights,
          base_price: quote.base_price,
          cleaning_fee: quote.cleaning_fee,
          total_price: quote.total_price,
          currency: property.currency,
          status: "pending",
          source: "guest",
        }),
      });
      if (res.ok) {
        show({ type: "success", title: "Booking request sent", description: "We'll confirm your stay shortly." });
        setCheckIn(""); setCheckOut(""); setQuote(null);
      } else {
        const err = await res.json().catch(() => ({}));
        show({ type: "error", title: "Booking failed", description: err.error || "Could not create booking." });
      }
    } catch {
      show({ type: "error", title: "Booking failed", description: "Something went wrong." });
    }
  };

  return (
    <div className="flex flex-col gap-8">
      <section className="grid lg:grid-cols-2 gap-6">
        <div className="h-[500px] rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-700 bg-slate-200 dark:bg-slate-800 relative">
          <Image src={property.cover_image || images[0]?.url || "/images/placeholder.jpg"} alt={property.title} fill className="object-cover" />
        </div>
        <div className="h-[500px]">
          <PanoViewer scenes={scenes} hotspots={[]} height={500} width={600} />
        </div>
      </section>

      <section className="grid lg:grid-cols-3 gap-8">
        <div className="lg:col-span-2">
          <h2 className="text-3xl font-bold text-slate-900 dark:text-white mb-2">{property.title}</h2>
          <p className="text-slate-500 dark:text-slate-400 mb-6">{property.location}</p>
          <p className="text-slate-600 dark:text-slate-300 leading-relaxed mb-6">{property.description}</p>

          <Card>
            <CardHeader>
              <CardTitle>Amenities</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex flex-wrap gap-2">
                {(property.amenities || []).map((a: string) => (
                  <Badge key={a} variant="default">{a}</Badge>
                ))}
              </div>
            </CardContent>
          </Card>

          <Card className="mt-6">
            <CardHeader>
              <CardTitle>Policies</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-2 text-sm text-slate-600 dark:text-slate-400">
                <p>Check-in: {property.policies?.check_in || "15:00"}</p>
                <p>Check-out: {property.policies?.check_out || "11:00"}</p>
                <p>Pets: {(property.policies?.pets ? "Allowed" : "Not allowed")}</p>
                <p>Smoking: {(property.policies?.smoking ? "Allowed" : "Not allowed")}</p>
              </div>
            </CardContent>
          </Card>
        </div>

        <div className="lg:col-span-1">
          <Card>
            <CardHeader>
              <CardTitle>Book your stay</CardTitle>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleBook} className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <Input label="Check-in" type="date" value={checkIn} onChange={(e) => setCheckIn(e.target.value)} />
                  <Input label="Check-out" type="date" value={checkOut} onChange={(e) => setCheckOut(e.target.value)} />
                </div>
                <Input label="Guests" type="number" value={guests} min="1" max={property.max_guests} onChange={(e) => setGuests(Math.max(1, Math.min(property.max_guests, Number(e.target.value) || 1)))} />
                {quote && (
                  <div className="p-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50">
                    <div className="flex justify-between text-sm mb-1"><span className="text-slate-500">Lodging × {quote.nights}</span><span>{formatCurrency(quote.base_price, property.currency)}</span></div>
                    <div className="flex justify-between text-sm mb-1"><span className="text-slate-500">Cleaning fee</span><span>{formatCurrency(quote.cleaning_fee, property.currency)}</span></div>
                    {quote.rule_name && <div className="flex justify-between text-xs text-slate-500 mb-3"><span>Rate: {quote.rule_name}</span><span>× {quote.multiplier_applied}</span></div>}
                    <div className="flex justify-between font-bold text-base pt-2 border-t"><span>Total</span><span>{formatCurrency(quote.total_price, property.currency)}</span></div>
                  </div>
                )}
                <Button type="submit" variant="brand" className="w-full" disabled={quoting || !checkIn || !checkOut}>
                  {quoting ? <LoadingSpinner size="sm" /> : <ArrowRight size="18" />} Request booking
                </Button>
              </form>
            </CardContent>
          </Card>
        </div>
      </section>

      {scenes.length && (
        <section className="mt-4 border-t border-slate-200 dark:border-slate-700 pt-6">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-white mb-3">360° scenes</h3>
          <div className="flex gap-2 overflow-x-auto pb-2 no-scrollbar">
            {scenes.map((s) => (
              <button key={s.id} className="shrink-0 w-20 h-14 rounded-lg border border-slate-200 dark:border-slate-700 overflow-hidden">
                <img src={s.thumbnail_url || s.image_url} alt={s.title} className="w-full h-full object-cover" />
              </button>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

function ListingSkeleton(): React.JSX.Element {
  return (
    <div className="flex flex-col gap-8 py-20">
      <div className="h-64 bg-slate-200 dark:bg-slate-800 rounded-xl" />
      <div className="grid lg:grid-cols-3 gap-6">
        <Skeleton className="h-40 w-full rounded-lg" />
        <Skeleton className="h-40 w-full rounded-lg" />
        <Skeleton className="h-40 w-full rounded-lg" />
      </div>
    </div>
  );
}
