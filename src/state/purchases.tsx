import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';

import { newId, validPurchases } from '@/engine/budget';
import type { Purchase } from '@/types';

import { readJson, writeJson } from './storage';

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
  /** Saved entries Avanta can't read (damaged, or from a newer version): not counted, but never deleted. */
  const unreadable = useRef<unknown[]>([]);
  const persist = useCallback((list: Purchase[]) => writeJson(PURCHASES_KEY, [...list, ...unreadable.current]), []);

  useEffect(() => {
    // a purchase logged before the saved ones finished loading is kept, and the merged list saved
    readJson<unknown>(PURCHASES_KEY).then((saved) => {
      const stored = validPurchases(saved);
      if (Array.isArray(saved)) unreadable.current = saved.filter((p) => !stored.includes(p));
      if (!stored.length && !unreadable.current.length) return;
      setPurchases((prev) => {
        if (!prev.length) return stored;
        const ids = new Set(stored.map((p) => p.id));
        const merged = [...stored, ...prev.filter((p) => !ids.has(p.id))];
        persist(merged);
        return merged;
      });
    });
  }, [persist]);

  const save = useCallback((update: (prev: Purchase[]) => Purchase[]) => {
    setPurchases((prev) => {
      const next = update(prev);
      persist(next);
      return next;
    });
  }, [persist]);

  const add = useCallback(
    (p: Omit<Purchase, 'id'>) => {
      const purchase = { ...p, id: newId() };
      save((prev) => [...prev, purchase]);
      return purchase;
    },
    [save],
  );

  const remove = useCallback((id: string) => save((prev) => prev.filter((p) => p.id !== id)), [save]);
  const clear = useCallback(() => {
    unreadable.current = [];
    setPurchases([]);
  }, []);

  return <PurchasesContext.Provider value={{ purchases, add, remove, clear }}>{children}</PurchasesContext.Provider>;
}

export function usePurchases() {
  const ctx = useContext(PurchasesContext);
  if (!ctx) throw new Error('usePurchases must be used inside PurchasesProvider');
  return ctx;
}
