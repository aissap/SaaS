"use client";

import * as React from "react";
import Link from "next/link";
import { DashboardSidebar, DashboardHeader } from "@/components/DashboardSidebar";
import { Button } from "@/components/Button";
import { Input } from "@/components/Input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/Card";
import { useToast } from "@/components/Toast";
import { Badge } from "@/components/Badge";
import { MapPin, Bed, Bath, Users, ArrowLeft } from "lucide-react";

interface AmenityChip {
  label: string;
  value: string;
}

const AMENITIES: AmenityChip[] = [
  { label: "Wi‑Fi", value: "Wi-Fi" },
  { label: "Kitchen", value: "Kitchen" },
  { label: "Washer", value: "Washer" },
  { label: "Elevator", value: "Elevator" },
  { label: "Balcony", value: "Balcony" },
  { label: "Bathtub", value: "Bathtub" },
  { label: "Dishwasher", value: "Dishwasher" },
  { label: "Parking", value: "Parking" },
];

export default function NewPropertyPage(): React.JSX.Element {
  const { show } = useToast();
  const [loading, setLoading] = React.useState(false);
  const [form, setForm] = React.useState({
    title: "",
    slug: "",
    description: "",
    location: "",
    address: "",
    city: "",
    country: "",
    price_per_night: "",
    currency: "EUR",
    max_guests: "2",
    bedrooms: "1",
    bathrooms: "1",
    sq_meters: "",
    amenities: [] as string[],
  });

  const slugFromTitle = (v: string) =>
    v.toLowerCase().trim().replace(/[^\w\s-]/g, "").replace(/[\s_-]+/g, "-").replace(/^-+|-+$/g, "");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await fetch("/api/properties", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: form.title,
          slug: form.slug || slugFromTitle(form.title),
          description: form.description,
          location: form.location,
          address: form.address,
          city: form.city,
          country: form.country,
          price_per_night: Number(form.price_per_night || 0),
          currency: form.currency,
          max_guests: Number(form.max_guests || 2),
          bedrooms: Number(form.bedrooms || 1),
          bathrooms: Number(form.bathrooms || 1),
          sq_meters: Number(form.sq_meters || 0) || null,
          amenities: form.amenities,
          policies: {},
          cover_image: null,
          is_published: true,
        }),
      });
      if (res.ok) {
        const json = await res.json();
        show({ type: "success", title: "Property created", description: json.property.title });
        window.location.href = `/dashboard/properties/${json.property.id}`;
      } else {
        const err = await res.json().catch(() => ({}));
        show({ type: "error", title: "Create failed", description: err.error || "Could not create property." });
      }
    } catch {
      show({ type: "error", title: "Create failed", description: "Something went wrong." });
    } finally {
      setLoading(false);
    }
  };

  const toggleAmenity = (value: string) => {
    setForm((prev) => ({
      ...prev,
      amenities: prev.amenities.includes(value)
        ? prev.amenities.filter((a) => a !== value)
        : [...prev.amenities, value],
    }));
  };

  return (
    <div className="flex h-screen overflow-hidden bg-slate-50 dark:bg-slate-950">
      <DashboardSidebar active="/dashboard/properties" />
      <div className="flex-1 flex flex-col overflow-hidden">
        <DashboardHeader title="New property" description="Create a listing and set up its 360° tour." />
        <div className="flex-1 overflow-y-auto p-6">
          <div className="max-w-3xl">
            <Link href="/dashboard/properties" className="text-sm text-slate-500 dark:text-slate-400 hover:text-brand-600 dark:hover:text-brand-400 inline-flex items-center gap-1 mb-6">
              <ArrowLeft size="14" strokeWidth="1.5" /> All properties
            </Link>

            <h1 className="text-2xl font-bold text-slate-900 dark:text-white mb-2">Create listing</h1>
            <p className="text-slate-500 dark:text-slate-400 mb-8">Fill in the property details. You can add scenes, photos and pricing next.</p>

            <form onSubmit={handleSubmit} className="space-y-6">
              <Card className="p-6">
                <CardHeader>
                  <CardTitle>Basic details</CardTitle>
                </CardHeader>
                <CardContent className="grid md:grid-cols-2 gap-6">
                  <div className="col-span-full">
                    <Input
                      label="Property name"
                      placeholder="Sunny Loft - Marais"
                      value={form.title}
                      onChange={(e) => {
                        setForm({ ...form, title: e.target.value });
                        if (!form.slug) setForm({ ...form, slug: slugFromTitle(e.target.value) });
                      }}
                      required
                    />
                  </div>
                  <Input
                    label="Slug"
                    placeholder="sunny-loft-maris"
                    value={form.slug}
                    onChange={(e) => setForm({ ...form, slug: e.target.value })}
                    required
                  />
                  <div className="col-span-full">
                    <Input
                      label="Description"
                      placeholder="A bright, airy loft in the historic Marais district..."
                      value={form.description}
                      onChange={(e) => setForm({ ...form, description: e.target.value })}
                      required
                    />
                  </div>
                  <div className="grid md:grid-cols-3 gap-4">
                    <Input label="Location" placeholder="Marais, Paris" value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} required />
                    <Input label="City" placeholder="Paris" value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} />
                    <Input label="Country" placeholder="FR" value={form.country} onChange={(e) => setForm({ ...form, country: e.target.value })} />
                  </div>
                  <Input label="Street address" placeholder="12 Rue des Rosiers" value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} />
                </CardContent>
              </Card>

              <Card className="p-6">
                <CardHeader>
                  <CardTitle>Capacity & pricing</CardTitle>
                </CardHeader>
                <CardContent className="grid md:grid-cols-3 gap-4">
                  <Input label="Price / night (cents)" type="number" value={form.price_per_night} onChange={(e) => setForm({ ...form, price_per_night: e.target.value })} />
                  <div className="flex items-end">
                    <span className="mr-2 text-slate-500 dark:text-slate-400">Currency</span>
                    <select
                      value={form.currency}
                      onChange={(e) => setForm({ ...form, currency: e.target.value })}
                      className="h-10 w-full rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-brand"
                    >
                      <option value="EUR">EUR</option>
                      <option value="USD">USD</option>
                      <option value="GBP">GBP</option>
                    </select>
                  </div>
                  <Input label="Max guests" type="number" value={form.max_guests} onChange={(e) => setForm({ ...form, max_guests: e.target.value })} />
                  <Input label="Bedrooms" type="number" value={form.bedrooms} onChange={(e) => setForm({ ...form, bedrooms: e.target.value })} />
                  <Input label="Bathrooms" type="number" value={form.bathrooms} onChange={(e) => setForm({ ...form, bathrooms: e.target.value })} />
                  <Input label="Sq meters" type="number" value={form.sq_meters} onChange={(e) => setForm({ ...form, sq_meters: e.target.value })} />
                </CardContent>
              </Card>

              <div>
                <h2 className="text-lg font-bold text-slate-900 dark:text-white mb-3">Amenities</h2>
                <div className="flex flex-wrap gap-2">
                  {AMENITIES.map((a) => (
                    <button
                      key={a.value}
                      type="button"
                      onClick={() => toggleAmenity(a.value)}
                      className={`px-3 py-1.5 rounded-md text-sm font-medium border transition-colors ${
                        form.amenities.includes(a.value)
                          ? "bg-brand-50 dark:bg-brand-900/30 text-brand-700 dark:text-brand-400 border-brand-200 dark:border-brand-500"
                          : "border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
                      }`}
                    >
                      {a.label}
                    </button>
                  ))}
                </div>
              </div>

              <Button variant="brand" type="submit" className="w-full" disabled={loading}>
                {loading ? <ArrowLeft size="18" className="animate-spin" /> : <ArrowLeft size="18" />} Create property
              </Button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}
