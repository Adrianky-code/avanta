export type ChainId = 'lidl' | 'kaufland' | 'billa' | 'tmarket' | 'fantastico' | 'burlex' | 'kam';
export type Unit = 'kg' | 'l' | 'pc';

export type Appliance =
  | 'oven'
  | 'airfryer'
  | 'stove_electric'
  | 'stove_gas'
  | 'microwave'
  | 'toaster'
  | 'multicooker'
  | 'grill'
  | 'fridge'
  | 'freezer';

export type Priority = 'quick' | 'healthy' | 'protein' | 'balanced' | 'tasty';
export type Diet = 'omnivore' | 'pescatarian' | 'vegetarian' | 'vegan';
/** Strict exclusions: an item carrying one of these is never suggested. */
export type Allergen = 'gluten' | 'lactose' | 'egg' | 'fish';
/** Food groups the user can switch off (preferences, not allergies). */
export type FoodTag = 'meat' | 'pork' | 'poultry' | 'beef' | 'fish' | 'dairy' | 'eggs' | 'legumes' | 'grains' | 'mushrooms';
export type Travel = 'walk' | 'transit' | 'car';
export type MealSlot = 'breakfast' | 'lunch' | 'snack' | 'dinner';

export type Profile = {
  onboarded: boolean;
  budget: { period: 'day' | 'week'; amount: number };
  household: number;
  /** Where the user is, and the price town it was taken in (stores near it only count for that town). */
  location?: { lat: number; lon: number; ekatte?: string };
  city?: { ekatte: string; name: string };
  radiusKm: 2 | 5 | 10 | 20;
  chains: ChainId[];
  appliances: Appliance[];
  diet: Diet;
  avoid: FoodTag[];
  allergies: Allergen[];
  /** Free-text dislikes, matched against item and product names ("маслини", "mushrooms"). */
  dislikes: string[];
  /** Ranked, most important first. */
  priorities: Priority[];
  travel: Travel;
  /** What one extra shop trip is worth to the user, in €. */
  extraStoreCost: number;
  /** Meals the user eats at home; the planner fills these. */
  meals: MealSlot[];
  /** User's swaps, keyed "day:slot" (day 0–6): a recipe id, or "skip" for eating out. */
  mealOverrides: Record<string, string>;
  /** First day of the planned week (YYYY-MM-DD). */
  planStart?: string;
  /** Catalog items the user already has at home: planned for, but not bought. */
  pantry: string[];
  /** Typed by the user (brands allowed): shown with prices, and they lead the menu. */
  favourites: string[];
  /** What the user buys most, typed by them: also priced, and nudges the menu. */
  oftenBought: string[];
  /** Premium meals a week (0–3), paid for from part of what the budget saves. */
  treats?: number;
  /** Recipes the user marked as liked: planned more often, still within diet, kitchen and budget. */
  likedRecipes?: string[];
  /** Interface language; follows the phone until chosen. */
  lang?: 'bg' | 'en';
};

/** One product offer from the price feed (compact keys keep the feed small). */
export type Offer = {
  n: string; // product name as reported by the retailer
  p: number; // shelf price €
  pp?: number; // promo price €
  q?: number; // pack quantity in `u`
  u?: Unit;
  w?: 1; // sold by weight: price is per kg
  e?: 1; // pack size estimated from category
  pe?: string; // last day of the promotion, YYYY-MM-DD (from the chain's offer pages)
  pb?: 1; // pe is the weekly brochure's end date, not this product's
};

/**
 * One product of a town's full list: [chain, KZP category, name, price €, promo price €, promo end YYYY-MM-DD,
 * 1 when that end date is the weekly brochure's rather than the product's own].
 */
export type ProductRow = [chain: ChainId, cat: number, name: string, price: number, promo: number | null, promoEnd: string | null, brochure?: 1];

export type ProductList = { date: string; ekatte: string; rows: ProductRow[] };

/** One shop from OpenStreetMap: [osm id, lat, lon, brand/name text for the chain match, address, shop name]. */
export type StoreRow = [id: string, lat: number, lon: number, text: string, address: string, name?: string];

/** A chain's own published offer (nationwide): chain, name, price, old price, first and last day. */
export type OfferRow = [chain: ChainId, name: string, price: number, oldPrice: number | null, from: string | null, to: string];
export type OfferList = { date: string; rows: OfferRow[] };
/** eBag online supermarket: product id and URL name ("biskviti-traiana-maksi-tunkvani"). */
export type EbagIndex = { generatedAt: string; rows: [id: number, slug: string][] };
/** A price read from an eBag product page. */
export type EbagPrice = { id: number; name: string; price: number; url: string; at: string };

export type StoreList = { generatedAt: string; source: string; stores: StoreRow[] };

export type CityPrices = {
  date: string;
  ekatte: string;
  prices: Partial<Record<ChainId, Record<string, Offer[]>>>;
  /** Chains whose prices come from an earlier report: the chain skipped the newer day(s). */
  chainDates?: Partial<Record<ChainId, string>>;
  /** Average pump prices in Bulgaria, for the cost of a car trip to a second store. */
  fuel?: FuelPrices;
};

/** €/litre with taxes, from the European Commission's Weekly Oil Bulletin. */
export type FuelPrices = { date: string; petrol: number; diesel: number; source?: string };

export type FeedIndex = {
  date: string;
  source: string;
  generatedAt: string;
  chains: Record<ChainId, string>;
  /** `lat`/`lon`: the town centre, when the feed found it on the map. */
  cities: { ekatte: string; name: string | null; chains: ChainId[]; lat?: number; lon?: number }[];
};

export type Store = {
  id: string;
  chain: ChainId;
  name: string;
  lat: number;
  lon: number;
  distanceKm: number;
  address?: string;
  /** Search text for directions, when the pin is approximate (shops added by hand). */
  query?: string;
};

/** Money actually spent, logged from the list or added by hand. */
export type Purchase = {
  id: string;
  /** ISO date-time of the shop. */
  date: string;
  chain: ChainId | 'other';
  /** What the receipt said, €. */
  amount: number;
  /** Avanta's estimate for the items bought, €. */
  estimated?: number;
  /** Estimated saving vs buying the same items at the average store, €. */
  saved?: number;
  /** Catalog item ids bought. */
  items?: string[];
  note?: string;
};
