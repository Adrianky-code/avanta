import type { Allergen, Appliance, ChainId, FoodTag, Priority, Unit } from '@/types';

export const CHAINS: Record<ChainId, { name: string; color: string; match: RegExp }> = {
  lidl: { name: 'Lidl', color: '#0050AA', match: /lidl|лидл/i },
  kaufland: { name: 'Kaufland', color: '#E10915', match: /kaufland|кауфланд/i },
  billa: { name: 'BILLA', color: '#D4A900', match: /billa|билла/i },
  tmarket: { name: 'T MARKET', color: '#E2001A', match: /t[\s-]?market|т[\s-]?маркет/i },
  fantastico: { name: 'Fantastico', color: '#1D7A3E', match: /fantastico|фантастико/i },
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
};

const COOK: Appliance[] = ['stove_electric', 'stove_gas', 'oven', 'airfryer', 'multicooker', 'grill'];
const BOIL: Appliance[] = ['stove_electric', 'stove_gas', 'multicooker'];
const ROAST: Appliance[] = ['oven', 'airfryer', 'multicooker'];

const f = (quick: number, healthy: number, protein: number, balanced: number) => ({ quick, healthy, protein, balanced });

export const CATALOG: CatalogItem[] = [
  // protein
  { id: 'chicken_breast', en: 'Chicken breast', bg: 'Пилешко филе', cats: [16], unit: 'kg', perPersonWeek: 0.5, group: 'protein', tags: ['meat', 'poultry'], allergens: [], animal: 'meat', needs: COOK, fit: f(2, 3, 3, 2), staple: true },
  { id: 'chicken_legs', en: 'Chicken legs', bg: 'Пилешки бутчета', cats: [17], unit: 'kg', perPersonWeek: 0.5, group: 'protein', tags: ['meat', 'poultry'], allergens: [], animal: 'meat', needs: COOK, fit: f(1, 2, 2, 2) },
  { id: 'whole_chicken', en: 'Whole chicken', bg: 'Цяло пиле', cats: [15], unit: 'kg', perPersonWeek: 0.6, group: 'protein', tags: ['meat', 'poultry'], allergens: [], animal: 'meat', needs: ROAST, fit: f(0, 2, 2, 3) },
  { id: 'pork', en: 'Pork (shoulder/neck)', bg: 'Свинско месо', cats: [18, 21, 22], unit: 'kg', perPersonWeek: 0.4, group: 'protein', tags: ['meat', 'pork'], allergens: [], animal: 'meat', needs: COOK, fit: f(1, 1, 2, 2) },
  { id: 'mince', en: 'Mixed mince', bg: 'Кайма смес', cats: [25], unit: 'kg', perPersonWeek: 0.4, group: 'protein', tags: ['meat', 'pork', 'beef'], allergens: [], animal: 'meat', needs: COOK, fit: f(2, 1, 2, 2) },
  { id: 'mackerel', en: 'Frozen fish', bg: 'Замразена риба', cats: [29], unit: 'kg', perPersonWeek: 0.4, group: 'protein', tags: ['fish'], allergens: ['fish'], animal: 'fish', needs: COOK, fit: f(1, 3, 3, 2) },
  { id: 'trout', en: 'Cleaned fresh fish', bg: 'Почистена риба', cats: [30], unit: 'kg', perPersonWeek: 0.3, group: 'protein', tags: ['fish'], allergens: ['fish'], animal: 'fish', needs: COOK, fit: f(1, 3, 3, 2) },
  { id: 'eggs', en: 'Eggs', bg: 'Яйца', cats: [31, 32], unit: 'pc', perPersonWeek: 7, group: 'protein', tags: ['eggs'], allergens: ['egg'], animal: 'egg', fit: f(3, 2, 3, 3), staple: true },
  { id: 'beans', en: 'Dry beans', bg: 'Боб', cats: [33], unit: 'kg', perPersonWeek: 0.25, group: 'protein', tags: ['legumes'], allergens: [], needs: BOIL, fit: f(0, 3, 2, 3) },
  { id: 'lentils', en: 'Lentils', bg: 'Леща', cats: [34], unit: 'kg', perPersonWeek: 0.25, group: 'protein', tags: ['legumes'], allergens: [], needs: BOIL, fit: f(1, 3, 2, 3) },
  { id: 'canned_beans', en: 'Canned beans', bg: 'Консервиран боб', cats: [46], unit: 'kg', perPersonWeek: 0.4, group: 'protein', tags: ['legumes'], allergens: [], fit: f(3, 2, 2, 2) },

  // dairy
  { id: 'milk', en: 'Milk', bg: 'Прясно мляко', cats: [6], unit: 'l', perPersonWeek: 1.5, group: 'dairy', tags: ['dairy'], allergens: ['lactose'], animal: 'dairy', fit: f(3, 2, 1, 2), staple: true },
  { id: 'yogurt', en: 'Yogurt', bg: 'Кисело мляко', cats: [7], unit: 'kg', perPersonWeek: 1.2, group: 'dairy', tags: ['dairy'], allergens: ['lactose'], animal: 'dairy', fit: f(3, 3, 2, 3), staple: true },
  { id: 'white_cheese', en: 'White cheese (sirene)', bg: 'Сирене', cats: [9], unit: 'kg', perPersonWeek: 0.25, group: 'dairy', tags: ['dairy'], allergens: ['lactose'], animal: 'dairy', fit: f(3, 1, 2, 2) },
  { id: 'kashkaval', en: 'Yellow cheese (kashkaval)', bg: 'Кашкавал', cats: [11], unit: 'kg', perPersonWeek: 0.2, group: 'dairy', tags: ['dairy'], allergens: ['lactose'], animal: 'dairy', fit: f(3, 1, 2, 1) },
  { id: 'cottage_cheese', en: 'Cottage cheese (izvara)', bg: 'Извара', cats: [14], unit: 'kg', perPersonWeek: 0.4, group: 'dairy', tags: ['dairy'], allergens: ['lactose'], animal: 'dairy', fit: f(3, 3, 3, 2) },
  { id: 'butter', en: 'Butter', bg: 'Краве масло', cats: [12], unit: 'kg', perPersonWeek: 0.06, group: 'pantry', tags: ['dairy'], allergens: ['lactose'], animal: 'dairy', fit: f(2, 0, 0, 1) },

  // carbs
  { id: 'bread', en: 'Bread', bg: 'Хляб', cats: [4, 2, 1], unit: 'kg', perPersonWeek: 1.0, group: 'carbs', tags: ['grains'], allergens: ['gluten'], fit: f(3, 1, 0, 2), staple: true },
  { id: 'rye_bread', en: 'Wholegrain rye bread', bg: 'Пълнозърнест хляб', cats: [3], unit: 'kg', perPersonWeek: 0.5, group: 'carbs', tags: ['grains'], allergens: ['gluten'], fit: f(3, 3, 1, 2) },
  { id: 'rice', en: 'Rice', bg: 'Ориз', cats: [35], unit: 'kg', perPersonWeek: 0.4, group: 'carbs', tags: ['grains'], allergens: [], needs: BOIL, fit: f(2, 2, 0, 3), staple: true },
  { id: 'pasta', en: 'Pasta', bg: 'Паста', cats: [36, 37], unit: 'kg', perPersonWeek: 0.4, group: 'carbs', tags: ['grains'], allergens: ['gluten'], needs: BOIL, fit: f(3, 1, 1, 2) },
  { id: 'potatoes', en: 'Potatoes', bg: 'Картофи', cats: [61], unit: 'kg', perPersonWeek: 1.2, group: 'carbs', tags: [], allergens: [], needs: COOK, fit: f(2, 2, 0, 3), staple: true },

  // vegetables
  { id: 'tomatoes', en: 'Tomatoes', bg: 'Домати', cats: [54], unit: 'kg', perPersonWeek: 0.7, group: 'veg', tags: [], allergens: [], fit: f(3, 3, 0, 3), staple: true },
  { id: 'cucumbers', en: 'Cucumbers', bg: 'Краставици', cats: [58], unit: 'kg', perPersonWeek: 0.6, group: 'veg', tags: [], allergens: [], fit: f(3, 3, 0, 3), staple: true },
  { id: 'onions', en: 'Onions', bg: 'Лук', cats: [55], unit: 'kg', perPersonWeek: 0.4, group: 'veg', tags: [], allergens: [], fit: f(1, 2, 0, 2), staple: true },
  { id: 'carrots', en: 'Carrots', bg: 'Моркови', cats: [56], unit: 'kg', perPersonWeek: 0.5, group: 'veg', tags: [], allergens: [], fit: f(2, 3, 0, 3) },
  { id: 'cabbage', en: 'Cabbage', bg: 'Зеле', cats: [57], unit: 'kg', perPersonWeek: 0.6, group: 'veg', tags: [], allergens: [], fit: f(1, 3, 0, 2) },
  { id: 'mushrooms', en: 'Mushrooms', bg: 'Гъби печурки', cats: [60], unit: 'kg', perPersonWeek: 0.25, group: 'veg', tags: ['mushrooms'], allergens: [], needs: COOK, fit: f(2, 2, 1, 2) },
  { id: 'canned_tomatoes', en: 'Canned tomatoes', bg: 'Консервирани домати', cats: [48], unit: 'kg', perPersonWeek: 0.4, group: 'veg', tags: [], allergens: [], fit: f(3, 2, 0, 2) },

  // fruit
  { id: 'bananas', en: 'Bananas', bg: 'Банани', cats: [52], unit: 'kg', perPersonWeek: 0.8, group: 'fruit', tags: [], allergens: [], fit: f(3, 3, 0, 3), staple: true },
  { id: 'apples', en: 'Apples', bg: 'Ябълки', cats: [53], unit: 'kg', perPersonWeek: 1.0, group: 'fruit', tags: [], allergens: [], fit: f(3, 3, 0, 3), staple: true },
  { id: 'oranges', en: 'Oranges', bg: 'Портокали', cats: [51], unit: 'kg', perPersonWeek: 0.8, group: 'fruit', tags: [], allergens: [], fit: f(3, 3, 0, 2) },
  { id: 'lemons', en: 'Lemons', bg: 'Лимони', cats: [50], unit: 'kg', perPersonWeek: 0.2, group: 'fruit', tags: [], allergens: [], fit: f(2, 2, 0, 1) },

  // pantry
  { id: 'oil', en: 'Sunflower oil', bg: 'Олио', cats: [42], unit: 'l', perPersonWeek: 0.15, group: 'pantry', tags: [], allergens: [], fit: f(1, 0, 0, 1), staple: true },
  { id: 'olive_oil', en: 'Olive oil', bg: 'Зехтин', cats: [43], unit: 'l', perPersonWeek: 0.1, group: 'pantry', tags: [], allergens: [], fit: f(1, 3, 0, 2) },
];

export const ITEM_BY_ID = Object.fromEntries(CATALOG.map((i) => [i.id, i]));

export const APPLIANCES: { id: Appliance; label: string }[] = [
  { id: 'stove_electric', label: 'Electric / induction stove' },
  { id: 'stove_gas', label: 'Gas stove' },
  { id: 'oven', label: 'Oven' },
  { id: 'airfryer', label: 'Air fryer' },
  { id: 'microwave', label: 'Microwave' },
  { id: 'multicooker', label: 'Multicooker' },
  { id: 'grill', label: 'Grill' },
  { id: 'toaster', label: 'Toaster' },
  { id: 'fridge', label: 'Refrigerator' },
  { id: 'freezer', label: 'Freezer' },
];

export const FOOD_TAGS: { id: FoodTag; label: string }[] = [
  { id: 'meat', label: 'Meat' },
  { id: 'poultry', label: 'Poultry' },
  { id: 'pork', label: 'Pork' },
  { id: 'beef', label: 'Beef' },
  { id: 'fish', label: 'Fish' },
  { id: 'dairy', label: 'Dairy' },
  { id: 'eggs', label: 'Eggs' },
  { id: 'legumes', label: 'Legumes' },
  { id: 'grains', label: 'Grains' },
  { id: 'mushrooms', label: 'Mushrooms' },
];

export const ALLERGENS: { id: Allergen; label: string }[] = [
  { id: 'gluten', label: 'Gluten' },
  { id: 'lactose', label: 'Lactose / milk' },
  { id: 'egg', label: 'Egg' },
  { id: 'fish', label: 'Fish' },
];

export const PRIORITIES: { id: Priority; label: string; hint: string }[] = [
  { id: 'quick', label: 'Quick', hint: 'Little prep, simple meals' },
  { id: 'healthy', label: 'Healthy', hint: 'Fresh, minimally processed' },
  { id: 'protein', label: 'High protein', hint: 'Protein-rich basics' },
  { id: 'balanced', label: 'Balanced', hint: 'Variety across food groups' },
];
