import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';

import type { Profile } from '@/types';

const KEY = 'avanta:profile:v1';

export const DEFAULT_PROFILE: Profile = {
  onboarded: false,
  budget: { period: 'week', amount: 60 },
  household: 1,
  radiusKm: 5,
  chains: ['lidl', 'kaufland', 'billa', 'tmarket', 'fantastico'],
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
};

type Ctx = {
  profile: Profile;
  ready: boolean;
  update: (patch: Partial<Profile>) => void;
  reset: () => void;
};

const ProfileContext = createContext<Ctx | null>(null);

export function ProfileProvider({ children }: { children: ReactNode }) {
  const [profile, setProfile] = useState<Profile>(DEFAULT_PROFILE);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    AsyncStorage.getItem(KEY)
      .then((raw) => raw && setProfile({ ...DEFAULT_PROFILE, ...JSON.parse(raw) }))
      .finally(() => setReady(true));
  }, []);

  const update = useCallback((patch: Partial<Profile>) => {
    setProfile((prev) => {
      const next = { ...prev, ...patch };
      AsyncStorage.setItem(KEY, JSON.stringify(next));
      return next;
    });
  }, []);

  const reset = useCallback(() => {
    // everything Avanta saved on this device: profile, list ticks, spending, cached prices
    AsyncStorage.getAllKeys().then((keys) => AsyncStorage.multiRemove(keys.filter((k) => k.startsWith('avanta:'))));
    setProfile(DEFAULT_PROFILE);
  }, []);

  return <ProfileContext.Provider value={{ profile, ready, update, reset }}>{children}</ProfileContext.Provider>;
}

export function useProfile() {
  const ctx = useContext(ProfileContext);
  if (!ctx) throw new Error('useProfile must be used inside ProfileProvider');
  return ctx;
}
