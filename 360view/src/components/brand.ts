"use client";

import { useEffect } from "react";

export function Brand({ color }: { color?: string }): React.ReactNode {
  useEffect(() => {
    if (typeof document === "undefined") return;
    if (!color) return;
    document.documentElement.style.setProperty("--brand", color);
    document.documentElement.style.setProperty("--brand-dark", shade(color, -15));
  }, [color]);
  return null;
}

function shade(hex: string, percent: number): string {
  const c = hex.replace("#", "");
  const rgb = parseInt(c, 16);
  const r = Math.max(0, Math.min(255, ((rgb >> 16) & 0xff) + (255 * percent) / 100));
  const g = Math.max(0, Math.min(255, ((rgb >> 8) & 0xff) + (255 * percent) / 100));
  const b = Math.max(0, Math.min(255, (rgb & 0xff) + (255 * percent) / 100));
  return `#${((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1)}`;
}
