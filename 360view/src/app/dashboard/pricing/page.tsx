"use client";

import * as React from "react";
import { DashboardSidebar, DashboardHeader } from "@/components/DashboardSidebar";
import { Button } from "@/components/Button";
import { Input } from "@/components/Input";
import { Badge } from "@/components/Badge";
import { useToast } from "@/components/Toast";
import { Plus, Trash2, DollarSign, Clock } from "lucide-react";
import { EmptyState } from "@/components/EmptyState";


export default function PricingPage(): React.JSX.Element {
  const { show } = useToast();
  const [propertyId, setPropertyId] = React.useState<string | null>("prop_1");
  const [rules, setRules] = React.useState<any[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [open, setOpen] = React.useState(false);
  const [form, setForm] = React.useState({ name: "", type: "seasonal" as const, start_date: "", end_date: "", price_multiplier: "1", min_nights: "1", cleaning_fee: "0", weekdays: "" });

  React.useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        if (propertyId) {
          const res = await fetch(`/api/pricing?property_id=${propertyId}`);
          if (res.ok) setRules((await res.json()).rules || []);
        }
      } catch (e) {
        console.error(e);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [propertyId, show]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!propertyId) return;
    try {
      const res = await fetch("/api/pricing", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          property_id: propertyId,
          name: form.name,
          type: form.type,
          start_date: form.start_date || null,
          end_date: form.end_date || null,
          weekdays: form.weekdays ? form.weekdays.split(",").map((s) => Number(s.trim())).filter((n) => !isNaN(n)) : [],
          price_multiplier: Number(form.price_multiplier || 1),
          min_nights: Number(form.min_nights || 1),
          cleaning_fee: Number(form.cleaning_fee || 0),
        }),
      });
      if (res.ok) {
        const json = await res.json();
        setRules([...rules, json.rule]);
        setOpen(false);
        setForm({ name: "", type: "seasonal", start_date: "", end_date: "", price_multiplier: "1", min_nights: "1", cleaning_fee: "0", weekdays: "" });
        show({ type: "success", title: "Pricing rule created" });
      }
    } catch {
      show({ type: "error", title: "Failed to create rule" });
    }
  };

  const handleDelete = async (id: string) => {
    if (!window.confirm("Delete this pricing rule?")) return;
    try {
      await fetch(`/api/pricing/${id}`, { method: "DELETE" });
      setRules(rules.filter((r) => r.id !== id));
      show({ type: "success", title: "Rule deleted" });
    } catch {
      show({ type: "error", title: "Delete failed" });
    }
  };

  if (loading) return <PricingSkeleton />;

  return (
    <div className="flex h-screen overflow-hidden bg-slate-50 dark:bg-slate-950">
      <DashboardSidebar active="/dashboard/pricing" />
      <div className="flex-1 flex flex-col overflow-hidden">
        <DashboardHeader title="Pricing" description="Seasonal and weekend pricing rules with live quotes." />
        <div className="flex-1 overflow-y-auto p-6">
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 mb-6">
            <div>
              <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Pricing rules</h1>
              <p className="text-slate-500 dark:text-slate-400">Dynamic seasonal and weekend rates per property.</p>
            </div>
            <div className="flex gap-3">
              <select
                value={propertyId || ""}
                onChange={(e) => setPropertyId(e.target.value || null)}
                className="text-sm border border-slate-200 dark:border-slate-700 rounded-md bg-white dark:bg-slate-900 px-3 py-2 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-brand"
              >
                <option value="prop_1">Sunny Loft - Marais</option>
                <option value="prop_2">Eiffel View Studio</option>
                <option value="prop_3">Canal Saint‑Martin Apartment</option>
              </select>
              <Button variant="brand" size="sm" onClick={() => setOpen(true)}>
                <Plus size="16" strokeWidth="2" className="mr-2" /> Add rule
              </Button>
            </div>
          </div>

          <div className="grid md:grid-cols-3 gap-6">
            {rules.length ? (
              rules.map((rule) => (
                <Card key={rule.id} rule={rule} onDelete={handleDelete} />
              ))
            ) : (
              <EmptyState kind="archive" title="No pricing rules" description="Add seasonal or weekend pricing rules for this property." />
            )}
          </div>

          {open && (
            <RuleForm form={form} onChange={setForm} onSubmit={handleCreate} onClose={() => setOpen(false)} />
          )}
        </div>
      </div>
    </div>
  );
}

function Card({ rule, onDelete }: { rule: any; onDelete: (id: string) => void }): React.JSX.Element {
  const isWeekend = rule.type === "weekend";
  return (
    <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-5 shadow-sm">
      <div className="flex items-start justify-between mb-2">
        <h3 className="text-sm font-semibold text-slate-900 dark:text-white">{rule.name}</h3>
        <Badge variant="brand">{isWeekend ? "Weekend" : "Seasonal"}</Badge>
      </div>
      <p className="text-xs text-slate-500 dark:text-slate-400 mb-3">
        {isWeekend ? `Weekends ×${rule.price_multiplier}` : `${rule.start_date} → ${rule.end_date}: ×${rule.price_multiplier}`}
        {rule.min_nights > 1 && <span className="ml-2">Min {rule.min_nights} nights</span>}
        {rule.cleaning_fee > 0 && <span className="ml-2">Cleaning {rule.cleaning_fee / 100}</span>}
      </p>
      <button onClick={() => onDelete(rule.id)} className="text-xs text-red-600 dark:text-red-400 hover:underline">
        Delete
      </button>
    </div>
  );
}

function RuleForm({ form, onChange, onSubmit, onClose }: { form: any; onChange: (v: any) => void; onSubmit: (e: React.FormEvent) => void; onClose: () => void }): React.JSX.Element {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm" onClick={onClose}>
      <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-700 p-6 max-w-md w-full mx-4 shadow-xl" onClick={(e) => e.stopPropagation()}>
        <h3 className="text-lg font-bold text-slate-900 dark:text-white mb-4">Add pricing rule</h3>
        <form onSubmit={onSubmit} className="space-y-4">
          <Input label="Rule name" value={form.name} onChange={(e) => onChange({ ...form, name: e.target.value })} />
          <div className="space-y-2">
            <label className="text-sm font-medium text-slate-700 dark:text-slate-300">Type</label>
            <select
              value={form.type}
              onChange={(e) => onChange({ ...form, type: e.target.value })}
              className="w-full border border-slate-200 dark:border-slate-700 rounded-md bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-brand"
            >
              <option value="seasonal">Seasonal</option>
              <option value="weekend">Weekend</option>
            </select>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <Input label="Start date" type="date" value={form.start_date} onChange={(e) => onChange({ ...form, start_date: e.target.value })} />
            <Input label="End date" type="date" value={form.end_date} onChange={(e) => onChange({ ...form, end_date: e.target.value })} />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <Input label="Price multiplier" type="number" step="0.05" value={form.price_multiplier} onChange={(e) => onChange({ ...form, price_multiplier: e.target.value })} />
            <Input label="Min nights" type="number" value={form.min_nights} onChange={(e) => onChange({ ...form, min_nights: e.target.value })} />
          </div>
          <Input label="Cleaning fee" type="number" value={form.cleaning_fee} onChange={(e) => onChange({ ...form, cleaning_fee: e.target.value })} />
          <Input label="Weekdays (e.g. 5,6)" placeholder="5,6" value={form.weekdays} onChange={(e) => onChange({ ...form, weekdays: e.target.value })} />
          <div className="flex justify-end gap-2 pt-4">
            <Button variant="ghost" size="sm" onClick={onClose}>Cancel</Button>
            <Button variant="brand" size="sm" type="submit">Create rule</Button>
          </div>
        </form>
      </div>
    </div>
  );
}

function PricingSkeleton(): React.JSX.Element {
  return (
    <div className="flex h-screen overflow-hidden bg-slate-50 dark:bg-slate-950">
      <DashboardSidebar active="/dashboard/pricing" />
      <div className="flex-1 flex flex-col overflow-hidden">
        <DashboardHeader title="Pricing" description="Loading…" />
        <div className="flex-1 overflow-y-auto p-6">
          <div className="space-y-4">
            <div className="h-8 bg-slate-200 dark:bg-slate-800 rounded w-1/3 animate-pulse" />
            {[1,2,3].map((i) => (
              <div key={i} className="h-24 bg-slate-200 dark:bg-slate-800 rounded-xl animate-pulse" />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
