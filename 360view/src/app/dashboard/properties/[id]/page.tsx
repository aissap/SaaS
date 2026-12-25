"use client";

import * as React from "react";
import Link from "next/link";
import { DashboardSidebar, DashboardHeader } from "@/components/DashboardSidebar";
import { Button } from "@/components/Button";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/tabs";
import { PanoViewer } from "@/components/PanoViewer";
import { Image } from "@/components/Image";
import { formatCurrency } from "@/lib/format";
import { Badge } from "@/components/Badge";
import { useToast } from "@/components/Toast";
import { Image as ImageIcon, Film, MapPin, ChevronLeft } from "lucide-react";


export default function PropertyWorkspace({ params }: { params: Promise<{ id: string }> }): React.JSX.Element {
  const [id, setId] = React.useState<string | null>(null);
  const [property, setProperty] = React.useState<any>(null);
  const [scenes, setScenes] = React.useState<any[]>([]);
  const [images, setImages] = React.useState<any[]>([]);
  const [hotspotsFlat, setHotspotsFlat] = React.useState<any[]>([]);
  const [loading, setLoading] = React.useState(true);
  const { show } = useToast();

  React.useEffect(() => {
    (async () => {
      try {
        const resolved = await params;
        setId(resolved.id);
      } catch {}
    })();
  }, [params]);

  React.useEffect(() => {
    if (!id) return;
    let cancelled = false;
    (async () => {
      try {
        const [pRes, sRes, iRes] = await Promise.all([
          fetch(`/api/properties/${id}`),
          fetch(`/api/properties/${id}/scenes`),
          fetch(`/api/properties/${id}/images`),
        ]);
        if (pRes.ok) setProperty((await pRes.json()).property);
        if (sRes.ok) setScenes((await sRes.json()).scenes);
        if (iRes.ok) setImages((await iRes.json()).images);
        if (scenes.length) {
          const cover = scenes.find((s) => s.is_cover) || scenes[0];
          const hRes = await fetch(`/api/scenes/${cover.id}/hotspots`);
          if (hRes.ok) setHotspotsFlat((await hRes.json()).hotspots || []);
        }
      } catch (e) {
        console.error(e);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [id, show]);

  if (loading) return <WorkspaceSkeleton />;
  if (!property) return <div className="py-20 text-center">Property not found.</div>;

  return (
    <div className="flex h-screen overflow-hidden bg-slate-50 dark:bg-slate-950">
      <DashboardSidebar active="/dashboard/properties" />
      <div className="flex-1 flex flex-col overflow-hidden">
        <DashboardHeader title={property.title} description={property.location} />
        <div className="flex-1 overflow-y-auto p-6">
          <Link href="/dashboard/properties" className="text-sm text-slate-500 dark:text-slate-400 hover:text-brand-600 dark:hover:text-brand-400 inline-flex items-center gap-1 mb-6">
            <ChevronLeft size="14" strokeWidth="1.5" /> All properties
          </Link>

          <Tabs defaultValue="details">
            <TabsList className="grid w-full grid-cols-1 md:grid-cols-4 gap-2 mb-6 border-b border-slate-200 dark:border-slate-700 pb-2">
              <TabsTrigger value="details" className="h-10 px-4 text-sm font-medium border-b-2 bg-brand-50 dark:bg-brand-900/20 text-brand-700 dark:text-brand-400 border-brand-500 dark:border-brand-500">Details</TabsTrigger>
              <TabsTrigger value="tour" className="h-10 px-4 text-sm font-medium border-b-2 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100">360° tour</TabsTrigger>
              <TabsTrigger value="photos" className="h-10 px-4 text-sm font-medium border-b-2 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100">Photos</TabsTrigger>
            </TabsList>

            <TabsContent value="details" className="space-y-6">
              <div className="grid lg:grid-cols-3 gap-6">
                <div className="lg:col-span-2 space-y-4">
                  <h2 className="text-xl font-bold text-slate-900 dark:text-white">Property details</h2>
                  <p className="text-slate-600 dark:text-slate-400">{property.description}</p>
                  <div className="grid grid-cols-2 gap-4">
                    <div className="p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900">
                      <p className="text-xs text-slate-500 dark:text-slate-400">Price / night</p>
                      <p className="text-lg font-bold">{formatCurrency(property.price_per_night, property.currency)}</p>
                    </div>
                    <div className="p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900">
                      <p className="text-xs text-slate-500 dark:text-slate-400">Max guests</p>
                      <p className="text-lg font-bold">{property.max_guests}</p>
                    </div>
                    <div className="p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900">
                      <p className="text-xs text-slate-500 dark:text-slate-400">Bedrooms</p>
                      <p className="text-lg font-bold">{property.bedrooms}</p>
                    </div>
                    <div className="p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900">
                      <p className="text-xs text-slate-500 dark:text-slate-400">Bathrooms</p>
                      <p className="text-lg font-bold">{property.bathrooms}</p>
                    </div>
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-slate-900 dark:text-white mb-2">Amenities</p>
                    <div className="flex flex-wrap gap-2">
                      {(property.amenities || []).map((a: string, i: number) => (
                        <Badge key={i} variant="brand">{a}</Badge>
                      ))}
                    </div>
                  </div>
                </div>
                <div className="lg:col-span-1">
                  <div className="h-64 rounded-xl overflow-hidden border border-slate-200 dark:border-slate-700 bg-slate-200 dark:bg-slate-800 mb-4">
                    <Image src={property.cover_image || "/images/placeholder.jpg"} alt={property.title} fill className="object-cover" />
                  </div>
                  <div className="space-y-3">
                    <div className="flex items-start gap-3">
                      <MapPin size="16" strokeWidth="1.5" className="mt-1.5 text-slate-400" />
                      <p className="text-sm text-slate-600 dark:text-slate-400">{property.location}</p>
                    </div>
                    <div className="pt-2 border-t border-slate-200 dark:border-slate-700">
                      <Link href="/dashboard/settings" className="text-sm font-medium text-brand-600 dark:text-brand-400 hover:underline">Manage branding & settings</Link>
                    </div>
                  </div>
                </div>
              </div>
            </TabsContent>

            <TabsContent value="tour" className="space-y-6">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-xl font-bold text-slate-900 dark:text-white">360° tour scenes</h2>
                <Button variant="brand" size="sm">Add scene</Button>
              </div>
              <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-6 min-h-[500px]">
                <PanoViewer scenes={scenes} hotspots={hotspotsFlat} height={450} width={800} />
              </div>
              {scenes.length === 0 && (
                <div className="py-10 text-center">
                  <p className="text-slate-500 dark:text-slate-400">No scenes yet. Add your first 360° scene.</p>
                </div>
              )}
            </TabsContent>

            <TabsContent value="photos" className="space-y-6">
              <h2 className="text-xl font-bold text-slate-900 dark:text-white">Property photos</h2>
              <div className="grid md:grid-cols-4 gap-4">
                {images.length ? (
                  images.map((img) => (
                    <div key={img.id} className="relative h-32 rounded-lg overflow-hidden border border-slate-200 dark:border-slate-700">
                      <Image src={img.url} alt={img.alt || ""} fill className="object-cover" />
                      {img.is_cover && <span className="absolute top-1 left-1 bg-brand-600 text-white text-xs px-2 py-0.5 rounded">Cover</span>}
                    </div>
                  ))
                ) : (
                  <div className="col-span-full py-10 text-center text-slate-500 dark:text-slate-400">No photos yet.</div>
                )}
              </div>
            </TabsContent>
          </Tabs>
        </div>
      </div>
    </div>
  );
}

function WorkspaceSkeleton(): React.JSX.Element {
  return (
    <div className="flex h-screen overflow-hidden bg-slate-50 dark:bg-slate-950">
      <DashboardSidebar active="/dashboard/properties" />
      <div className="flex-1 flex flex-col overflow-hidden">
        <DashboardHeader title="Property" description="Loading…" />
        <div className="flex-1 overflow-y-auto p-6">
          <div className="space-y-4">
            <div className="h-4 bg-slate-200 dark:bg-slate-800 rounded w-1/3 animate-pulse" />
            <div className="h-32 bg-slate-200 dark:bg-slate-800 rounded-xl animate-pulse" />
            <div className="h-[400px] bg-slate-200 dark:bg-slate-800 rounded-xl animate-pulse" />
          </div>
        </div>
      </div>
    </div>
  );
}
