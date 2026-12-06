import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';

import { priceDrops, snapshot, type PriceDrop, type PriceSnapshot } from '@/engine/extras';
import type { recommend } from '@/engine/optimize';
import { isoDate, planWeek } from '@/engine/planner';
import { withoutEndedPromos } from '@/engine/pricing';
import { forgetDownloads, loadCity, loadIndex, type FeedSource } from '@/services/feed';
import { findStores } from '@/services/stores';
import type { CityPrices, FeedIndex, Store } from '@/types';

import { useProfile } from './profile';
import { readJson, writeJson } from './storage';
import { useToday } from './today';
import { t } from '@/i18n';

type Ctx = {
  index: FeedIndex | null;
  city: CityPrices | null;
  citySource: FeedSource | null;
  stores: Store[];
  storesError: string | null;
  loading: boolean;
  error: string | null;
  plan: ReturnType<typeof planWeek> | null;
  /** List items that got cheaper since the previous price report. */
  drops: PriceDrop[];
  /** € per unit (kg, l, piece) of each list item at the recommended store. */
  unitCost: Record<string, number>;
  recommendation: ReturnType<typeof recommend>;
  checked: Record<string, boolean>;
  toggleChecked: (id: string) => void;
  clearChecked: () => void;
  refresh: () => void;
  /** Goes up on every refresh, for views that download more data. */
  refreshes: number;
  /** Start a fresh 7-day plan from today: clears swaps and ticks. */
  startNewWeek: () => void;
};

const DataContext = createContext<Ctx | null>(null);
const CHECKED_KEY = 'avanta:checked';

export function DataProvider({ children }: { children: ReactNode }) {
  const { profile, update } = useProfile();
  const [index, setIndex] = useState<FeedIndex | null>(null);
  const [loadedCity, setCity] = useState<CityPrices | null>(null);
  const today = useToday();
  // a promo price is dropped the day after it ends, also while the app stays open
  const city = useMemo(() => (loadedCity ? withoutEndedPromos(loadedCity, today) : null), [loadedCity, today]);
  const [citySource, setCitySource] = useState<FeedSource | null>(null);
  const [foundStores, setStores] = useState<Store[]>([]);
  const [storesError, setStoresError] = useState<string | null>(null);
  /** Which city load (city + refresh count) has finished; loading until it matches. */
  const [loadedFor, setLoadedFor] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [checked, setChecked] = useState<Record<string, boolean>>({});
  const [nonce, setNonce] = useState(0);

  useEffect(() => {
    readJson<Record<string, boolean>>(CHECKED_KEY).then((stored) => {
      if (!stored) return;
      setChecked((prev) => {
        if (!Object.keys(prev).length) return stored;
        // a tick made while loading is kept, and the merged ticks saved
        const merged = { ...stored, ...prev };
        writeJson(CHECKED_KEY, merged);
        return merged;
      });
    });
  }, []);

  useEffect(() => {
    loadIndex().then((r) => setIndex(r.data)).catch(() => setError(t('Could not load the price list')));
  }, [nonce]);

  const ekatte = profile.city?.ekatte;
  const cityKey = ekatte ? `${ekatte}#${nonce}` : null;
  const loading = cityKey !== null && loadedFor !== cityKey;
  useEffect(() => {
    if (!ekatte || !cityKey) return;
    let live = true;
    loadCity(ekatte)
      .then((r) => {
        if (!live) return;
        if (!r) { setError(t('No price data for your city yet')); setCity(null); return; }
        setError(null);
        setCity(r.data);
        setCitySource(r.source);
      })
      .catch(() => live && setError(t('Could not load prices')))
      .finally(() => live && setLoadedFor(cityKey));
    return () => { live = false; };
  }, [ekatte, cityKey]);

  const lat = profile.location?.lat;
  const lon = profile.location?.lon;
  useEffect(() => {
    if (lat == null || lon == null) return;
    let live = true;
    findStores({ lat, lon }, profile.radiusKm)
      .then((s) => { if (live) { setStores(s); setStoresError(null); } })
      .catch(() => {
        if (!live) return;
        // stores from another radius or place would be wrong: show none rather than stale ones
        setStores([]);
        setStoresError(t('Could not load nearby stores. Check your connection.'));
      });
    return () => { live = false; };
  }, [lat, lon, profile.radiusKm, nonce]);

  // stores near the user only matter while the user's own town is the one selected
  const locatedIn = profile.location?.ekatte;
  const stores = useMemo(() => (locatedIn && locatedIn === ekatte ? foundStores : []), [foundStores, locatedIn, ekatte]);

  /** Chains the user picked that actually have prices in their city. */
  const chains = useMemo(
    () => profile.chains.filter((c) => city?.prices[c]),
    [profile.chains, city],
  );

  // The first planned week starts the day onboarding is finished.
  useEffect(() => {
    if (profile.onboarded && !profile.planStart) update({ planStart: isoDate() });
  }, [profile.onboarded, profile.planStart, update]);

  const plan = useMemo(() => (city && chains.length ? planWeek(profile, city, chains, stores) : null), [profile, city, chains, stores]);

  // worked out by the planner with the same stores and settings: not computed twice
  const recommendation = plan?.recommendation ?? null;

  const unitCost = useMemo(() => {
    const out: Record<string, number> = {};
    for (const l of recommendation?.best.lines ?? []) if (l.priced) out[l.line.item.id] = l.priced.cost / l.priced.amount;
    return out;
  }, [recommendation]);

  // Keep the last two report days' prices to spot price drops.
  const [snapshots, setSnapshots] = useState<{ prev: PriceSnapshot | null; cur: PriceSnapshot | null }>({ prev: null, cur: null });
  useEffect(() => {
    if (!city) return;
    const key = `avanta:prices:${city.ekatte}`;
    let live = true;
    readJson<{ prev: PriceSnapshot | null; cur: PriceSnapshot | null }>(key).then((saved) => {
      const stored = saved ?? { prev: null, cur: null };
      const next = stored.cur?.date === city.date ? stored : { prev: stored.cur, cur: snapshot(city) };
      if (next !== stored) writeJson(key, next);
      if (live) setSnapshots(next);
    });
    return () => { live = false; };
  }, [city]);

  const drops = useMemo(() => {
    if (!snapshots.prev || !city || !plan) return [];
    const ids = [...plan.lines, ...plan.fromPantry].map((l) => l.item.id);
    // against today's prices (ended promos dropped), not the copy saved when the report came in
    return priceDrops(snapshots.prev, snapshot(city), ids, chains);
  }, [snapshots, city, plan, chains]);

  const toggleChecked = useCallback((id: string) => {
    setChecked((prev) => {
      const next = { ...prev, [id]: !prev[id] };
      writeJson(CHECKED_KEY, next);
      return next;
    });
  }, []);

  const clearChecked = useCallback(() => {
    setChecked({});
    AsyncStorage.removeItem(CHECKED_KEY).catch(() => {});
  }, []);

  const refresh = useCallback(() => {
    forgetDownloads();
    setNonce((n) => n + 1);
  }, []);

  const startNewWeek = useCallback(() => {
    update({ planStart: isoDate(), mealOverrides: {} });
    clearChecked();
  }, [update, clearChecked]);

  return (
    <DataContext.Provider
      value={{ index, city, citySource, stores, storesError, loading, error, plan, unitCost, drops, recommendation, checked, toggleChecked, clearChecked, refresh, refreshes: nonce, startNewWeek }}>
      {children}
    </DataContext.Provider>
  );
}

export function useData() {
  const ctx = useContext(DataContext);
  if (!ctx) throw new Error('useData must be used inside DataProvider');
  return ctx;
}
