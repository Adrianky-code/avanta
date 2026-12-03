import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';

import { generateList } from '@/engine/list';
import { recommend } from '@/engine/optimize';
import { loadCity, loadIndex, type FeedSource } from '@/services/feed';
import { findStores } from '@/services/stores';
import type { CityPrices, FeedIndex, Store } from '@/types';

import { useProfile } from './profile';

type Ctx = {
  index: FeedIndex | null;
  city: CityPrices | null;
  citySource: FeedSource | null;
  stores: Store[];
  storesError: string | null;
  loading: boolean;
  error: string | null;
  list: ReturnType<typeof generateList> | null;
  recommendation: ReturnType<typeof recommend>;
  checked: Record<string, boolean>;
  toggleChecked: (id: string) => void;
  clearChecked: () => void;
  refresh: () => void;
};

const DataContext = createContext<Ctx | null>(null);
const CHECKED_KEY = 'avanta:checked';

export function DataProvider({ children }: { children: ReactNode }) {
  const { profile } = useProfile();
  const [index, setIndex] = useState<FeedIndex | null>(null);
  const [city, setCity] = useState<CityPrices | null>(null);
  const [citySource, setCitySource] = useState<FeedSource | null>(null);
  const [stores, setStores] = useState<Store[]>([]);
  const [storesError, setStoresError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [checked, setChecked] = useState<Record<string, boolean>>({});
  const [nonce, setNonce] = useState(0);

  useEffect(() => {
    AsyncStorage.getItem(CHECKED_KEY).then((raw) => raw && setChecked(JSON.parse(raw)));
  }, []);

  useEffect(() => {
    loadIndex().then((r) => setIndex(r.data)).catch(() => setError('Could not load the price list'));
  }, [nonce]);

  const ekatte = profile.city?.ekatte;
  useEffect(() => {
    if (!ekatte) { setLoading(false); return; }
    let live = true;
    setLoading(true);
    loadCity(ekatte)
      .then((r) => {
        if (!live) return;
        if (!r) { setError('No price data for your city yet'); setCity(null); return; }
        setError(null);
        setCity(r.data);
        setCitySource(r.source);
      })
      .catch(() => live && setError('Could not load prices'))
      .finally(() => live && setLoading(false));
    return () => { live = false; };
  }, [ekatte, nonce]);

  const lat = profile.location?.lat;
  const lon = profile.location?.lon;
  useEffect(() => {
    if (lat == null || lon == null) return;
    let live = true;
    findStores({ lat, lon }, profile.radiusKm)
      .then((s) => { if (live) { setStores(s); setStoresError(null); } })
      .catch(() => live && setStoresError('Could not load nearby stores. Check your connection.'));
    return () => { live = false; };
  }, [lat, lon, profile.radiusKm, nonce]);

  /** Chains the user picked that actually have prices in their city. */
  const chains = useMemo(
    () => profile.chains.filter((c) => city?.prices[c]),
    [profile.chains, city],
  );

  const list = useMemo(() => (city && chains.length ? generateList(profile, city, chains) : null), [profile, city, chains]);

  const recommendation = useMemo(
    () =>
      list && city
        ? recommend(list.lines, city, chains, {
            dislikes: profile.dislikes,
            stores,
            travel: profile.travel,
            extraStoreCost: profile.extraStoreCost,
          })
        : null,
    [list, city, chains, profile.dislikes, profile.travel, profile.extraStoreCost, stores],
  );

  const toggleChecked = useCallback((id: string) => {
    setChecked((prev) => {
      const next = { ...prev, [id]: !prev[id] };
      AsyncStorage.setItem(CHECKED_KEY, JSON.stringify(next));
      return next;
    });
  }, []);

  const clearChecked = useCallback(() => {
    setChecked({});
    AsyncStorage.removeItem(CHECKED_KEY);
  }, []);

  const refresh = useCallback(() => setNonce((n) => n + 1), []);

  return (
    <DataContext.Provider
      value={{ index, city, citySource, stores, storesError, loading, error, list, recommendation, checked, toggleChecked, clearChecked, refresh }}>
      {children}
    </DataContext.Provider>
  );
}

export function useData() {
  const ctx = useContext(DataContext);
  if (!ctx) throw new Error('useData must be used inside DataProvider');
  return ctx;
}
