#!/usr/bin/env node
/**
 * Adds each town's centre to the feed index, so the app can find the user's town from GPS alone
 * when the phone can't turn coordinates into a place name (no geocoder, offline, web).
 *
 *   osmium tags-filter bulgaria-latest.osm.pbf n/place=city,town,village -o places.osm.pbf
 *   osmium export places.osm.pbf -f geojsonseq -o places.geojsonseq
 *   node scripts/add-town-centres.mjs places.geojsonseq feed/index.json
 *
 * Towns are matched by their Bulgarian name ("В.Търново" in КЗП's data is "Велико Търново" on the map).
 * Several villages can share a name, so a city beats a town beats a village, then the bigger one wins.
 */
import { readFileSync, writeFileSync } from 'node:fs';

const RANK = { city: 0, town: 1, village: 2 };

const key = (s) => s.toLowerCase().replace(/^(гр\.|град|с\.)\s*/, '').replace(/[^а-яa-z]/g, '');

/** "В.Търново" ~ "Велико Търново", "Г.Оряховица" ~ "Горна Оряховица"; otherwise the same letters. */
export function sameTown(feedName, mapName) {
  if (key(feedName) === key(mapName)) return true;
  const short = feedName.match(/^\s*([а-яa-z])[а-яa-z]*\.\s*(.+)$/i);
  if (!short) return false;
  const words = mapName.trim().split(/\s+/);
  return words.length > 1 && words[0][0].toLowerCase() === short[1].toLowerCase() && key(words.slice(1).join(' ')) === key(short[2]);
}

export function placesFromGeojsonSeq(text) {
  const out = [];
  for (const line of text.split('\n')) {
    const json = line.replace(/^\x1e/, '').trim();
    if (!json) continue;
    const f = JSON.parse(json);
    const [lon, lat] = f.geometry?.coordinates ?? [];
    const name = f.properties?.name;
    if (typeof lat !== 'number' || typeof lon !== 'number' || !name) continue;
    out.push({ name, lat, lon, place: f.properties.place, population: Number(f.properties.population) || 0 });
  }
  return out;
}

/** Index cities with `lat`/`lon` where a matching place was found. */
export function withCentres(cities, places) {
  return cities.map((c) => {
    if (!c.name) return c;
    const best = places
      .filter((p) => sameTown(c.name, p.name))
      .sort((a, b) => (RANK[a.place] ?? 3) - (RANK[b.place] ?? 3) || b.population - a.population)[0];
    return best ? { ...c, lat: Math.round(best.lat * 1e4) / 1e4, lon: Math.round(best.lon * 1e4) / 1e4 } : c;
  });
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const [placesFile, indexFile] = process.argv.slice(2);
  const index = JSON.parse(readFileSync(indexFile, 'utf8'));
  index.cities = withCentres(index.cities, placesFromGeojsonSeq(readFileSync(placesFile, 'utf8')));
  writeFileSync(indexFile, JSON.stringify(index));
  const found = index.cities.filter((c) => c.lat != null).length;
  console.log(`town centres: ${found} of ${index.cities.length}`);
}
