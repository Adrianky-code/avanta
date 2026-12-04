import { promoEndLabel, promoEndsSoon } from '@/engine/pricing';
import type { Offer } from '@/types';

import { Badge } from './ui';

/** "Ends tomorrow" / "Until Sun, 7 Dec" next to a promo price, when the chain publishes the date. */
export function PromoEnd({ offer }: { offer: Offer }) {
  const label = promoEndLabel(offer);
  if (!label) return null;
  return <Badge label={label} tone={promoEndsSoon(offer) ? 'danger' : 'sage'} />;
}
