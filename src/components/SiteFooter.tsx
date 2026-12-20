"use client";

import * as React from "react";
import Link from "next/link";
import { cn } from "./ui";

export function SiteFooter(): React.JSX.Element {
  const [year] = React.useState(new Date(2026, 11, 20).getFullYear());
  return (
    <footer className="border-t border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 mt-auto">
      <div className="px-6 py-12 flex flex-col md:flex-row md:items-center md:justify-between gap-6">
        <div className="flex items-center gap-2">
          <span className="font-bold text-lg tracking-tight">360<span className="text-brand-600">View</span></span>
        </div>
        <nav className="flex gap-6 text-sm text-slate-500 dark:text-slate-400">
          <Link href="/listings" className="hover:text-brand-600 transition-colors">
            Stays
          </Link>
          <Link href="/about" className="hover:text-brand-600 transition-colors">
            About
          </Link>
          <Link href="/contact" className="hover:text-brand-600 transition-colors">
            Contact
          </Link>
        </nav>
        <p className="text-xs text-slate-400">
          © {year} 360view. All rights reserved.
        </p>
      </div>
    </footer>
  );
}
