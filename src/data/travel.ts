import type { FuelPrices, Travel } from '@/types';

/**
 * What a trip to one more store costs, worked out inside the app for a fairer store choice.
 * Nothing about the user's car or travel card is asked: these are averages.
 */

/** Single city-transport ticket, €, as the town set it after the switch to the euro. */
export const TRANSIT_FARES: Record<string, { fare: number; from: string; source: string }> = {
  София: { fare: 0.8, from: '2026-01-01', source: 'Център за градска мобилност' },
  Пловдив: { fare: 0.5, from: '2026-02-01', source: 'Общински съвет Пловдив' },
  Варна: { fare: 1, from: '2026-01-01', source: 'Общински съвет Варна' },
  Бургас: { fare: 0.8, from: '2026-01-01', source: 'Бургасбус' },
  Русе: { fare: 0.75, from: '2026-02-01', source: 'Общински транспорт Русе' },
  'Стара Загора': { fare: 0.8, from: '2026-01-01', source: 'Община Стара Загора' },
  Плевен: { fare: 0.8, from: '2026-01-01', source: 'Тролейбусен транспорт Плевен' },
};

/** Towns without a confirmed fare: the most common single ticket above. */
export const TYPICAL_FARE = 0.8;

/** Last bulletin before this release; the daily feed replaces it. */
export const FUEL_FALLBACK: FuelPrices = { date: '2026-11-30', petrol: 1.59, diesel: 1.816, source: 'European Commission, Weekly Oil Bulletin' };

/** An average car: litres per 100 km in town. */
export const CAR_LITRES_PER_100KM = 7;

/** Roads are longer than the straight line the store distances are measured on. */
export const ROAD_FACTOR = 1.3;

export function transitFare(cityName?: string) {
  return (cityName && TRANSIT_FARES[cityName]?.fare) || TYPICAL_FARE;
}

/** Fuel for one km: the average of petrol and diesel, at the average consumption. */
export function carCostPerKm(fuel: FuelPrices = FUEL_FALLBACK) {
  const ok = (x: number) => Number.isFinite(x) && x > 0.5 && x < 5;
  const f = ok(fuel.petrol) && ok(fuel.diesel) ? fuel : FUEL_FALLBACK;
  return ((f.petrol + f.diesel) / 2) * (CAR_LITRES_PER_100KM / 100);
}

/** There and back to a store `distanceKm` away (straight line). */
export function roundTripCost(travel: Travel, distanceKm: number, opts: { cityName?: string; fuel?: FuelPrices } = {}) {
  if (travel === 'walk') return 0;
  if (travel === 'transit') return 2 * transitFare(opts.cityName);
  return 2 * distanceKm * ROAD_FACTOR * carCostPerKm(opts.fuel);
}
