"use client";

import * as React from "react";
import { cn } from "./ui";

interface TabsProps {
  children: React.ReactNode;
  defaultValue?: string;
  className?: string;
}

interface TabsListProps {
  children: React.ReactNode;
  className?: string;
}

interface TabsTriggerProps {
  children: React.ReactNode;
  value: string;
  className?: string;
}

interface TabsContentProps {
  children: React.ReactNode;
  value: string;
  className?: string;
}

export function Tabs({ children, defaultValue, className }: TabsProps): React.JSX.Element {
  const [value, setValue] = React.useState(defaultValue ?? "");
  const context = React.useMemo(() => ({ value, setValue }), [value]);
  return (
    <TabsContext.Provider value={context}>
      <div className={cn("relative", className)}>{children}</div>
    </TabsContext.Provider>
  );
}

const TabsContext = React.createContext<{ value: string; setValue: (v: string) => void } | null>(null);

function useTabs() {
  const ctx = React.useContext(TabsContext);
  if (!ctx) throw new Error("Tabs components must be used within <Tabs>");
  return ctx;
}

export function TabsList({ children, className }: TabsListProps): React.JSX.Element {
  return <div className={cn("flex", className)}>{children}</div>;
}

export function TabsTrigger({ children, value, className }: TabsTriggerProps): React.JSX.Element {
  const { value: active, setValue } = useTabs();
  const active_ = active === value;
  return (
    <button
      onClick={() => setValue(value)}
      className={cn(
        "inline-flex items-center justify-center whitespace-nowrap rounded-md text-sm font-medium transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 data-[state=active]:bg-brand-50 dark:data-[state=active]:bg-brand-900/20 data-[state=active]:text-brand-700 dark:data-[state=active]:text-brand-400 data-[state=active]:border-brand-500 dark:data-[state=active]:border-brand-500 border-b-2 border-transparent",
        className
      )}
      data-state={active_ ? "active" : "inactive"}
    >
      {children}
    </button>
  );
}

export function TabsContent({ children, value, className }: TabsContentProps): React.JSX.Element {
  const { value: active } = useTabs();
  const active_ = active === value;
  return (
    <div className={cn("data-[state=active]:animate-in data-[state=active]:fade-in data-[state=active]:zoom-in data-[state=active]:duration-200", className)} data-state={active_ ? "active" : "inactive"}>
      {active_ ? <div>{children}</div> : null}
    </div>
  );
}
