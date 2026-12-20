"use client";

import * as React from "react";
import { DashboardSidebar, DashboardHeader } from "@/components/DashboardSidebar";
import { Button } from "@/components/Button";
import { useToast } from "@/components/Toast";
import { ChevronLeft, ChevronRight, Calendar } from "lucide-react";


function monthName(d: Date): string {
  return d.toLocaleDateString("en-US", { month: "long", year: "numeric" });
}

function weekDays(): string[] {
  return ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
}

export default function CalendarPage(): React.JSX.Element {
  const { show } = useToast();
  const [viewDate, setViewDate] = React.useState<Date>(new Date(2026, 11, 1));
  const [bookings, setBookings] = React.useState<any[]>([]);
  const [blackouts, setBlackouts] = React.useState<any[]>([]);
  const [propertyId, setPropertyId] = React.useState<string | null>("prop_1");

  React.useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        if (propertyId) {
          const [bRes, blRes] = await Promise.all([
            fetch(`/api/bookings?property_id=${propertyId}`),
            fetch(`/api/blackouts?property_id=${propertyId}`),
          ]);
          if (bRes.ok) setBookings((await bRes.json()).bookings || []);
          if (blRes.ok) setBlackouts((await blRes.json()).blackouts || []);
        }
      } catch (e) {
        console.error(e);
      }
    })();
    return () => { cancelled = true; };
  }, [propertyId, show]);

  const year = viewDate.getFullYear();
  const month = viewDate.getMonth();
  const firstDay = new Date(year, month, 1);
  const lastDay = new Date(year, month + 1, 0);
  const startOffset = firstDay.getDay();
  const totalDays = lastDay.getDate();
  const cells = 42; // 6 weeks

  const bookedDates = new Set<string>();
  const blockedDates = new Set<string>();
  const bookingByDate = new Map<string, any[]>();
  const blackoutByDate = new Map<string, any[]>();

  for (const b of bookings) {
    let d = new Date(b.check_in);
    const end = new Date(b.check_out);
    while (d < end) {
      bookedDates.add(d.toISOString().slice(0, 10));
      const arr = bookingByDate.get(d.toISOString().slice(0, 10)) || [];
      arr.push(b);
      bookingByDate.set(d.toISOString().slice(0, 10), arr);
      d = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1);
    }
  }
  for (const bl of blackouts) {
    let d = new Date(bl.start_date);
    const end = new Date(bl.end_date);
    while (d <= end) {
      blockedDates.add(d.toISOString().slice(0, 10));
      const arr = blackoutByDate.get(d.toISOString().slice(0, 10)) || [];
      arr.push(bl);
      blackoutByDate.set(d.toISOString().slice(0, 10), arr);
      d = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1);
    }
  }

  const today = "2026-12-20";

  return (
    <div className="flex h-screen overflow-hidden bg-slate-50 dark:bg-slate-950">
      <DashboardSidebar active="/dashboard/calendar" />
      <div className="flex-1 flex flex-col overflow-hidden">
        <DashboardHeader title="Calendar" description="Availability and blocked dates across your properties." />
        <div className="flex-1 overflow-y-auto p-6">
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 mb-6">
            <div>
              <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Calendar</h1>
              <p className="text-slate-500 dark:text-slate-400">{monthName(viewDate)}</p>
            </div>
            <div className="flex gap-3">
              <Button variant="outline" size="sm" onClick={() => setPropertyId(propertyId ? null : "prop_1")}>
                <Calendar size="16" strokeWidth="1.5" /> All properties
              </Button>
              <Button variant="brand" size="sm" onClick={() => {}}>
                Block dates
              </Button>
            </div>
          </div>

          <div className="flex items-center justify-between mb-4">
            <Button variant="outline" size="sm" onClick={() => setViewDate(new Date(year, month - 1, 1))}>
              <ChevronLeft size="16" strokeWidth="2" />
            </Button>
            <Button variant="outline" size="sm" onClick={() => setViewDate(new Date(year, month + 1, 1))}>
              <ChevronRight size="16" strokeWidth="2" />
            </Button>
            <Button variant="ghost" size="sm" onClick={() => setViewDate(new Date())}>Today</Button>
          </div>

          <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 overflow-hidden shadow-sm">
            <div className="grid grid-cols-7 border-b border-slate-200 dark:border-slate-700">
              {weekDays().map((day) => (
                <div key={day} className="py-3 text-xs font-semibold text-center text-slate-500 dark:text-slate-400">{day}</div>
              ))}
            </div>
            <div className="grid grid-cols-7">
              {Array.from({ length: cells }).map((_, i) => {
                const dayIndex = i - startOffset + 1;
                const isCurrentMonth = dayIndex >= 1 && dayIndex <= totalDays;
                const date = isCurrentMonth ? new Date(year, month, dayIndex) : null;
                const dateStr = date ? date.toISOString().slice(0, 10) : "";
                const isToday = date && dateStr === today;
                const isBooked = bookedDates.has(dateStr);
                const isBlocked = blockedDates.has(dateStr);
                const dayBookings = bookingByDate.get(dateStr) || [];
                const dayBlackouts = blackoutByDate.get(dateStr) || [];

                if (!isCurrentMonth) {
                  return <div key={i} className="aspect-[1] text-slate-200 dark:text-slate-800" />;
                }

                return (
                  <div
                    key={i}
                    className="aspect-[1] border-t border-slate-100 dark:border-slate-800/50 flex flex-col items-center justify-center cursor-pointer group hover:bg-slate-50 dark:hover:bg-slate-800/30 transition-colors"
                  >
                    <span className={`text-sm font-medium ${isBooked || isBlocked ? "text-white" : "text-slate-600 dark:text-slate-300"} ${isToday ? "font-bold" : ""}`}>
                      {dayIndex}
                    </span>
                    {isBlocked && (
                      <span className="mt-0.5 h-1 w-1 rounded-full bg-red-500" />
                    )}
                    {isBooked && !isBlocked && (
                      <span className="mt-0.5 h-1 w-1 rounded-full bg-brand-500" />
                    )}
                    {dayBookings.length > 0 && (
                      <div className="absolute bottom-1 flex gap-0.5">
                        {dayBookings.slice(0, 2).map((b) => (
                          <span
                            key={b.id}
                            className="h-1.5 w-1.5 rounded-full border border-white dark:border-slate-900"
                            style={{ backgroundColor: b.status === "confirmed" ? "#10b981" : b.status === "pending" ? "#f59e0b" : "#ef4444" }}
                          />
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          <div className="mt-8 flex items-center gap-2 text-sm text-slate-500 dark:text-slate-400">
            <span className="h-1.5 w-1.5 rounded-full bg-brand-500 border border-white dark:border-slate-900" />
            <span>Available</span>
            <span className="h-1.5 w-1.5 rounded-full bg-red-500 border border-white dark:border-slate-900" />
            <span>Blocked</span>
            <span className="h-1.5 w-1.5 rounded-full border border-white dark:border-slate-900" style={{ backgroundColor: "#10b981" }} />
            <span>Confirmed booking</span>
          </div>
        </div>
      </div>
    </div>
  );
}
