import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';

import type { ChainId, Profile } from '@/types';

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
  const p = { ...DEFAULT_PROFILE, ...saved };
  if (ORIGINAL_CHAINS.every((c) => p.chains.includes(c))) p.chains = [...new Set([...p.chains, ...ADDED_CHAINS])];
  // locations saved before they recorded their town were taken with the town chosen at the same time
  if (p.location && !p.location.ekatte && p.city) p.location = { ...p.location, ekatte: p.city.ekatte };
  return p;
}

export function ProfileProvider({ children }: { children: ReactNode }) {
  const [profile, setProfile] = useState<Profile>(DEFAULT_PROFILE);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    readJson<Partial<Profile>>(KEY)
      .then((saved) => saved && typeof saved === 'object' && setProfile(migrateProfile(saved)))
      .finally(() => setReady(true));
  }, []);

  const update = useCallback((patch: Partial<Profile>) => {
    setProfile((prev) => {
      const next = { ...prev, ...patch };
      writeJson(KEY, next);
      return next;
    });
  }, []);

  const reset = useCallback(() => {
    // everything Avanta saved on this device: profile, list ticks, spending, cached prices
    AsyncStorage.getAllKeys().then((keys) => AsyncStorage.multiRemove(keys.filter((k) => k.startsWith('avanta:')))).catch(() => {});
    setProfile(DEFAULT_PROFILE);
  }, []);

  return <ProfileContext.Provider value={{ profile, ready, update, reset }}>{children}</ProfileContext.Provider>;
}

export function useProfile() {
  const ctx = useContext(ProfileContext);
  if (!ctx) throw new Error('useProfile must be used inside ProfileProvider');
  return ctx;
}
