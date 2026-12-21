"use client";

import * as React from "react";
import Link from "next/link";
import { DashboardSidebar, DashboardHeader } from "@/components/DashboardSidebar";
import { StatCard } from "@/components/StatCard";
import { Badge } from "@/components/Badge";
import { EmptyState } from "@/components/EmptyState";
import { getAgency } from "@/lib/data";
import { formatCurrency } from "@/lib/format";
import { Activity, Clock, CheckCircle, Home, UserPlus, TrendingUp } from "lucide-react";
import { useToast } from "@/components/Toast";


interface KpiStat {
  icon: React.ElementType;
  title: string;
  value: string | number;
  subtitle?: string;
  trend?: { label: string; value: number; positive: boolean };
}

export default function DashboardPage(): React.JSX.Element {
  const { show } = useToast();
  const [stats, setStats] = React.useState<KpiStat[]>([]);
  const [activity, setActivity] = React.useState<any[]>([]);
  const [loading, setLoading] = React.useState(true);

  React.useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [agencyRes, bookingsRes, activityRes] = await Promise.all([
          fetch("/api/agency"),
          fetch("/api/bookings"),
          fetch("/api/activity"),
        ]);
        const agency = agencyRes.ok ? (await agencyRes.json()).agency : null;
        const bookings = bookingsRes.ok ? (await bookingsRes.json()).bookings : [];
        const acts = activityRes.ok ? (await activityRes.json()).activity : [];

        const confirmed = bookings.filter((b: any) => b.status === "confirmed");
        const revenue = confirmed.reduce((sum: number, b: any) => sum + (b.total_price || 0), 0);
        const pending = bookings.filter((b: any) => b.status === "pending").length;

        setStats([
          {
            icon: Home,
            title: "Properties",
            value: 3,
            subtitle: "Live listings",
          },
          {
            icon: TrendingUp,
            title: "Revenue (30 days)",
            value: formatCurrency(revenue, agency?.currency || "EUR"),
            subtitle: "Confirmed bookings",
            trend: { label: "vs last month", value: 12, positive: true },
          },
          {
            icon: CheckCircle,
            title: "Confirmed",
            value: confirmed.length,
            subtitle: "Upcoming arrivals",
          },
          {
            icon: UserPlus,
            title: "Pending requests",
            value: pending,
            subtitle: "Awaiting your action",
          },
        ]);
        setActivity(acts.slice(0, 8));
      } catch (e) {
        console.error(e);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [show]);

  if (loading) return <DashboardSkeleton />;

  return (
    <div className="flex h-screen overflow-hidden bg-slate-50 dark:bg-slate-950">
      <DashboardSidebar active="/dashboard" />
      <div className="flex-1 flex flex-col overflow-hidden">
        <DashboardHeader title="Overview" description="At a glance view of your agency's performance." />
        <div className="flex-1 overflow-y-auto p-6">
          <div className="grid gap-6 md:grid-cols-3 lg:grid-cols-4">
            {stats.map((s) => (
              <StatCard key={s.title} icon={s.icon} title={s.title} value={s.value} subtitle={s.subtitle} trend={s.trend} />
            ))}
          </div>

          <div className="mt-8 grid lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2">
              <Card>
                <CardHeader>
                  <CardTitle>Recent activity</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-4">
                    {activity.length ? (
                      activity.map((a) => (
                        <div key={a.id} className="flex items-start gap-3">
                          <div className="flex h-8 w-8 items-center justify-center rounded-full bg-brand-50 dark:bg-brand-900/20 text-brand-600 dark:text-brand-400 shrink-0">
                            <Activity size="16" strokeWidth="1.5" />
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="text-sm text-slate-900 dark:text-slate-100">{a.action.replace(/_/g, " ")}</p>
                            <p className="text-xs text-slate-500 dark:text-slate-400">{a.subject} #{a.subject_id}</p>
                          </div>
                          <span className="text-xs text-slate-400">{new Date(a.created_at).toLocaleDateString()}</span>
                        </div>
                      ))
                    ) : (
                      <EmptyState kind="archive" title="No recent activity" description="Activity will appear here as you manage bookings and properties." />
                    )}
                  </div>
                </CardContent>
              </Card>
            </div>
            <div className="lg:col-span-1">
              <Card>
                <CardHeader>
                  <CardTitle>Quick actions</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-3">
                    <Link href="/dashboard/properties/new" className="block px-4 py-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-medium text-slate-900 dark:text-white hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors">
                      Add property
                    </Link>
                    <Link href="/dashboard/bookings/new" className="block px-4 py-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-medium text-slate-900 dark:text-white hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors">
                      New booking
                    </Link>
                    <Link href="/dashboard/calendar" className="block px-4 py-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-medium text-slate-900 dark:text-white hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors">
                      Open calendar
                    </Link>
                  </div>
                </CardContent>
              </Card>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function Card({ children, className }: { children: React.ReactNode; className?: string }): React.JSX.Element {
  return (
    <div className={`rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-sm ${className || ""}`}>
      {children}
    </div>
  );
}

function CardHeader({ children, className }: { children: React.ReactNode; className?: string }): React.JSX.Element {
  return <div className={`p-6 border-b border-slate-200 dark:border-slate-700 ${className || ""}`}>{children}</div>;
}

function CardTitle({ children }: { children: React.ReactNode }): React.JSX.Element {
  return <h3 className="text-lg font-semibold text-slate-900 dark:text-white">{children}</h3>;
}

function CardContent({ children, className }: { children: React.ReactNode; className?: string }): React.JSX.Element {
  return <div className={`p-6 ${className || ""}`}>{children}</div>;
}

function DashboardSkeleton(): React.JSX.Element {
  return (
    <div className="flex h-screen overflow-hidden bg-slate-50 dark:bg-slate-950">
      <DashboardSidebar active="/dashboard" />
      <div className="flex-1 flex flex-col overflow-hidden">
        <DashboardHeader title="Overview" description="Loading…" />
        <div className="flex-1 overflow-y-auto p-6">
          <div className="grid gap-6 md:grid-cols-3 lg:grid-cols-4">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="h-32 bg-slate-200 dark:bg-slate-800 rounded-xl animate-pulse" />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
