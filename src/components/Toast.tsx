"use client";

import * as React from "react";
import { cn } from "./ui";
import { CheckCircle, AlertCircle, Info } from "lucide-react";

type ToastType = "success" | "error" | "info";

interface ToastItem {
  id: string;
  type: ToastType;
  title: string;
  description?: string;
}

const icons: Record<ToastType, React.ElementType> = {
  success: CheckCircle,
  error: AlertCircle,
  info: Info,
};

const typeColors: Record<ToastType, string> = {
  success: "text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-900/10 border-emerald-200 dark:border-emerald-800",
  error: "text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-900/10 border-red-200 dark:border-red-800",
  info: "text-brand-600 dark:text-brand-400 bg-brand-50 dark:bg-brand-900/10 border-brand-200 dark:border-brand-800",
};

export function ToastItemComp({ type, title, description, onClose }: { type: ToastType; title: string; description?: string; onClose: () => void }): React.JSX.Element {
  const Icon = icons[type];
  return (
    <div className={cn(
      typeColors[type],
      "flex items-start gap-3 rounded-lg border px-4 py-3 shadow-lg animate-in",
      "dark:border-slate-700 dark:bg-slate-900"
    )}
      role="alert"
    >
      <div className="flex shrink-0 items-center mt-0.5">
        <Icon size="18" strokeWidth="1.5" />
      </div>
      <div className="flex-1 leading-none">
        <h4 className="text-sm font-semibold text-slate-900 dark:text-slate-100">{title}</h4>
        {description && (
          <p className="mt-0.5 text-sm text-slate-600 dark:text-slate-400">{description}</p>
        )}
      </div>
      <button
        onClick={onClose}
        className="flex shrink-0 items-center text-slate-400 hover:text-slate-600 dark:hover:text-slate-300"
      >
        <span className="sr-only">Close</span>
        <span className="text-sm leading-none">×</span>
      </button>
    </div>
  );
}

export interface ToastContextValue {
  show: (toast: { type: ToastType; title: string; description?: string }) => void;
  dismiss: (id: string) => void;
}

export const ToastContext = React.createContext<ToastContextValue | null>(null);

export function useToast(): ToastContextValue {
  const ctx = React.useContext(ToastContext);
  if (!ctx) throw new Error("useToast must be used within a ToastProvider");
  return ctx;
}

export function ToastProvider({ children }: { children: React.ReactNode }): React.JSX.Element {
  const [toasts, setToasts] = React.useState<ToastItem[]>([]);

  const show = (toast: { type: ToastType; title: string; description?: string }) => {
    const id = Math.random().toString(36).slice(2);
    setToasts((prev) => [...prev, { ...toast, id }]);
  };

  const dismiss = (id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  };

  React.useEffect(() => {
    const timers = toasts.map((t) => setTimeout(() => dismiss(t.id), 5000));
    return () => timers.forEach((t) => clearTimeout(t));
  }, [toasts]);

  return (
    <ToastContext.Provider value={{ show, dismiss }}>
      {children}
      <div className="fixed top-4 right-4 z-50 flex flex-col gap-2 pointer-events-none">
        {toasts.map((t) => (
          <div key={t.id} className="pointer-events-auto w-full max-w-xs">
            <ToastItemComp type={t.type} title={t.title} description={t.description} onClose={() => dismiss(t.id)} />
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}
