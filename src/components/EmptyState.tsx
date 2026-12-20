"use client";

import * as React from "react";
import { cn } from "./ui";
import { Archive, Coffee, Building2, Calendar, MessageCircle } from "lucide-react";

const icons: Record<string, React.ElementType> = {
  archive: Archive,
  coffee: Coffee,
  building: Building2,
  calendar: Calendar,
  message: MessageCircle,
};

interface EmptyStateProps {
  kind?: keyof typeof icons;
  title: string;
  description?: string;
  action?: React.JSX.Element;
}

export function EmptyState({ kind = "archive", title, description, action }: EmptyStateProps): React.JSX.Element {
  const Icon = icons[kind];
  return (
    <div className="flex flex-col items-center justify-center gap-3 text-center py-20">
      <div className="flex h-16 w-16 items-center justify-center rounded-full bg-slate-100 dark:bg-slate-800 p-1.5 text-slate-400">
        <Icon size="24" strokeWidth="1.5" />
      </div>
      <h3 className="text-lg font-semibold text-slate-900 dark:text-slate-100">{title}</h3>
      {description && <p className="text-sm text-slate-500 dark:text-slate-400 max-w-xs">{description}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}
