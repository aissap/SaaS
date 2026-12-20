"use client";

import * as React from "react";
import Link from "next/link";
import { DashboardSidebar, DashboardHeader } from "@/components/DashboardSidebar";
import { Button } from "@/components/Button";
import { Badge } from "@/components/Badge";
import { EmptyState } from "@/components/EmptyState";
import { useToast } from "@/components/Toast";
import { ChevronRight, Calendar, CheckCircle, Clock } from "lucide-react";


const STATUS_CONFIG: Record<string, { variant: "default" | "secondary" | "success" | "warning" | "destructive" | "brand"; label: string }> = {
  pending: { variant: "warning", label: "Pending" },
  confirmed: { variant: "success", label: "Confirmed" },
  completed: { variant: "default", label: "Completed" },
  cancelled: { variant: "destructive", label: "Cancelled" },
};

export default function BookingsPage(): React.JSX.Element {
  const { show } = useToast();
  const [bookings, setBookings] = React.useState<any[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [filter, setFilter] = React.useState("all");

  React.useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch("/api/bookings");
        if (res.ok) {
          const json = await res.json();
          setBookings(json.bookings || []);
        }
      } catch (e) {
        console.error(e);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [show]);

  const filtered = filter === "all" ? bookings : bookings.filter((b) => b.status === filter);

  const handleStatusChange = async (id: string, status: string) => {
    try {
      const res = await fetch(`/api/bookings/${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      if (res.ok) {
        setBookings(bookings.map((b) => (b.id === id ? { ...b, status } : b)));
        show({ type: "success", title: "Booking updated" });
      }
    } catch {
      show({ type: "error", title: "Update failed" });
    }
  };

  if (loading) return <BookingsSkeleton />;

  return (
    <div className="flex h-screen overflow-hidden bg-slate-50 dark:bg-slate-950">
      <DashboardSidebar active="/dashboard/bookings" />
      <div className="flex-1 flex flex-col overflow-hidden">
        <DashboardHeader title="Bookings" description="Manage guest requests and confirmations." />
        <div className="flex-1 overflow-y-auto p-6">
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 mb-6">
            <div>
              <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Bookings</h1>
              <p className="text-slate-500 dark:text-slate-400">{bookings.length} total bookings</p>
            </div>
            <Link href="/dashboard/bookings/new">
              <Button variant="brand">New booking</Button>
            </Link>
          </div>

          <div className="flex gap-2 mb-4">
            {[ "all", "pending", "confirmed", "completed", "cancelled" ].map((f) => (
              <button
                key={f}
                onClick={() => setFilter(f)}
                className={`px-3 py-1.5 rounded-md text-sm font-medium border transition-colors ${
                  filter === f
                    ? "bg-brand-600 text-white border-brand-600"
                    : "border-slate-200 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800"
                }`}
              >
                {STATUS_CONFIG[f]?.label || f}
              </button>
            ))}
          </div>

          {filtered.length === 0 ? (
            <EmptyState kind="archive" title="No bookings" description="There are no bookings matching this filter." />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-700">
                    <th className="pb-3 text-sm font-semibold text-slate-500 dark:text-slate-400">Guest</th>
                    <th className="pb-3 text-sm font-semibold text-slate-500 dark:text-slate-400">Property</th>
                    <th className="pb-3 text-sm font-semibold text-slate-500 dark:text-slate-400">Dates</th>
                    <th className="pb-3 text-sm font-semibold text-slate-500 dark:text-slate-400 text-right">Total</th>
                    <th className="pb-3 text-sm font-semibold text-slate-500 dark:text-slate-400 text-right">Status</th>
                    <th className="pb-3 text-sm font-semibold text-slate-500 dark:text-slate-400 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((b) => {
                    const cfg = STATUS_CONFIG[b.status] || STATUS_CONFIG.pending;
                    return (
                      <tr key={b.id} className="border-b border-slate-100 dark:border-slate-800/50 hover:bg-slate-50 dark:hover:bg-slate-800/30 transition-bg group">
                        <td className="py-4">
                          <div className="flex items-center gap-3">
                            <div className="h-9 w-9 rounded-full bg-slate-200 dark:bg-slate-700 flex items-center justify-center text-slate-600 dark:text-slate-400 font-medium text-xs">
                              {b.guest_name?.charAt(0) || "?"}
                            </div>
                            <div>
                              <p className="text-sm font-medium text-slate-900 dark:text-white">{b.guest_name}</p>
                              <p className="text-xs text-slate-500 dark:text-slate-400">{b.guest_email}</p>
                            </div>
                          </div>
                        </td>
                        <td className="py-4 text-sm text-slate-600 dark:text-slate-400">{b.property_title || "Property"}</td>
                        <td className="py-4 text-sm text-slate-600 dark:text-slate-400">
                          <div className="flex items-center gap-1">
                            <Calendar size="14" strokeWidth="1.5" />
                            <span>{b.check_in}</span>
                          </div>
                          <div className="flex items-center gap-1 mt-0.5">
                            <Calendar size="14" strokeWidth="1.5" />
                            <span>{b.check_out}</span>
                          </div>
                        </td>
                        <td className="py-4 text-sm font-medium text-slate-900 dark:text-white text-right">
                          {b.total_price != null ? (b.currency === "EUR" ? new Intl.NumberFormat("de-DE", { style: "currency", currency: "EUR" }).format(b.total_price / 100) : b.total_price) : "—"}
                        </td>
                        <td className="py-4 text-right">
                          <Badge variant={cfg.variant}>{cfg.label}</Badge>
                        </td>
                        <td className="py-4 text-right">
                          <select
                            defaultValue={b.status}
                            onChange={(e) => handleStatusChange(b.id, e.target.value)}
                            className="text-sm border-none bg-transparent focus:ring-0 text-slate-500 dark:text-slate-400"
                          >
                            {Object.entries(STATUS_CONFIG).map(([key, c]) => (
                              <option key={key} value={key}>{c.label}</option>
                            ))}
                          </select>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function BookingsSkeleton(): React.JSX.Element {
  return (
    <div className="flex h-screen overflow-hidden bg-slate-50 dark:bg-slate-950">
      <DashboardSidebar active="/dashboard/bookings" />
      <div className="flex-1 flex flex-col overflow-hidden">
        <DashboardHeader title="Bookings" description="Loading…" />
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
