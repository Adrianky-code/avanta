import type { ChainId } from '@/types';

/**
 * Shops missing from OpenStreetMap, added by hand. `lat`/`lon` are close enough for the radius
 * (a few hundred metres at most); directions use the address, so Google Maps finds the exact door.
 * Replace a pin with the exact one when known (long-press it in Google Maps and copy the numbers).
 */
export type ExtraStore = { id: string; chain: ChainId; name: string; address: string; town: string; lat: number; lon: number };

export const EXTRA_STORES: ExtraStore[] = [
  { id: 'x/billa-terra-gabrovo', chain: 'billa', name: 'BILLA · Terra Mall', address: 'бул. Могильов 47 (Terra Mall)', town: 'Габрово', lat: 42.8905, lon: 25.3125 },
  { id: 'x/burlex-hali-gabrovo', chain: 'burlex', name: 'CBA · Хали', address: 'ул. Радецка 18 (Хали)', town: 'Габрово', lat: 42.8737, lon: 25.3189 },
  { id: 'x/kam-mall-gabrovo', chain: 'kam', name: 'KAM · Mall Gabrovo', address: 'Mall Габрово', town: 'Габрово', lat: 42.8800, lon: 25.3170 },
];
