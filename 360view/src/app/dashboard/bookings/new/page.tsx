"use client";

import * as React from "react";
import Link from "next/link";
import { DashboardSidebar, DashboardHeader } from "@/components/DashboardSidebar";
import { Button } from "@/components/Button";
import { Input } from "@/components/Input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/Card";
import { useToast } from "@/components/Toast";
import { ArrowLeft, Calendar, Users } from "lucide-react";

export default function NewBookingPage(): React.JSX.Element {
  const { show } = useToast();
  const [properties, setProperties] = React.useState<any[]>([]);
  const [loading, setLoading] = React.useState(false);
  const [form, setForm] = React.useState({
    property_id: "",
    guest_name: "",
    guest_email: "",
    guest_phone: "",
    check_in: "",
    check_out: "",
    guests: "2",
    note: "",
  });

  React.useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch("/api/properties");
        if (res.ok) {
          const json = await res.json();
          if (cancelled) return;
          setProperties(json.properties || []);
        }
      } catch (e) {
        console.error(e);
      }
      return () => { cancelled = true; };
    })();
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await fetch("/api/bookings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          property_id: form.property_id,
          guest_name: form.guest_name,
          guest_email: form.guest_email,
          guest_phone: form.guest_phone,
          check_in: form.check_in,
          check_out: form.check_out,
          guests: Number(form.guests || 1),
          note: form.note,
          source: "staff",
        }),
      });
      if (res.ok) {
        show({ type: "success", title: "Booking created", description: "It has been added to your bookings." });
        window.location.href = "/dashboard/bookings";
      } else {
        const err = await res.json().catch(() => ({}));
        show({ type: "error", title: "Create failed", description: err.error || "Could not create booking." });
      }
    } catch {
      show({ type: "error", title: "Create failed", description: "Something went wrong." });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex h-screen overflow-hidden bg-slate-50 dark:bg-slate-950">
      <DashboardSidebar active="/dashboard/bookings" />
      <div className="flex-1 flex flex-col overflow-hidden">
        <DashboardHeader title="New booking" description="Create a booking manually for a guest." />
        <div className="flex-1 overflow-y-auto p-6">
          <div className="max-w-2xl">
            <Link href="/dashboard/bookings" className="text-sm text-slate-500 dark:text-slate-400 hover:text-brand-600 dark:hover:text-brand-400 inline-flex items-center gap-1 mb-6">
              <ArrowLeft size="14" strokeWidth="1.5" /> All bookings
            </Link>

            <h1 className="text-2xl font-bold text-slate-900 dark:text-white mb-2">Create booking</h1>
            <p className="text-slate-500 dark:text-slate-400 mb-8">Add a booking for a guest who booked directly or was referred.</p>

            <form onSubmit={handleSubmit} className="space-y-6">
              <Card className="p-6">
                <CardHeader>
                  <CardTitle>Guest & stay</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="grid md:grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <label className="text-sm font-medium text-slate-700 dark:text-slate-300">Property</label>
                      <select
                        required
                        value={form.property_id}
                        onChange={(e) => setForm({ ...form, property_id: e.target.value })}
                        className="w-full h-10 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-brand"
                      >
                        <option value="">Select property…</option>
                        {properties.map((p) => (
                          <option key={p.id} value={p.id}>{p.title}</option>
                        ))}
                      </select>
                    </div>
                    <Input
                      label="Guest name"
                      placeholder="Sophie Laurent"
                      value={form.guest_name}
                      onChange={(e) => setForm({ ...form, guest_name: e.target.value })}
                      required
                    />
                    <Input
                      label="Guest email"
                      type="email"
                      placeholder="guest@example.com"
                      value={form.guest_email}
                      onChange={(e) => setForm({ ...form, guest_email: e.target.value })}
                      required
                    />
                    <Input
                      label="Guest phone"
                      placeholder="+33 6 00 00 00 00"
                      value={form.guest_phone}
                      onChange={(e) => setForm({ ...form, guest_phone: e.target.value })}
                    />
                  </div>
                  <div className="grid md:grid-cols-2 gap-4">
                    <div className="grid grid-cols-2 gap-4">
                      <Input label="Check-in" type="date" value={form.check_in} onChange={(e) => setForm({ ...form, check_in: e.target.value })} required />
                      <Input label="Check-out" type="date" value={form.check_out} onChange={(e) => setForm({ ...form, check_out: e.target.value })} required />
                    </div>
                    <div className="space-y-2">
                      <label className="text-sm font-medium text-slate-700 dark:text-slate-300">Guests</label>
                      <div className="flex h-10 items-center rounded-md border border-slate-200 dark:border-slate-700 px-3">
                        <Users size="16" className="text-slate-400 mr-2" />
                        <input
                          type="number"
                          min="1"
                          value={form.guests}
                          onChange={(e) => setForm({ ...form, guests: e.target.value })}
                          className="w-full bg-transparent text-sm focus:outline-none text-slate-900 dark:text-slate-100"
                        />
                      </div>
                    </div>
                  </div>
                  <Input label="Note" placeholder="Any special requests…" value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} />
                </CardContent>
              </Card>

              <Button variant="brand" type="submit" className="w-full" disabled={loading}>
                {loading ? <Calendar size="18" className="animate-spin" /> : <Users size="18" />} Create booking
              </Button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}
