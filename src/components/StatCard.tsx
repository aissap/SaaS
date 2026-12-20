"use client";

import * as React from "react";
import { cn } from "./ui";
import { Card, CardHeader } from "./Card";

interface StatCardProps {
  title: string;
  value: string | number;
  subtitle?: string;
  trend?: { label: string; value: number; positive: boolean };
  icon?: React.ElementType;
}

export function StatCard({ title, value, subtitle, trend, icon: Icon }: StatCardProps): React.JSX.Element {
  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex flex-row items-center justify-between">
          <div>
            <p className="text-sm text-slate-500 dark:text-slate-400">{title}</p>
            {subtitle && <p className="text-xs text-slate-400 dark:text-slate-500">{subtitle}</p>}
          </div>
          {Icon && (
            <div className="flex h-9 w-9 items-center justify-center rounded-md bg-brand-50 dark:bg-brand-900/20 text-brand-600 dark:text-brand-400">
              <Icon size="20" strokeWidth="1.5" />
            </div>
          )}
        </div>
        <div className="mt-2 flex items-baseline gap-1">
          <span className="text-2xl font-bold text-slate-900 dark:text-slate-100">{value}</span>
          {trend && (
            <span className={`text-sm font-medium ${trend.positive ? "text-emerald-600 dark:text-emerald-400" : "text-red-600 dark:text-red-400"}`}>
              {trend.positive ? "↑" : "↓"} {trend.value}%
            </span>
          )}
        </div>
      </CardHeader>
    </Card>
  );
}
