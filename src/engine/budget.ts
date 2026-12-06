import { CHAIN_IDS } from '@/data/catalog';
import type { ChainId, Purchase } from '@/types';

import type { Recommendation } from './optimize';
import { round2 } from './pricing';

const DAY = 86_400_000;

const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate());

function anchor(planStart: string | undefined, now: Date) {
  return planStart ? new Date(`${planStart}T00:00:00`) : startOfDay(now);
}

/**
 * Budget weeks start on the weekday the user started planning, so the budget week
 * and the meal-plan week line up. Week 0 is the first planned week; earlier weeks are negative.
 */
export function weekOf(date: Date, planStart: string | undefined, now = new Date()) {
  const days = Math.round((startOfDay(date).getTime() - anchor(planStart, now).getTime()) / DAY);
  return Math.floor(days / 7);
}

export function weekStartDate(week: number, planStart: string | undefined, now = new Date()) {
  const a = anchor(planStart, now);
  return new Date(a.getFullYear(), a.getMonth(), a.getDate() + week * 7);
}

/** Day 0–6 within its budget week. */
export function dayOfWeek(date: Date, planStart: string | undefined, now = new Date()) {
  const days = Math.round((startOfDay(date).getTime() - anchor(planStart, now).getTime()) / DAY);
  return ((days % 7) + 7) % 7;
}

export type WeekSummary = {
  week: number;
  start: Date;
  spent: number;
  budget: number;
  remaining: number;
  byDay: number[];
  byStore: { chain: ChainId | 'other'; amount: number }[];
  saved: number;
  purchases: Purchase[];
};

export function summarizeWeek(purchases: Purchase[], planStart: string | undefined, week: number, budget: number, now = new Date()): WeekSummary {
  const inWeek = purchases
    .filter((p) => weekOf(new Date(p.date), planStart, now) === week)
    .sort((a, b) => b.date.localeCompare(a.date));
  const byDay = Array<number>(7).fill(0);
  const stores = new Map<ChainId | 'other', number>();
  let spent = 0, saved = 0;
  for (const p of inWeek) {
    spent += p.amount;
    saved += p.saved ?? 0;
    byDay[dayOfWeek(new Date(p.date), planStart, now)] += p.amount;
    stores.set(p.chain, (stores.get(p.chain) ?? 0) + p.amount);
  }
  return {
    week,
    start: weekStartDate(week, planStart, now),
    spent: round2(spent),
    budget,
    remaining: round2(budget - spent),
    byDay: byDay.map(round2),
    byStore: [...stores].map(([chain, amount]) => ({ chain, amount: round2(amount) })).sort((a, b) => b.amount - a.amount),
    saved: round2(saved),
    purchases: inWeek,
  };
}

/** Spent per week, from the first week with a purchase up to `upTo`, at most `max` weeks. */
export function weeklyHistory(purchases: Purchase[], planStart: string | undefined, budget: number, upTo: number, max = 8, now = new Date()) {
  if (!purchases.length) return [];
  const first = Math.min(...purchases.map((p) => weekOf(new Date(p.date), planStart, now)));
  const from = Math.max(first, upTo - max + 1);
  const out: { week: number; start: Date; spent: number; within: boolean }[] = [];
  for (let w = from; w <= upTo; w++) {
    const s = summarizeWeek(purchases, planStart, w, budget, now);
    out.push({ week: w, start: s.start, spent: s.spent, within: s.spent <= budget });
  }
  return out;
}

export function totalSaved(purchases: Purchase[]) {
  return round2(purchases.reduce((s, p) => s + (p.saved ?? 0), 0));
}

/**
 * Estimate for a shop at one chain: what Avanta expects those items to cost there, and how much
 * that is below buying the same items at the average of the user's stores.
 */
export function estimateShop(rec: Recommendation | null, chain: ChainId, itemIds: string[]) {
  if (!rec) return { estimated: 0, saved: 0 };
  let estimated = 0, average = 0;
  for (const id of itemIds) {
    const line = rec.best.lines.find((l) => l.line.item.id === id && l.priced?.chain === chain);
    if (!line?.priced) continue;
    estimated += line.priced.cost;
    const costs = rec.singleStore
      .map((p) => p.lines.find((l) => l.line.item.id === id)?.priced?.cost)
      .filter((c): c is number => c != null);
    average += costs.length ? costs.reduce((s, c) => s + c, 0) / costs.length : line.priced.cost;
  }
  return { estimated: round2(estimated), saved: round2(Math.max(0, average - estimated)) };
}

export type MonthReport = {
  year: number;
  /** 0–11 */
  month: number;
  days: number;
  /** Days of the month that have passed, counting today; all of them for past months. */
  elapsed: number;
  budget: number;
  spent: number;
  saved: number;
  shops: number;
  averageShop: number;
  byStore: { chain: ChainId | 'other'; amount: number }[];
  /** Spending at this pace for the whole month: current month only, from day 7 so one big shop doesn't skew it. */
  projected: number | null;
  previousSpent: number | null;
};

const inMonth = (p: Purchase, year: number, month: number) => {
  const d = new Date(p.date);
  return d.getFullYear() === year && d.getMonth() === month;
};

/** Spending and savings for one calendar month, against the weekly budget spread over its days. */
export function monthReport(purchases: Purchase[], year: number, month: number, weeklyBudget: number, now = new Date()): MonthReport {
  const days = new Date(year, month + 1, 0).getDate();
  const current = now.getFullYear() === year && now.getMonth() === month;
  const future = new Date(year, month, 1) > now;
  const elapsed = current ? now.getDate() : future ? 0 : days;
  const list = purchases.filter((p) => inMonth(p, year, month));
  const stores = new Map<ChainId | 'other', number>();
  let spent = 0, saved = 0;
  for (const p of list) {
    spent += p.amount;
    saved += p.saved ?? 0;
    stores.set(p.chain, (stores.get(p.chain) ?? 0) + p.amount);
  }
  const prev = new Date(year, month - 1, 1);
  const prevList = purchases.filter((p) => inMonth(p, prev.getFullYear(), prev.getMonth()));
  return {
    year,
    month,
    days,
    elapsed,
    budget: round2((weeklyBudget * days) / 7),
    spent: round2(spent),
    saved: round2(saved),
    shops: list.length,
    averageShop: list.length ? round2(spent / list.length) : 0,
    byStore: [...stores].map(([chain, amount]) => ({ chain, amount: round2(amount) })).sort((a, b) => b.amount - a.amount),
    projected: current && elapsed >= 7 ? round2((spent / elapsed) * days) : null,
    previousSpent: prevList.length ? round2(prevList.reduce((s, p) => s + p.amount, 0)) : null,
  };
}

/** Months (newest first) from the first purchase up to now. */
export function reportMonths(purchases: Purchase[], now = new Date()) {
  if (!purchases.length) return [];
  const first = new Date(Math.min(...purchases.map((p) => new Date(p.date).getTime())));
  const out: { year: number; month: number }[] = [];
  for (let d = new Date(now.getFullYear(), now.getMonth(), 1); d >= new Date(first.getFullYear(), first.getMonth(), 1); d.setMonth(d.getMonth() - 1)) {
    out.push({ year: d.getFullYear(), month: d.getMonth() });
  }
  return out;
}

const CHAIN_OR_OTHER = new Set<string>([...CHAIN_IDS, 'other']);

/** Saved purchases that can be counted: a damaged entry is left out rather than turning totals into NaN. */
export function validPurchases(saved: unknown): Purchase[] {
  if (!Array.isArray(saved)) return [];
  return saved.filter(
    (p): p is Purchase =>
      !!p && typeof p === 'object' &&
      typeof p.id === 'string' &&
      typeof p.date === 'string' && !Number.isNaN(Date.parse(p.date)) &&
      typeof p.amount === 'number' && Number.isFinite(p.amount) && p.amount >= 0 &&
      CHAIN_OR_OTHER.has(p.chain) &&
      (p.estimated == null || Number.isFinite(p.estimated)) &&
      (p.saved == null || Number.isFinite(p.saved)),
  );
}

/** Largest budget accepted, in €: a week's; a day's is a seventh of it. */
export const MAX_WEEKLY_BUDGET = 7000;
export const maxBudget = (period: 'day' | 'week') => (period === 'day' ? MAX_WEEKLY_BUDGET / 7 : MAX_WEEKLY_BUDGET);

/** Largest single expense accepted, in €: catches a slipped decimal point (2450 for 24,50). */
export const MAX_EXPENSE = 2000;

/**
 * A receipt total typed by the user ("24,50", "24.5", "24 €"), in €, or null when it isn't a
 * plain amount above zero and at most `max`. "12abc" or "1.2.3" are refused, not read as 12 or 1.2.
 */
export function parseEuro(text: string, max = MAX_EXPENSE): number | null {
  const s = text.trim().replace(/\s*€$/, '').replace(/^€\s*/, '');
  if (!/^\d{1,6}(?:[.,]\d{1,2})?$/.test(s)) return null;
  const n = Number(s.replace(',', '.'));
  return n > 0 && n <= max ? Math.round(n * 100) / 100 : null;
}

export function newId() {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}
