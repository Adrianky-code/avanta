import type { Allergen, Appliance, ChainId, FoodTag, Priority, Unit } from '@/types';
import { t } from '@/i18n';

export const CHAINS: Record<ChainId, { name: string; color: string; match: RegExp }> = {
  lidl: { name: 'Lidl', color: '#0050AA', match: /lidl|лидл/i },
  kaufland: { name: 'Kaufland', color: '#E10915', match: /kaufland|кауфланд/i },
  billa: { name: 'BILLA', color: '#D4A900', match: /billa|билла/i },
  tmarket: { name: 'T MARKET', color: '#E2001A', match: /t[\s-]?market|т[\s-]?маркет/i },
  fantastico: { name: 'Fantastico', color: '#1D7A3E', match: /fantastico|фантастико/i },
  // Бурлекс is the CBA group's chain that reports to КЗП; other CBA shops don't, so only Бурлекс matches
  burlex: { name: 'Бурлекс (CBA)', color: '#E87722', match: /бурлекс|burle[kx]s?/i },
  // \b doesn't work next to Cyrillic letters, so spell out the word edges
  kam: { name: 'KAM', color: '#6A3D9A', match: /(^|[^a-zа-я])(kam|кам)([^a-zа-я]|$)/i },
};
export const CHAIN_IDS = Object.keys(CHAINS) as ChainId[];

export type Group = 'protein' | 'dairy' | 'carbs' | 'veg' | 'fruit' | 'pantry';

export type CatalogItem = {
  id: string;
  en: string;
  bg: string;
  /** KZP category codes, in order of preference. */
  cats: number[];
  unit: Unit;
  /** Typical amount one adult uses in a week. */
  perPersonWeek: number;
  group: Group;
  tags: FoodTag[];
  allergens: Allergen[];
  /** Animal products, for vegetarian/vegan filtering. */
  animal?: 'meat' | 'fish' | 'dairy' | 'egg';
  /** Needs one of these appliances to be useful. */
  needs?: Appliance[];
  /** 0–3: how well the item serves each priority. */
  fit: Record<Priority, number>;
  /** Always worth having in a basic weekly shop. */
  staple?: boolean;
  /** Approximate energy and protein per unit (kg, l or piece), edible portion. */
  kcal: number;
  protein: number;
  /** Keeps only a few days in the fridge: planned early in the week unless frozen. */
  fresh?: boolean;
};

export const COOK: Appliance[] = ['stove_electric', 'stove_gas', 'oven', 'airfryer', 'multicooker', 'grill'];
export const BOIL: Appliance[] = ['stove_electric', 'stove_gas', 'multicooker'];
export const ROAST: Appliance[] = ['oven', 'airfryer', 'multicooker'];

// `tasty` is filled in below from TASTY
const f = (quick: number, healthy: number, protein: number, balanced: number) => ({ quick, healthy, protein, balanced, tasty: 1 });

export const CATALOG: CatalogItem[] = [
  // protein
  { id: 'chicken_breast', en: 'Chicken breast', bg: 'Пилешко филе', cats: [16], unit: 'kg', perPersonWeek: 0.5, group: 'protein', tags: ['meat', 'poultry'], allergens: [], animal: 'meat', needs: COOK, fit: f(2, 3, 3, 2), staple: true, kcal: 1100, protein: 230, fresh: true },
  { id: 'chicken_legs', en: 'Chicken legs', bg: 'Пилешки бутчета', cats: [17], unit: 'kg', perPersonWeek: 0.5, group: 'protein', tags: ['meat', 'poultry'], allergens: [], animal: 'meat', needs: COOK, fit: f(1, 2, 2, 2), kcal: 1500, protein: 130, fresh: true },
  { id: 'whole_chicken', en: 'Whole chicken', bg: 'Цяло пиле', cats: [15], unit: 'kg', perPersonWeek: 0.6, group: 'protein', tags: ['meat', 'poultry'], allergens: [], animal: 'meat', needs: ROAST, fit: f(0, 2, 2, 3), kcal: 1500, protein: 130, fresh: true },
  { id: 'pork', en: 'Pork (shoulder/neck)', bg: 'Свинско месо', cats: [18, 21, 22], unit: 'kg', perPersonWeek: 0.4, group: 'protein', tags: ['meat', 'pork'], allergens: [], animal: 'meat', needs: COOK, fit: f(1, 1, 2, 2), kcal: 2300, protein: 170, fresh: true },
  { id: 'mince', en: 'Mixed mince', bg: 'Кайма смес', cats: [25], unit: 'kg', perPersonWeek: 0.4, group: 'protein', tags: ['meat', 'pork', 'beef'], allergens: [], animal: 'meat', needs: COOK, fit: f(2, 1, 2, 2), kcal: 2600, protein: 160, fresh: true },
  { id: 'pork_fillet', en: 'Pork tenderloin or leg', bg: 'Свинско филе или бут', cats: [20, 19], unit: 'kg', perPersonWeek: 0.3, group: 'protein', tags: ['meat', 'pork'], allergens: [], animal: 'meat', needs: COOK, fit: f(2, 2, 3, 2), kcal: 1400, protein: 210, fresh: true },
  { id: 'beef', en: 'Beef for cooking', bg: 'Телешко месо', cats: [24, 23], unit: 'kg', perPersonWeek: 0.3, group: 'protein', tags: ['meat', 'beef'], allergens: [], animal: 'meat', needs: COOK, fit: f(0, 2, 3, 2), kcal: 1900, protein: 200, fresh: true },
  { id: 'mackerel', en: 'Frozen fish', bg: 'Замразена риба', cats: [29], unit: 'kg', perPersonWeek: 0.4, group: 'protein', tags: ['fish'], allergens: ['fish'], animal: 'fish', needs: COOK, fit: f(1, 3, 3, 2), kcal: 1900, protein: 190 },
  { id: 'trout', en: 'Cleaned fresh fish', bg: 'Почистена риба', cats: [30], unit: 'kg', perPersonWeek: 0.3, group: 'protein', tags: ['fish'], allergens: ['fish'], animal: 'fish', needs: COOK, fit: f(1, 3, 3, 2), kcal: 1500, protein: 200, fresh: true },
  { id: 'eggs', en: 'Eggs', bg: 'Яйца', cats: [31, 32], unit: 'pc', perPersonWeek: 7, group: 'protein', tags: ['eggs'], allergens: ['egg'], animal: 'egg', fit: f(3, 2, 3, 3), staple: true, kcal: 70, protein: 6.3 },
  { id: 'beans', en: 'Dry beans', bg: 'Боб', cats: [33], unit: 'kg', perPersonWeek: 0.25, group: 'protein', tags: ['legumes'], allergens: [], needs: BOIL, fit: f(0, 3, 2, 3), kcal: 3400, protein: 220 },
  { id: 'lentils', en: 'Lentils', bg: 'Леща', cats: [34], unit: 'kg', perPersonWeek: 0.25, group: 'protein', tags: ['legumes'], allergens: [], needs: BOIL, fit: f(1, 3, 2, 3), kcal: 3500, protein: 250 },
  { id: 'canned_beans', en: 'Canned beans', bg: 'Консервиран боб', cats: [46], unit: 'kg', perPersonWeek: 0.4, group: 'protein', tags: ['legumes'], allergens: [], fit: f(3, 2, 2, 2), kcal: 900, protein: 60 },

  // dairy
  { id: 'milk', en: 'Milk', bg: 'Прясно мляко', cats: [6], unit: 'l', perPersonWeek: 1.5, group: 'dairy', tags: ['dairy'], allergens: ['lactose'], animal: 'dairy', fit: f(3, 2, 1, 2), staple: true, kcal: 640, protein: 33 },
  { id: 'yogurt', en: 'Yogurt', bg: 'Кисело мляко', cats: [7], unit: 'kg', perPersonWeek: 1.2, group: 'dairy', tags: ['dairy'], allergens: ['lactose'], animal: 'dairy', fit: f(3, 3, 2, 3), staple: true, kcal: 600, protein: 35 },
  { id: 'white_cheese', en: 'White cheese (sirene)', bg: 'Сирене', cats: [9], unit: 'kg', perPersonWeek: 0.25, group: 'dairy', tags: ['dairy'], allergens: ['lactose'], animal: 'dairy', fit: f(3, 1, 2, 2), kcal: 2600, protein: 170 },
  { id: 'kashkaval', en: 'Yellow cheese (kashkaval)', bg: 'Кашкавал', cats: [11], unit: 'kg', perPersonWeek: 0.2, group: 'dairy', tags: ['dairy'], allergens: ['lactose'], animal: 'dairy', fit: f(3, 1, 2, 1), kcal: 3500, protein: 250 },
  { id: 'cottage_cheese', en: 'Cottage cheese (izvara)', bg: 'Извара', cats: [14], unit: 'kg', perPersonWeek: 0.4, group: 'dairy', tags: ['dairy'], allergens: ['lactose'], animal: 'dairy', fit: f(3, 3, 3, 2), kcal: 1000, protein: 160 },
  { id: 'butter', en: 'Butter', bg: 'Краве масло', cats: [12], unit: 'kg', perPersonWeek: 0.06, group: 'pantry', tags: ['dairy'], allergens: ['lactose'], animal: 'dairy', fit: f(2, 0, 0, 1), kcal: 7400, protein: 7 },

  // carbs
  { id: 'bread', en: 'Bread', bg: 'Хляб', cats: [4, 2, 1], unit: 'kg', perPersonWeek: 1.0, group: 'carbs', tags: ['grains'], allergens: ['gluten'], fit: f(3, 1, 0, 2), staple: true, kcal: 2650, protein: 90 },
  { id: 'rye_bread', en: 'Wholegrain rye bread', bg: 'Пълнозърнест хляб', cats: [3], unit: 'kg', perPersonWeek: 0.5, group: 'carbs', tags: ['grains'], allergens: ['gluten'], fit: f(3, 3, 1, 2), kcal: 2400, protein: 80 },
  { id: 'rice', en: 'Rice', bg: 'Ориз', cats: [35], unit: 'kg', perPersonWeek: 0.4, group: 'carbs', tags: ['grains'], allergens: [], needs: BOIL, fit: f(2, 2, 0, 3), staple: true, kcal: 3600, protein: 70 },
  { id: 'pasta', en: 'Pasta', bg: 'Паста', cats: [36, 37], unit: 'kg', perPersonWeek: 0.4, group: 'carbs', tags: ['grains'], allergens: ['gluten'], needs: BOIL, fit: f(3, 1, 1, 2), kcal: 3600, protein: 120 },
  { id: 'filo', en: 'Filo pastry (kori)', bg: 'Точени кори', cats: [5], unit: 'kg', perPersonWeek: 0.15, group: 'carbs', tags: ['grains'], allergens: ['gluten'], needs: ROAST, fit: f(1, 0, 0, 1), kcal: 3000, protein: 90 },
  { id: 'potatoes', en: 'Potatoes', bg: 'Картофи', cats: [61], unit: 'kg', perPersonWeek: 1.2, group: 'carbs', tags: [], allergens: [], needs: COOK, fit: f(2, 2, 0, 3), staple: true, kcal: 770, protein: 20 },

  // vegetables
  { id: 'tomatoes', en: 'Tomatoes', bg: 'Домати', cats: [54], unit: 'kg', perPersonWeek: 0.7, group: 'veg', tags: [], allergens: [], fit: f(3, 3, 0, 3), staple: true, kcal: 180, protein: 9 },
  { id: 'cucumbers', en: 'Cucumbers', bg: 'Краставици', cats: [58], unit: 'kg', perPersonWeek: 0.6, group: 'veg', tags: [], allergens: [], fit: f(3, 3, 0, 3), staple: true, kcal: 150, protein: 7 },
  { id: 'onions', en: 'Onions', bg: 'Лук', cats: [55], unit: 'kg', perPersonWeek: 0.4, group: 'veg', tags: [], allergens: [], fit: f(1, 2, 0, 2), staple: true, kcal: 400, protein: 11 },
  { id: 'carrots', en: 'Carrots', bg: 'Моркови', cats: [56], unit: 'kg', perPersonWeek: 0.5, group: 'veg', tags: [], allergens: [], fit: f(2, 3, 0, 3), kcal: 410, protein: 9 },
  { id: 'cabbage', en: 'Cabbage', bg: 'Зеле', cats: [57], unit: 'kg', perPersonWeek: 0.6, group: 'veg', tags: [], allergens: [], fit: f(1, 3, 0, 2), kcal: 250, protein: 13 },
  { id: 'mushrooms', en: 'Mushrooms', bg: 'Гъби печурки', cats: [60], unit: 'kg', perPersonWeek: 0.25, group: 'veg', tags: ['mushrooms'], allergens: [], needs: COOK, fit: f(2, 2, 1, 2), kcal: 220, protein: 31, fresh: true },
  { id: 'garlic', en: 'Garlic', bg: 'Чесън', cats: [59], unit: 'kg', perPersonWeek: 0.05, group: 'veg', tags: [], allergens: [], fit: f(2, 3, 0, 1), kcal: 1490, protein: 64 },
  { id: 'peas', en: 'Green peas (jar)', bg: 'Зелен грах', cats: [47], unit: 'kg', perPersonWeek: 0.3, group: 'veg', tags: ['legumes'], allergens: [], fit: f(3, 2, 1, 2), kcal: 700, protein: 50 },
  { id: 'lyutenitsa', en: 'Lyutenitsa (pepper relish)', bg: 'Лютеница', cats: [49], unit: 'kg', perPersonWeek: 0.15, group: 'veg', tags: [], allergens: [], fit: f(3, 2, 0, 2), kcal: 900, protein: 15 },
  { id: 'canned_tomatoes', en: 'Canned tomatoes', bg: 'Консервирани домати', cats: [48], unit: 'kg', perPersonWeek: 0.4, group: 'veg', tags: [], allergens: [], fit: f(3, 2, 0, 2), kcal: 200, protein: 10 },

  // fruit
  { id: 'bananas', en: 'Bananas', bg: 'Банани', cats: [52], unit: 'kg', perPersonWeek: 0.8, group: 'fruit', tags: [], allergens: [], fit: f(3, 3, 0, 3), staple: true, kcal: 600, protein: 7 },
  { id: 'apples', en: 'Apples', bg: 'Ябълки', cats: [53], unit: 'kg', perPersonWeek: 1.0, group: 'fruit', tags: [], allergens: [], fit: f(3, 3, 0, 3), staple: true, kcal: 520, protein: 3 },
  { id: 'oranges', en: 'Oranges', bg: 'Портокали', cats: [51], unit: 'kg', perPersonWeek: 0.8, group: 'fruit', tags: [], allergens: [], fit: f(3, 3, 0, 2), kcal: 470, protein: 6 },
  { id: 'lemons', en: 'Lemons', bg: 'Лимони', cats: [50], unit: 'kg', perPersonWeek: 0.2, group: 'fruit', tags: [], allergens: [], fit: f(2, 2, 0, 1), kcal: 290, protein: 11 },

  // pantry
  { id: 'oil', en: 'Sunflower oil', bg: 'Олио', cats: [42], unit: 'l', perPersonWeek: 0.15, group: 'pantry', tags: [], allergens: [], fit: f(1, 0, 0, 1), staple: true, kcal: 8100, protein: 0 },
  { id: 'flour', en: 'Flour', bg: 'Брашно', cats: [40, 41], unit: 'kg', perPersonWeek: 0.2, group: 'pantry', tags: ['grains'], allergens: ['gluten'], fit: f(1, 0, 0, 1), kcal: 3640, protein: 100 },
  { id: 'olive_oil', en: 'Olive oil', bg: 'Зехтин', cats: [43], unit: 'l', perPersonWeek: 0.1, group: 'pantry', tags: [], allergens: [], fit: f(1, 3, 0, 2), kcal: 8100, protein: 0 },
];

/**
 * 0–3: how much an ingredient lifts a dish (better cuts, fish, real cheese and butter, olive oil,
 * herbs and aromatics). Everything else counts 1; plain staples count 0.
 */
const TASTY: Record<string, number> = {
  beef: 3, pork_fillet: 3, trout: 3,
  whole_chicken: 2, pork: 2, chicken_legs: 2, kashkaval: 2, white_cheese: 2, butter: 2, olive_oil: 2,
  mushrooms: 2, garlic: 2, lyutenitsa: 2, filo: 2, lemons: 2,
  rice: 0, pasta: 0, bread: 0, oil: 0, flour: 0, canned_beans: 0, potatoes: 0, milk: 0,
};
for (const item of CATALOG) item.fit.tasty = TASTY[item.id] ?? 1;

export const ITEM_BY_ID = Object.fromEntries(CATALOG.map((i) => [i.id, i]));

/** `short` fits under an icon on a small tile. */
export const APPLIANCES: { id: Appliance; label: string; short?: string }[] = [
  { id: 'stove_electric', get label() { return t('Electric / induction stove'); }, get short() { return t('Electric stove'); } },
  { id: 'stove_gas', get label() { return t('Gas stove'); } },
  { id: 'oven', get label() { return t('Oven'); } },
  { id: 'airfryer', get label() { return t('Air fryer'); } },
  { id: 'microwave', get label() { return t('Microwave'); } },
  { id: 'multicooker', get label() { return t('Multicooker'); } },
  { id: 'grill', get label() { return t('Grill'); } },
  { id: 'toaster', get label() { return t('Toaster'); } },
  { id: 'fridge', get label() { return t('Refrigerator'); } },
  { id: 'freezer', get label() { return t('Freezer'); } },
];

export const FOOD_TAGS: { id: FoodTag; label: string }[] = [
  { id: 'meat', get label() { return t('Meat'); } },
  { id: 'poultry', get label() { return t('Poultry'); } },
  { id: 'pork', get label() { return t('Pork'); } },
  { id: 'beef', get label() { return t('Beef'); } },
  { id: 'fish', get label() { return t('Fish'); } },
  { id: 'dairy', get label() { return t('Dairy'); } },
  { id: 'eggs', get label() { return t('Eggs'); } },
  { id: 'legumes', get label() { return t('Legumes'); } },
  { id: 'grains', get label() { return t('Grains'); } },
  { id: 'mushrooms', get label() { return t('Mushrooms'); } },
];

export const ALLERGENS: { id: Allergen; label: string }[] = [
  { id: 'gluten', get label() { return t('Gluten'); } },
  { id: 'lactose', get label() { return t('Lactose / milk'); } },
  { id: 'egg', get label() { return t('Egg'); } },
  { id: 'fish', get label() { return t('Fish'); } },
];

export const PRIORITIES: { id: Priority; label: string; hint: string }[] = [
  { id: 'quick', get label() { return t('Quick'); }, get hint() { return t('Little prep, simple meals'); } },
  { id: 'healthy', get label() { return t('Healthy'); }, get hint() { return t('Fresh, minimally processed'); } },
  { id: 'protein', get label() { return t('High protein'); }, get hint() { return t('Protein-rich basics'); } },
  { id: 'balanced', get label() { return t('Balanced'); }, get hint() { return t('Variety across food groups'); } },
  { id: 'tasty', get label() { return t('Tastier'); }, get hint() { return t('Richer dishes and better products, paid from part of what you save'); } },
];
