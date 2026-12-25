"use client";

import * as React from "react";
import { DashboardSidebar, DashboardHeader } from "@/components/DashboardSidebar";
import { Button } from "@/components/Button";
import { Input } from "@/components/Input";
import { Brand } from "@/components/brand";
import { useToast } from "@/components/Toast";
import { Palette, ShieldCheck, Layout } from "lucide-react";
import { Badge } from "@/components/Badge";


export default function SettingsPage(): React.JSX.Element {
  const { show } = useToast();
  const [agency, setAgency] = React.useState<any>(null);
  const [loading, setLoading] = React.useState(true);
  const [form, setForm] = React.useState({ name: "", description: "", brand_color: "", currency: "", logo_url: "" });

  React.useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch("/api/agency");
        if (res.ok) {
          const json = await res.json();
          setAgency(json.agency);
          setForm({
            name: json.agency.name,
            description: json.agency.description || "",
            brand_color: json.agency.brand_color,
            currency: json.agency.currency,
            logo_url: json.agency.logo_url || "",
          });
        }
      } catch (e) {
        console.error(e);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [show]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await fetch("/api/agency", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: form.name,
          description: form.description,
          currency: form.currency,
          brand_color: form.brand_color || agency.brand_color,
          logo_url: form.logo_url || agency.logo_url,
        }),
      });
      if (res.ok) {
        const json = await res.json();
        setAgency(json.agency);
        show({ type: "success", title: "Settings saved", description: "Agency branding updated." });
      } else {
        const err = await res.json().catch(() => ({}));
        show({ type: "error", title: "Save failed", description: err.error || "Could not update branding." });
      }
    } catch {
      show({ type: "error", title: "Save failed", description: "Something went wrong." });
    }
  };

  if (loading) return <SettingsSkeleton />;
  if (!agency) return <div className="py-20 text-center">Failed to load settings.</div>;

  return (
    <div className="flex h-screen overflow-hidden bg-slate-50 dark:bg-slate-950">
      <DashboardSidebar active="/dashboard/settings" />
      <div className="flex-1 flex flex-col overflow-hidden">
        <DashboardHeader title="Agency settings" description="Branding, account details, and preferences." />
        <div className="flex-1 overflow-y-auto p-6">
          <div className="max-w-2xl">
            <h1 className="text-2xl font-bold text-slate-900 dark:text-white mb-2">Agency branding</h1>
            <p className="text-slate-500 dark:text-slate-400 mb-8">Customize how your agency appears to guests.</p>

            <form onSubmit={handleSave} className="space-y-6">
              <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-6 shadow-sm space-y-5">
                <div>
                  <h2 className="text-lg font-bold text-slate-900 dark:text-white mb-4 flex items-center gap-2">
                    <Palette size="18" strokeWidth="1.5" /> Branding
                  </h2>
                  <Input label="Agency name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
                  <Input label="Description" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
                  <Input label="Currency" value={form.currency} onChange={(e) => setForm({ ...form, currency: e.target.value })} />
                  <div className="space-y-2">
                    <label className="text-sm font-medium text-slate-700 dark:text-slate-300">Brand color</label>
                    <div className="flex items-center gap-3">
                      <input
                        type="color"
                        value={form.brand_color || agency.brand_color}
                        onChange={(e) => setForm({ ...form, brand_color: e.target.value })}
                        className="h-10 w-12 rounded-lg border-0 cursor-pointer bg-transparent"
                      />
                      <span className="text-sm text-slate-500 dark:text-slate-400">{form.brand_color || agency.brand_color}</span>
                    </div>
                  </div>
                </div>
                <div className="border-t border-slate-100 dark:border-slate-800/50 pt-5">
                  <h2 className="text-lg font-bold text-slate-900 dark:text-white mb-4 flex items-center gap-2">
                    <ShieldCheck size="18" strokeWidth="1.5" /> Account & security
                  </h2>
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-sm text-slate-900 dark:text-white">Demo login</p>
                        <p className="text-xs text-slate-500 dark:text-slate-400">demo@lumenstays.com / demo1234</p>
                      </div>
                      <Badge variant="default">Owner</Badge>
                    </div>
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-sm text-slate-900 dark:text-white">Agent login</p>
                        <p className="text-xs text-slate-500 dark:text-slate-400">agent@lumenstays.com / agent1234</p>
                      </div>
                      <Badge variant="default">Agent</Badge>
                    </div>
                  </div>
                </div>
              </div>

              <Button variant="brand" type="submit" className="w-full">
                Save changes
              </Button>
            </form>

            <div className="mt-10 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-6 shadow-sm">
              <h2 className="text-lg font-bold text-slate-900 dark:text-white mb-4">Live preview</h2>
              <div className="rounded-xl overflow-hidden border border-slate-200 dark:border-slate-700 bg-white p-4">
                <Brand color={form.brand_color || agency.brand_color} />
                <div className="flex items-center gap-3">
                  <div className="h-10 w-10 rounded-lg bg-slate-200 dark:bg-slate-800" />
                  <span className="font-bold text-slate-900 dark:text-white" style={{ color: form.brand_color || agency.brand_color }}>{form.name || agency.name}</span>
                </div>
                <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">{form.description || agency.description}</p>
                <Button variant="brand" size="sm" className="mt-4">Book a stay</Button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function SettingsSkeleton(): React.JSX.Element {
  return (
    <div className="flex h-screen overflow-hidden bg-slate-50 dark:bg-slate-950">
      <DashboardSidebar active="/dashboard/settings" />
      <div className="flex-1 flex flex-col overflow-hidden">
        <DashboardHeader title="Agency settings" description="Loading…" />
        <div className="flex-1 overflow-y-auto p-6">
          <div className="space-y-4">
            <div className="h-4 bg-slate-200 dark:bg-slate-800 rounded w-1/3 animate-pulse" />
            <div className="h-32 bg-slate-200 dark:bg-slate-800 rounded-xl animate-pulse" />
          </div>
        </div>
      </div>
    </div>
  );
}
