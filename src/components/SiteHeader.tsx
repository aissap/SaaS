"use client";

import * as React from "react";
import Link from "next/link";
import { cn } from "./ui";
import { ChevronDown, House, Search, Menu, X } from "lucide-react";
import { Button } from "./Button";

interface SiteHeaderProps {
  brandColor?: string;
  onMenuToggle?: () => void;
  menuOpen?: boolean;
}

export function SiteHeader({ brandColor, onMenuToggle, menuOpen = false }: SiteHeaderProps): React.JSX.Element {
  const [scrolled, setScrolled] = React.useState(false);

  React.useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    window.addEventListener("scroll", onScroll);
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <header
      className={cn(
        "sticky top-0 z-40 transition-all duration-300",
        scrolled ? "shadow-sm" : "shadow-none",
        "border-b border-slate-200 dark:border-slate-700/50"
      )}
      style={{
        backgroundColor: scrolled ? "rgba(250, 250, 252, 0.8)" : "rgba(250, 250, 252, 0)",
        backdropFilter: scrolled ? "blur(12px)" : "none",
        WebkitBackdropFilter: scrolled ? "blur(12px)" : "none",
      } as React.CSSProperties}
    >
      <div className="flex items-center justify-between px-6 py-4">
        <Link
          href="/"
          className="flex items-center gap-2"
          style={{ color: brandColor || "#0ea5e9" }}
        >
          <House size="20" strokeWidth="2" />
          <span className="font-bold text-xl tracking-tight">360<span className="text-brand-600">View</span></span>
        </Link>

        <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600 dark:text-slate-400">
          <Link href="/listings" className="hover:text-brand-600 transition-colors">
            Stays
          </Link>
        </nav>

        <div className="hidden md:flex items-center gap-4">
          <Button variant="ghost" size="sm">
            <Link href="/login">Sign in</Link>
          </Button>
          <Button variant="brand" size="sm">List your property</Button>
        </div>

        <button
          className="md:hidden p-2 text-slate-600"
          onClick={onMenuToggle}
          aria-label="Toggle menu"
        >
          {menuOpen ? <X size="20" strokeWidth="2" /> : <Menu size="20" strokeWidth="2" />}
        </button>
      </div>
    </header>
  );
}
