import { useEffect, useState } from 'react';
import { AppState } from 'react-native';

import { localDay } from '@/engine/pricing';

/**
 * Today's date (YYYY-MM-DD), kept current while the app stays open past midnight or comes back
 * from the background a day later, so date rules (promo end days) apply on the right day.
 */
export function useToday() {
  const [today, setToday] = useState(localDay);
  useEffect(() => {
    const check = () => setToday(localDay());
    const now = new Date();
    const midnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 0, 0, 5).getTime() - now.getTime();
    const timer = setTimeout(check, midnight);
    const sub = AppState.addEventListener('change', (s) => s === 'active' && check());
    return () => { clearTimeout(timer); sub.remove(); };
  }, [today]);
  return today;
}
