import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';

import { ALLERGENS, APPLIANCES, CHAIN_IDS, FOOD_TAGS } from '@/data/catalog';
import { maxBudget } from '@/engine/budget';
import { RECIPES } from '@/data/recipes';
import type { ChainId, Diet, MealSlot, Priority, Profile, Travel } from '@/types';

import { readJson, writeJson } from './storage';

const KEY = 'avanta:profile:v1';

export const DEFAULT_PROFILE: Profile = {
  onboarded: false,
  budget: { period: 'week', amount: 60 },
  household: 1,
  radiusKm: 5,
  chains: ['lidl', 'kaufland', 'billa', 'tmarket', 'fantastico', 'burlex', 'kam'],
  appliances: ['stove_electric', 'fridge'],
  diet: 'omnivore',
  avoid: [],
  allergies: [],
  dislikes: [],
  priorities: ['balanced'],
  travel: 'walk',
  extraStoreCost: 3,
  meals: ['breakfast', 'lunch', 'dinner'],
  mealOverrides: {},
  pantry: [],
  favourites: [],
  oftenBought: [],
  treats: 0,
  likedRecipes: [],
};

type Ctx = {
  profile: Profile;
  ready: boolean;
  update: (patch: Partial<Profile>) => void;
  reset: () => void;
};

const ProfileContext = createContext<Ctx | null>(null);

/** Chains added after the first release: switched on for anyone who had every original chain on. */
const ORIGINAL_CHAINS: ChainId[] = ['lidl', 'kaufland', 'billa', 'tmarket', 'fantastico'];
const ADDED_CHAINS: ChainId[] = ['burlex', 'kam'];
export function migrateProfile(saved: Partial<Profile>): Profile {
  const p = sanitize(saved);
  if (ORIGINAL_CHAINS.every((c) => p.chains.includes(c))) p.chains = [...new Set([...p.chains, ...ADDED_CHAINS])];
  // locations saved before they recorded their town were taken with the town chosen at the same time
  if (p.location && !p.location.ekatte && p.city) p.location = { ...p.location, ekatte: p.city.ekatte };
  return p;
}

const DIETS: Diet[] = ['omnivore', 'pescatarian', 'vegetarian', 'vegan'];
const PRIORITY_IDS: Priority[] = ['quick', 'healthy', 'protein', 'balanced', 'tasty'];
const TRAVEL: Travel[] = ['walk', 'transit', 'car'];
const SLOTS: MealSlot[] = ['breakfast', 'lunch', 'snack', 'dinner'];
const RADII: Profile['radiusKm'][] = [2, 5, 10, 20];

const isRecord = (x: unknown): x is Record<string, unknown> => !!x && typeof x === 'object' && !Array.isArray(x);
const oneOf = <T,>(v: unknown, allowed: readonly T[], fallback: T): T => (allowed.includes(v as T) ? (v as T) : fallback);
const listOf = <T,>(v: unknown, allowed: readonly T[], fallback: T[]): T[] =>
  Array.isArray(v) ? [...new Set(v.filter((x): x is T => allowed.includes(x as T)))] : fallback;
const texts = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string' && x.trim() !== '') : []);
const numberIn = (v: unknown, min: number, max: number, fallback: number) => (typeof v === 'number' && Number.isFinite(v) && v >= min && v <= max ? v : fallback);

/**
 * A saved profile with every field checked: a value of the wrong kind (an old version, a damaged
 * copy) falls back to the default for that field alone, so the rest of the user's settings stay
 * and no screen meets a value it can't handle. Allergies keep every entry that is still valid.
 */
function sanitize(saved: Partial<Profile>): Profile {
  const s = saved as Record<string, unknown>;
  const d = DEFAULT_PROFILE;
  const budget = isRecord(s.budget) ? s.budget : {};
  const loc = isRecord(s.location) ? s.location : null;
  const city = isRecord(s.city) ? s.city : null;
  const overrides = isRecord(s.mealOverrides) ? s.mealOverrides : {};
  const period = oneOf(budget.period, ['day', 'week'] as const, d.budget.period);
  return {
    onboarded: s.onboarded === true,
    budget: { period, amount: Math.round(numberIn(budget.amount, 0.01, maxBudget(period), period === 'day' ? Math.round(d.budget.amount / 7) : d.budget.amount) * 100) / 100 },
    household: Math.round(numberIn(s.household, 1, 20, d.household)),
    ...(loc && typeof loc.lat === 'number' && typeof loc.lon === 'number' && Number.isFinite(loc.lat) && Number.isFinite(loc.lon)
      ? { location: { lat: loc.lat, lon: loc.lon, ...(typeof loc.ekatte === 'string' && { ekatte: loc.ekatte }) } }
      : {}),
    ...(city && typeof city.ekatte === 'string' && typeof city.name === 'string' ? { city: { ekatte: city.ekatte, name: city.name } } : {}),
    radiusKm: oneOf(s.radiusKm, RADII, d.radiusKm),
    chains: listOf(s.chains, CHAIN_IDS, d.chains),
    appliances: listOf(s.appliances, APPLIANCES.map((a) => a.id), d.appliances),
    diet: oneOf(s.diet, DIETS, d.diet),
    avoid: listOf(s.avoid, FOOD_TAGS.map((x) => x.id), d.avoid),
    allergies: listOf(s.allergies, ALLERGENS.map((x) => x.id), d.allergies),
    dislikes: texts(s.dislikes),
    priorities: listOf(s.priorities, PRIORITY_IDS, d.priorities),
    travel: oneOf(s.travel, TRAVEL, d.travel),
    extraStoreCost: numberIn(s.extraStoreCost, 0, 100, d.extraStoreCost),
    meals: listOf(s.meals, SLOTS, d.meals),
    mealOverrides: Object.fromEntries(Object.entries(overrides).filter(([k, v]) => /^[0-6]:\w+$/.test(k) && typeof v === 'string')) as Record<string, string>,
    ...(typeof s.planStart === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s.planStart) ? { planStart: s.planStart } : {}),
    pantry: texts(s.pantry),
    favourites: texts(s.favourites),
    oftenBought: texts(s.oftenBought),
    treats: Math.round(numberIn(s.treats, 0, 3, 0)),
    likedRecipes: listOf(s.likedRecipes, RECIPES.map((r) => r.id), []),
    ...(s.lang === 'bg' || s.lang === 'en' ? { lang: s.lang } : {}),
  };
}

export function ProfileProvider({ children }: { children: ReactNode }) {
  const [profile, setProfile] = useState<Profile>(DEFAULT_PROFILE);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    readJson<Partial<Profile>>(KEY)
      .then((saved) => saved && typeof saved === 'object' && setProfile(migrateProfile(saved)))
      .finally(() => setReady(true));
  }, []);

  /** Saves wait for a "start over" in progress, so the deletion can't remove a newer profile or be undone by an older one. */
  const afterReset = useRef<Promise<unknown>>(Promise.resolve());
  const update = useCallback((patch: Partial<Profile>) => {
    setProfile((prev) => {
      const next = { ...prev, ...patch };
      afterReset.current.then(() => writeJson(KEY, next));
      return next;
    });
  }, []);

  const reset = useCallback(() => {
    // everything Avanta saved on this device: profile, list ticks, spending, cached prices
    afterReset.current = afterReset.current
      .then(() => AsyncStorage.getAllKeys())
      .then((keys) => AsyncStorage.multiRemove(keys.filter((k) => k.startsWith('avanta:'))))
      .catch(() => {});
    setProfile(DEFAULT_PROFILE);
  }, []);

  return <ProfileContext.Provider value={{ profile, ready, update, reset }}>{children}</ProfileContext.Provider>;
}

export function useProfile() {
  const ctx = useContext(ProfileContext);
  if (!ctx) throw new Error('useProfile must be used inside ProfileProvider');
  return ctx;
}
