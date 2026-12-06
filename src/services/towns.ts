import { distanceKm } from '@/services/stores';
import type { FeedIndex } from '@/types';

const CYR: Record<string, string> = {
  а: 'a', б: 'b', в: 'v', г: 'g', д: 'd', е: 'e', ж: 'zh', з: 'z', и: 'i', й: 'y', к: 'k', л: 'l', м: 'm',
  н: 'n', о: 'o', п: 'p', р: 'r', с: 's', т: 't', у: 'u', ф: 'f', х: 'h', ц: 'ts', ч: 'ch', ш: 'sh',
  щ: 'sht', ъ: 'a', ь: 'y', ю: 'yu', я: 'ya',
};

/** Compare city names regardless of script: "София", "Sofia", "Sofiya" all become "sofia". */
export function cityKey(name: string) {
  const latin = name
    .toLowerCase()
    .replace(/^(гр\.|град|с\.|city of)\s*/, '')
    .split('')
    .map((c) => CYR[c] ?? c)
    .join('');
  return latin
    .replace(/kh/g, 'h')
    .replace(/iya/g, 'ia')
    .replace(/ya/g, 'ia')
    .replace(/y/g, 'i')
    .replace(/[^a-z]/g, '');
}

/** "В.Търново" in КЗП's list is "Велико Търново" (or "Veliko Tarnovo") to the phone's geocoder. */
function sameCity(listed: string, found: string) {
  if (cityKey(listed) === cityKey(found)) return true;
  const short = listed.match(/^\s*(\S)\S*?\.\s*(.+)$/);
  const words = found.trim().split(/\s+/);
  return !!short && words.length > 1 && cityKey(words[0])[0] === cityKey(short[1])[0] && cityKey(words.slice(1).join(' ')) === cityKey(short[2]);
}

export function matchCity(name: string | null | undefined, index: FeedIndex) {
  if (!name) return null;
  const hit = index.cities.find((c) => c.name && sameCity(c.name, name));
  return hit && hit.name ? { ekatte: hit.ekatte, name: hit.name } : null;
}

/** The town with prices whose centre is nearest, within `maxKm`: for when the phone can't name the place. */
export function nearestCity(at: { lat: number; lon: number }, index: FeedIndex, usable: (ekatte: string) => boolean = () => true, maxKm = 15) {
  let best: { ekatte: string; name: string } | null = null;
  let bestKm = maxKm;
  for (const c of index.cities) {
    if (!c.name || c.lat == null || c.lon == null || !usable(c.ekatte)) continue;
    const km = distanceKm(at, { lat: c.lat, lon: c.lon });
    if (km <= bestKm) { bestKm = km; best = { ekatte: c.ekatte, name: c.name }; }
  }
  return best;
}
