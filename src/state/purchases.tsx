import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';

import { newId } from '@/engine/budget';
import type { Purchase } from '@/types';

export const PURCHASES_KEY = 'avanta:purchases:v1';

type Ctx = {
  purchases: Purchase[];
  add: (p: Omit<Purchase, 'id'>) => Purchase;
  remove: (id: string) => void;
  /** Forget purchases in memory (storage is cleared by the profile reset). */
  clear: () => void;
};

const PurchasesContext = createContext<Ctx | null>(null);

export function PurchasesProvider({ children }: { children: ReactNode }) {
  const [purchases, setPurchases] = useState<Purchase[]>([]);

  useEffect(() => {
    AsyncStorage.getItem(PURCHASES_KEY).then((raw) => raw && setPurchases(JSON.parse(raw)));
  }, []);

  const save = useCallback((update: (prev: Purchase[]) => Purchase[]) => {
    setPurchases((prev) => {
      const next = update(prev);
      AsyncStorage.setItem(PURCHASES_KEY, JSON.stringify(next));
      return next;
    });
  }, []);

  const add = useCallback(
    (p: Omit<Purchase, 'id'>) => {
      const purchase = { ...p, id: newId() };
      save((prev) => [...prev, purchase]);
      return purchase;
    },
    [save],
  );

  const remove = useCallback((id: string) => save((prev) => prev.filter((p) => p.id !== id)), [save]);
  const clear = useCallback(() => setPurchases([]), []);

  return <PurchasesContext.Provider value={{ purchases, add, remove, clear }}>{children}</PurchasesContext.Provider>;
}

export function usePurchases() {
  const ctx = useContext(PurchasesContext);
  if (!ctx) throw new Error('usePurchases must be used inside PurchasesProvider');
  return ctx;
}
