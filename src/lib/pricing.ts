import { listPricingRules, listBlackouts } from "./data";
import type { PricingRule } from "./types";

function parseDate(s: string): Date {
  const [y, m, d] = s.split("-").map(Number);
  return new Date(y, m - 1, d);
}

function dateKey(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function isWeekend(d: Date): boolean {
  const day = d.getDay();
  return day === 5 || day === 6; // Friday, Saturday
}

function isBlackedOut(propertyId: string, dateStr: string): boolean {
  const blackouts = listBlackouts(propertyId);
  return blackouts.some((b) => dateStr >= b.start_date && dateStr <= b.end_date);
}

function findMultiplier(rules: PricingRule[], dateStr: string): { multiplier: number; ruleName: string | null } {
  const date = parseDate(dateStr);
  let multiplier = 1;
  let ruleName: string | null = null;
  for (const r of rules) {
    let applies = false;
    if (r.type === "seasonal" && r.start_date && r.end_date && dateStr >= r.start_date && dateStr <= r.end_date) {
      applies = true;
    }
    if (r.type === "weekend" && isWeekend(date) && r.weekdays.includes(date.getDay())) {
      applies = true;
    }
    if (applies && r.price_multiplier > multiplier) {
      multiplier = r.price_multiplier;
      ruleName = r.name;
    }
  }
  return { multiplier, ruleName };
}

export function quotePrice(propertyId: string, checkIn: string, checkOut: string, pricePerNight: number) {
  const start = parseDate(checkIn);
  const end = parseDate(checkOut);
  if (end <= start) throw new Error("check_out must be after check_in");

  const rules = listPricingRules(propertyId);
  const nights: string[] = [];
  let d = new Date(start);
  while (d < end) {
    nights.push(dateKey(d));
    d = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1);
  }

  let baseTotal = 0;
  let maxMultiplier = 1;
  let ruleName: string | null = null;
  let maxCleaningFee = 0;
  let maxMinNights = 1;

  for (const dateStr of nights) {
    const { multiplier, ruleName: rn } = findMultiplier(rules, dateStr);
    if (multiplier > maxMultiplier) {
      maxMultiplier = multiplier;
      ruleName = rn;
    }
    const rule = rules.find((r) => r.price_multiplier === multiplier && r.name === rn);
    if (rule) {
      if (rule.cleaning_fee > maxCleaningFee) maxCleaningFee = rule.cleaning_fee;
      if (rule.min_nights > maxMinNights) maxMinNights = rule.min_nights;
    }
    baseTotal += Math.round(pricePerNight * multiplier);
  }

  return {
    base_price: baseTotal,
    cleaning_fee: maxCleaningFee,
    total_price: baseTotal + maxCleaningFee,
    nights: nights.length,
    multiplier_applied: maxMultiplier,
    rule_name: ruleName,
  };
}

export function isDateAvailable(propertyId: string, checkIn: string, checkOut: string): boolean {
  const start = parseDate(checkIn);
  const end = parseDate(checkOut);
  let d = new Date(start);
  while (d < end) {
    if (isBlackedOut(propertyId, dateKey(d))) return false;
    d = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1);
  }
  return true;
}
