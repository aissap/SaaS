"use client";

import * as React from "react";
import Link from "next/link";
import { DashboardSidebar, DashboardHeader } from "@/components/DashboardSidebar";
import { Button } from "@/components/Button";
import { EmptyState } from "@/components/EmptyState";
import { listProperties, deleteProperty } from "@/lib/data";
import { formatCurrency } from "@/lib/format";
import { Badge } from "@/components/Badge";
import { useToast } from "@/components/Toast";
import { Trash2, Edit3, Eye, MapPin } from "lucide-react";


export default function PropertiesPage(): React.JSX.Element {
  const { show } = useToast();
  const [properties, setProperties] = React.useState<any[]>([]);
  const [loading, setLoading] = React.useState(true);

  React.useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch("/api/properties");
        if (res.ok) {
          const json = await res.json();
          setProperties(json.properties || []);
        }
      } catch (e) {
        console.error(e);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [show]);

  const handleDelete = async (id: string) => {
    if (!window.confirm("Delete this property?")) return;
    try {
      const res = await fetch(`/api/properties/${id}`, { method: "DELETE" });
      if (res.ok) {
        setProperties(properties.filter((p) => p.id !== id));
        show({ type: "success", title: "Property deleted" });
      }
    } catch {
      show({ type: "error", title: "Delete failed" });
    }
  };

  if (loading) return <PropertiesSkeleton />;

  return (
    <div className="flex h-screen overflow-hidden bg-slate-50 dark:bg-slate-950">
      <DashboardSidebar active="/dashboard/properties" />
      <div className="flex-1 flex flex-col overflow-hidden">
        <DashboardHeader title="Properties" description="Manage your agency's listings and their 360° tours." />
        <div className="flex-1 overflow-y-auto p-6">
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 mb-6">
            <div>
              <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Properties</h1>
              <p className="text-slate-500 dark:text-slate-400">Manage listings, scenes, photos, and pricing.</p>
            </div>
            <Link href="/dashboard/properties/new">
              <Button variant="brand">Add property</Button>
            </Link>
          </div>

          {properties.length === 0 ? (
            <EmptyState kind="building" title="No properties yet" description="Add your first property to get started." action={
              <Link href="/dashboard/properties/new"><Button variant="brand">Add property</Button></Link>
            } />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-700">
                    <th className="pb-3 text-sm font-semibold text-slate-500 dark:text-slate-400">Property</th>
                    <th className="pb-3 text-sm font-semibold text-slate-500 dark:text-slate-400">Location</th>
                    <th className="pb-3 text-sm font-semibold text-slate-500 dark:text-slate-400 text-right">Price/night</th>
                    <th className="pb-3 text-sm font-semibold text-slate-500 dark:text-slate-400 text-right">Status</th>
                    <th className="pb-3 text-sm font-semibold text-slate-500 dark:text-slate-400 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {properties.map((p) => (
                    <tr key={p.id} className="border-b border-slate-100 dark:border-slate-800/50 hover:bg-slate-50 dark:hover:bg-slate-800/30 transition-bg">
                      <td className="py-4">
                        <div className="flex items-center gap-3">
                          <div className="h-10 w-10 rounded-lg overflow-hidden bg-slate-200 dark:bg-slate-700">
                            <img src={p.cover_image || "/images/placeholder.jpg"} alt="" className="w-full h-full object-cover" />
                          </div>
                          <div>
                            <Link href={`/dashboard/properties/${p.id}`} className="font-medium text-slate-900 dark:text-white hover:text-brand-600 dark:hover:text-brand-400">{p.title}</Link>
                            <p className="text-xs text-slate-500 dark:text-slate-400">{p.location}</p>
                          </div>
                        </div>
                      </td>
                      <td className="py-4 text-sm text-slate-600 dark:text-slate-400">{p.city || ""}</td>
                      <td className="py-4 text-sm font-medium text-slate-900 dark:text-white text-right">{formatCurrency(p.price_per_night, p.currency)}</td>
                      <td className="py-4 text-right">
                        <Badge variant={p.is_published ? "success" : "default"}>{p.is_published ? "Published" : "Draft"}</Badge>
                      </td>
                      <td className="py-4 text-right">
                        <Link href={`/dashboard/properties/${p.id}`} className="text-slate-400 hover:text-brand-600 dark:hover:text-brand-400" title="View"><Eye size="16" strokeWidth="1.5" /></Link>
                        <Link href={`/dashboard/properties/${p.id}/edit`} className="ml-3 text-slate-400 hover:text-brand-600 dark:hover:text-brand-400" title="Edit"><Edit3 size="16" strokeWidth="1.5" /></Link>
                        <button onClick={() => handleDelete(p.id)} className="ml-3 text-slate-400 hover:text-red-600 dark:hover:text-red-400" title="Delete"><Trash2 size="16" strokeWidth="1.5" /></button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function PropertiesSkeleton(): React.JSX.Element {
  return (
    <div className="flex h-screen overflow-hidden bg-slate-50 dark:bg-slate-950">
      <DashboardSidebar active="/dashboard/properties" />
      <div className="flex-1 flex flex-col overflow-hidden">
        <DashboardHeader title="Properties" description="Loading…" />
        <div className="flex-1 overflow-y-auto p-6">
          <div className="space-y-4">
            {[1,2,3,4,5].map((i) => (
              <div key={i} className="h-16 bg-slate-200 dark:bg-slate-800 rounded-xl animate-pulse" />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
