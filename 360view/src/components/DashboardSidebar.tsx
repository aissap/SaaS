"use client";

import * as React from "react";
import Link from "next/link";
import { cn } from "./ui";
import {
  Layout, DollarSign, Calendar, Users, Settings, Image, BookOpen,
  List, Activity, ShieldCheck, LogOut, ChevronRight, Building2,
} from "lucide-react";

interface NavItem {
  href: string;
  label: string;
  icon: React.ElementType;
}

const NAV: NavItem[] = [
  { href: "/dashboard", label: "Overview", icon: Layout },
  { href: "/dashboard/properties", label: "Properties", icon: Building2 },
  { href: "/dashboard/bookings", label: "Bookings", icon: Calendar },
  { href: "/dashboard/calendar", label: "Calendar", icon: Calendar },
  { href: "/dashboard/pricing", label: "Pricing", icon: DollarSign },
  { href: "/dashboard/settings", label: "Settings", icon: Settings },
];

interface DashboardSidebarProps {
  active?: string;
}

export function DashboardSidebar({ active }: DashboardSidebarProps): React.JSX.Element {
  return (
    <aside className="fixed inset-y-0 left-0 z-30 w-64 border-r border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 flex flex-col">
      <div className="p-6 border-b border-slate-200 dark:border-slate-700">
        <span className="font-bold text-lg tracking-tight">360<span className="text-brand-600">View</span></span>
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">Agency dashboard</p>
      </div>

      <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
        {NAV.map((item) => {
          const isActive = active === item.href || (active && active.startsWith(item.href + "/"));
          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors",
                isActive
                  ? "bg-brand-50 dark:bg-brand-900/20 text-brand-700 dark:text-brand-300"
                  : "text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/50",
              )}
            >
              <item.icon size="18" strokeWidth="1.5" />
              {item.label}
              {isActive && <ChevronRight size="14" strokeWidth="2" className="ml-auto text-slate-400" />}
            </Link>
          );
        })}
      </nav>

      <div className="p-4 border-t border-slate-200 dark:border-slate-700">
        <Link
          href="/logout"
          className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/20 transition-colors"
        >
          <LogOut size="18" strokeWidth="1.5" />
          Sign out
        </Link>
      </div>
    </aside>
  );
}

export function DashboardHeader({ title, description, brandColor }: { title: string; description?: string; brandColor?: string }): React.JSX.Element {
  return (
    <header className="px-6 py-4 border-b border-slate-200 dark:border-slate-700 bg-white/80 dark:bg-slate-900/80 backdrop-blur sticky top-0 z-10">
      <div className="max-w-7xl mx-auto">
        <h1 className="text-xl font-semibold text-slate-900 dark:text-slate-100">{title}</h1>
        {description && <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">{description}</p>}
      </div>
    </header>
  );
}
