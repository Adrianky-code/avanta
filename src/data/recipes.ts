import type { Appliance, MealSlot } from '@/types';

import { BOIL, COOK, ROAST } from './catalog';
import { getLang, t } from '@/i18n';
import { STEPS_BG } from './recipe-steps-bg';

export type { MealSlot };

export type Ingredient = {
  /** Catalog item id. */
  item: string;
  /** Amount per serving, in the item's unit (kg, l or pieces). */
  qty: number;
  /** Used when the item is on the list; the dish works without it. */
  optional?: boolean;
};

export type Recipe = {
  id: string;
  en: string;
  bg: string;
  slots: MealSlot[];
  minutes: number;
  /** Needs one of these appliances. */
  needs?: Appliance[];
  ingredients: Ingredient[];
  steps: string[];
  /** Cook a double batch at dinner and eat the rest for lunch the next day. */
  batch?: boolean;
};

const STOVE: Appliance[] = ['stove_electric', 'stove_gas'];
const OVEN: Appliance[] = ['oven', 'airfryer'];
const MAIN: MealSlot[] = ['lunch', 'dinner'];

/** Salt, pepper, spices and water are assumed to be in every kitchen. */
export const RECIPES: Recipe[] = [
  // ---------- breakfast ----------
  {
    id: 'scrambled_eggs', en: 'Scrambled eggs on toast', bg: 'Бъркани яйца с филийка', slots: ['breakfast'], minutes: 10,
    needs: [...STOVE, 'microwave', 'multicooker'],
    ingredients: [{ item: 'eggs', qty: 2 }, { item: 'bread', qty: 0.08 }, { item: 'butter', qty: 0.01, optional: true }, { item: 'tomatoes', qty: 0.1, optional: true }],
    steps: ['Whisk the eggs with a pinch of salt.', 'Melt the butter (or a drop of oil) in a pan over medium heat.', 'Stir the eggs gently until just set, about 2 minutes.', 'Serve on toasted bread with sliced tomato.'],
  },
  {
    id: 'yogurt_banana', en: 'Yogurt with banana', bg: 'Кисело мляко с банан', slots: ['breakfast'], minutes: 3,
    ingredients: [{ item: 'yogurt', qty: 0.25 }, { item: 'bananas', qty: 0.12 }],
    steps: ['Slice the banana into a bowl.', 'Add the yogurt. A little honey or cinnamon is nice if you have it.'],
  },
  {
    id: 'izvara_apple', en: 'Cottage cheese with apple', bg: 'Извара с ябълка', slots: ['breakfast'], minutes: 5,
    ingredients: [{ item: 'cottage_cheese', qty: 0.15 }, { item: 'apples', qty: 0.15 }],
    steps: ['Grate or dice the apple.', 'Mix it into the cottage cheese. Add cinnamon if you like.'],
  },
  {
    id: 'sirene_toast', en: 'Bread with sirene and tomato', bg: 'Филия със сирене и домат', slots: ['breakfast'], minutes: 5,
    ingredients: [{ item: 'bread', qty: 0.08 }, { item: 'white_cheese', qty: 0.05 }, { item: 'tomatoes', qty: 0.1 }, { item: 'cucumbers', qty: 0.08, optional: true }],
    steps: ['Slice the bread, cheese, tomato and cucumber.', 'Layer the cheese on the bread and serve the vegetables on the side.'],
  },
  {
    id: 'veg_omelette', en: 'Vegetable omelette', bg: 'Омлет със зеленчуци', slots: ['breakfast'], minutes: 15, needs: [...STOVE, 'multicooker'],
    ingredients: [{ item: 'eggs', qty: 2 }, { item: 'tomatoes', qty: 0.08 }, { item: 'mushrooms', qty: 0.05, optional: true }, { item: 'white_cheese', qty: 0.03, optional: true }, { item: 'oil', qty: 0.01 }],
    steps: ['Dice the tomato and slice the mushrooms.', 'Soften the vegetables in the oil for 3–4 minutes.', 'Pour in the beaten eggs, crumble the cheese on top.', 'Cook on low heat with a lid until set.'],
  },
  {
    id: 'kashkaval_toastie', en: 'Toasted kashkaval sandwich', bg: 'Топъл сандвич с кашкавал', slots: ['breakfast'], minutes: 8,
    needs: ['toaster', ...OVEN, ...STOVE, 'grill'],
    ingredients: [{ item: 'bread', qty: 0.1 }, { item: 'kashkaval', qty: 0.05 }, { item: 'tomatoes', qty: 0.05, optional: true }],
    steps: ['Put the kashkaval (and tomato) between two slices of bread.', 'Toast in a toaster, oven, air fryer or dry pan until the cheese melts.'],
  },
  {
    id: 'boiled_eggs_rye', en: 'Boiled eggs, rye bread and cucumber', bg: 'Варени яйца с ръжен хляб', slots: ['breakfast'], minutes: 12, needs: BOIL,
    ingredients: [{ item: 'eggs', qty: 2 }, { item: 'rye_bread', qty: 0.07 }, { item: 'cucumbers', qty: 0.1 }],
    steps: ['Boil the eggs for 8 minutes, then cool in cold water.', 'Serve with rye bread and sliced cucumber.'],
  },
  {
    id: 'rye_izvara', en: 'Rye bread with cottage cheese and tomato', bg: 'Ръжен хляб с извара и домат', slots: ['breakfast'], minutes: 5,
    ingredients: [{ item: 'rye_bread', qty: 0.07 }, { item: 'cottage_cheese', qty: 0.1 }, { item: 'tomatoes', qty: 0.1 }],
    steps: ['Season the cottage cheese with salt and pepper.', 'Spread it on the bread and top with sliced tomato.'],
  },
  {
    id: 'tomato_bread', en: 'Bread with tomato and olive oil', bg: 'Хляб с домат и зехтин', slots: ['breakfast'], minutes: 5,
    ingredients: [{ item: 'bread', qty: 0.08 }, { item: 'tomatoes', qty: 0.12 }, { item: 'olive_oil', qty: 0.01, optional: true }, { item: 'cucumbers', qty: 0.08, optional: true }],
    steps: ['Toast the bread if you can.', 'Rub or top it with ripe tomato, drizzle with olive oil and add salt.'],
  },
  {
    id: 'fruit_bowl', en: 'Fruit bowl', bg: 'Плодова купа', slots: ['breakfast', 'snack'], minutes: 5,
    ingredients: [{ item: 'apples', qty: 0.12 }, { item: 'bananas', qty: 0.1 }, { item: 'oranges', qty: 0.12, optional: true }],
    steps: ['Chop the fruit into a bowl.', 'Squeeze a little orange or lemon juice over it so the apple stays fresh.'],
  },
  {
    id: 'milk_bread', en: 'Milk with buttered bread', bg: 'Мляко с филийка с масло', slots: ['breakfast'], minutes: 3,
    ingredients: [{ item: 'milk', qty: 0.25 }, { item: 'bread', qty: 0.08 }, { item: 'butter', qty: 0.01 }],
    steps: ['Spread butter on the bread.', 'Serve with a glass of milk, warm or cold.'],
  },

  // ---------- lunch & dinner ----------
  {
    id: 'chicken_rice', en: 'Chicken with rice and carrots', bg: 'Пиле с ориз и моркови', slots: MAIN, minutes: 35, needs: BOIL, batch: true,
    ingredients: [{ item: 'chicken_breast', qty: 0.15 }, { item: 'rice', qty: 0.08 }, { item: 'carrots', qty: 0.08 }, { item: 'onions', qty: 0.04, optional: true }, { item: 'oil', qty: 0.01 }],
    steps: ['Dice the chicken, onion and carrot.', 'Brown the chicken in the oil, add the onion and carrot for 5 minutes.', 'Add the rinsed rice and twice its volume of hot water with salt and paprika.', 'Cover and simmer for 18–20 minutes until the rice is soft.'],
  },
  {
    id: 'airfryer_legs', en: 'Crispy chicken legs with potatoes', bg: 'Пилешки бутчета с картофи', slots: MAIN, minutes: 45, needs: ROAST, batch: true,
    ingredients: [{ item: 'chicken_legs', qty: 0.3 }, { item: 'potatoes', qty: 0.3 }, { item: 'oil', qty: 0.01 }],
    steps: ['Cut the potatoes into wedges, toss with oil, salt and paprika.', 'Season the chicken legs.', 'Air fryer: 190°C for 30–35 minutes, shaking halfway. Oven: 200°C for 45 minutes.', 'Check the chicken is cooked through at the bone.'],
  },
  {
    id: 'chicken_salad', en: 'Warm chicken salad', bg: 'Салата с пилешко', slots: MAIN, minutes: 20, needs: COOK,
    ingredients: [{ item: 'chicken_breast', qty: 0.15 }, { item: 'tomatoes', qty: 0.15 }, { item: 'cucumbers', qty: 0.15 }, { item: 'olive_oil', qty: 0.01, optional: true }, { item: 'lemons', qty: 0.02, optional: true }, { item: 'bread', qty: 0.05, optional: true }],
    steps: ['Season the chicken and cook in a pan, grill or air fryer for 6–7 minutes per side.', 'Chop the tomatoes and cucumbers.', 'Slice the chicken over the salad, dress with olive oil, lemon and salt.'],
  },
  {
    id: 'roast_chicken', en: 'Roast chicken with potatoes', bg: 'Печено пиле с картофи', slots: MAIN, minutes: 80, needs: ROAST, batch: true,
    ingredients: [{ item: 'whole_chicken', qty: 0.4 }, { item: 'potatoes', qty: 0.3 }, { item: 'onions', qty: 0.05, optional: true }, { item: 'oil', qty: 0.01 }],
    steps: ['Rub the chicken with oil, salt, pepper and paprika.', 'Put it on a bed of potato chunks and onion.', 'Roast at 200°C for about 70 minutes (multicooker: bake program) until the juices run clear.', 'Rest 10 minutes before carving.'],
  },
  {
    id: 'pork_cabbage', en: 'Pork with cabbage', bg: 'Свинско със зеле', slots: MAIN, minutes: 70, needs: [...BOIL, 'oven'], batch: true,
    ingredients: [{ item: 'pork', qty: 0.15 }, { item: 'cabbage', qty: 0.3 }, { item: 'onions', qty: 0.05, optional: true }, { item: 'oil', qty: 0.01 }],
    steps: ['Cut the pork into chunks and brown it in the oil with the onion.', 'Add the shredded cabbage, paprika, salt and a cup of water.', 'Cover and cook gently for about 50 minutes (or bake at 180°C) until the meat is tender.'],
  },
  {
    id: 'pork_potatoes', en: 'Pork and potatoes', bg: 'Свинско с картофи', slots: MAIN, minutes: 60, needs: ROAST, batch: true,
    ingredients: [{ item: 'pork', qty: 0.15 }, { item: 'potatoes', qty: 0.3 }, { item: 'onions', qty: 0.05, optional: true }, { item: 'oil', qty: 0.01 }],
    steps: ['Cut the pork and potatoes into chunks, slice the onion.', 'Toss with oil, salt, pepper and savory (чубрица).', 'Bake covered at 190°C for 40 minutes, then uncovered for 15 until golden.'],
  },
  {
    id: 'kyufteta', en: 'Kyufteta with potatoes', bg: 'Кюфтета с картофи', slots: MAIN, minutes: 40, needs: COOK,
    ingredients: [{ item: 'mince', qty: 0.15 }, { item: 'potatoes', qty: 0.25 }, { item: 'onions', qty: 0.03, optional: true }, { item: 'eggs', qty: 0.5, optional: true }, { item: 'oil', qty: 0.02 }],
    steps: ['Mix the mince with grated onion, egg, salt, cumin and savory.', 'Shape into flat patties.', 'Cook in a pan, grill or air fryer (190°C, 12 minutes) until cooked through.', 'Serve with boiled or baked potatoes.'],
  },
  {
    id: 'pasta_bolognese', en: 'Pasta with mince and tomato sauce', bg: 'Паста с кайма и доматен сос', slots: MAIN, minutes: 30, needs: BOIL, batch: true,
    ingredients: [{ item: 'pasta', qty: 0.1 }, { item: 'mince', qty: 0.1 }, { item: 'canned_tomatoes', qty: 0.15 }, { item: 'onions', qty: 0.04, optional: true }, { item: 'oil', qty: 0.01 }],
    steps: ['Fry the chopped onion and mince in the oil until browned.', 'Add the tomatoes, salt, pepper and oregano. Simmer 15 minutes.', 'Boil the pasta in salted water and mix with the sauce.'],
  },
  {
    id: 'baked_fish', en: 'Baked fish with potatoes', bg: 'Печена риба с картофи', slots: MAIN, minutes: 45, needs: ROAST,
    ingredients: [{ item: 'mackerel', qty: 0.25 }, { item: 'potatoes', qty: 0.25 }, { item: 'lemons', qty: 0.03, optional: true }, { item: 'oil', qty: 0.01 }],
    steps: ['Thaw the fish in the fridge overnight.', 'Slice the potatoes thinly, toss with oil and salt, and bake at 200°C for 15 minutes.', 'Lay the fish on top, season, add lemon slices and bake 20 minutes more.'],
  },
  {
    id: 'fish_salad', en: 'Pan-fried fish with salad', bg: 'Риба на тиган със салата', slots: MAIN, minutes: 25, needs: COOK,
    ingredients: [{ item: 'trout', qty: 0.2 }, { item: 'tomatoes', qty: 0.12 }, { item: 'cucumbers', qty: 0.12 }, { item: 'lemons', qty: 0.03, optional: true }, { item: 'oil', qty: 0.015 }],
    steps: ['Pat the fish dry and season with salt and pepper.', 'Fry skin side down in hot oil for 4–5 minutes, turn and cook 2–3 more.', 'Serve with chopped tomato and cucumber salad and lemon.'],
  },
  {
    id: 'bean_soup', en: 'Bean soup (bob chorba)', bg: 'Боб чорба', slots: MAIN, minutes: 120, needs: BOIL, batch: true,
    ingredients: [{ item: 'beans', qty: 0.08 }, { item: 'onions', qty: 0.05 }, { item: 'carrots', qty: 0.05 }, { item: 'canned_tomatoes', qty: 0.05, optional: true }, { item: 'oil', qty: 0.01 }, { item: 'bread', qty: 0.05, optional: true }],
    steps: ['Soak the beans overnight, then drain.', 'Cover with fresh water and simmer for about 60 minutes until almost soft.', 'Add chopped onion, carrot, tomatoes and oil. Cook 30 minutes more.', 'Season with salt, dry mint (джоджен) and paprika.'],
  },
  {
    id: 'lentil_stew', en: 'Lentil stew', bg: 'Леща яхния', slots: MAIN, minutes: 40, needs: BOIL, batch: true,
    ingredients: [{ item: 'lentils', qty: 0.08 }, { item: 'onions', qty: 0.05 }, { item: 'carrots', qty: 0.06 }, { item: 'canned_tomatoes', qty: 0.06, optional: true }, { item: 'oil', qty: 0.01 }],
    steps: ['Soften the chopped onion and carrot in the oil.', 'Add the rinsed lentils, tomatoes and three times their volume of water.', 'Simmer 30 minutes, season with salt, paprika and savory.'],
  },
  {
    id: 'bean_salad', en: 'Quick bean salad', bg: 'Бърза салата с боб', slots: MAIN, minutes: 10,
    ingredients: [{ item: 'canned_beans', qty: 0.2 }, { item: 'tomatoes', qty: 0.1 }, { item: 'onions', qty: 0.03, optional: true }, { item: 'olive_oil', qty: 0.01, optional: true }, { item: 'bread', qty: 0.05, optional: true }],
    steps: ['Drain and rinse the beans.', 'Mix with chopped tomato and thinly sliced onion.', 'Dress with olive oil, vinegar or lemon, and salt.'],
  },
  {
    id: 'potato_stew', en: 'Potato stew (yahniya)', bg: 'Картофена яхния', slots: MAIN, minutes: 45, needs: BOIL, batch: true,
    ingredients: [{ item: 'potatoes', qty: 0.3 }, { item: 'onions', qty: 0.05 }, { item: 'carrots', qty: 0.05 }, { item: 'canned_tomatoes', qty: 0.08 }, { item: 'oil', qty: 0.015 }],
    steps: ['Soften the onion and carrot in the oil with paprika.', 'Add diced potatoes, tomatoes and water to just cover.', 'Simmer 30 minutes until the potatoes are soft. Season with salt and parsley.'],
  },
  {
    id: 'mushroom_rice', en: 'Mushroom rice', bg: 'Ориз с гъби', slots: MAIN, minutes: 35, needs: BOIL, batch: true,
    ingredients: [{ item: 'rice', qty: 0.08 }, { item: 'mushrooms', qty: 0.12 }, { item: 'onions', qty: 0.04 }, { item: 'carrots', qty: 0.04, optional: true }, { item: 'oil', qty: 0.015 }],
    steps: ['Fry the onion, carrot and sliced mushrooms in the oil for 5 minutes.', 'Add the rice and stir for a minute.', 'Add twice its volume of hot water and salt. Cover and simmer 18 minutes.'],
  },
  {
    id: 'shopska', en: 'Shopska salad with bread', bg: 'Шопска салата с хляб', slots: ['lunch'], minutes: 10,
    ingredients: [{ item: 'tomatoes', qty: 0.15 }, { item: 'cucumbers', qty: 0.15 }, { item: 'white_cheese', qty: 0.06 }, { item: 'onions', qty: 0.02, optional: true }, { item: 'bread', qty: 0.08 }, { item: 'oil', qty: 0.01 }],
    steps: ['Chop the tomatoes, cucumbers and onion.', 'Dress with oil and salt.', 'Grate the sirene generously on top. Serve with bread.'],
  },
  {
    id: 'potatoes_eggs', en: 'Fried potatoes with eggs and sirene', bg: 'Картофи с яйца и сирене', slots: MAIN, minutes: 30, needs: COOK,
    ingredients: [{ item: 'potatoes', qty: 0.25 }, { item: 'eggs', qty: 2 }, { item: 'white_cheese', qty: 0.03, optional: true }, { item: 'oil', qty: 0.02 }],
    steps: ['Cut the potatoes into small cubes and fry (or air-fry at 200°C for 20 minutes) until golden.', 'Fry the eggs.', 'Serve the eggs over the potatoes with crumbled sirene.'],
  },
  {
    id: 'pasta_sirene', en: 'Pasta with sirene and butter', bg: 'Макарони със сирене', slots: MAIN, minutes: 15, needs: BOIL,
    ingredients: [{ item: 'pasta', qty: 0.1 }, { item: 'white_cheese', qty: 0.06 }, { item: 'butter', qty: 0.01, optional: true }],
    steps: ['Boil the pasta in salted water.', 'Drain, toss with butter and plenty of crumbled sirene.'],
  },
  {
    id: 'mish_mash', en: 'Mish-mash', bg: 'Миш-маш', slots: MAIN, minutes: 20, needs: [...STOVE, 'multicooker'],
    ingredients: [{ item: 'eggs', qty: 2 }, { item: 'tomatoes', qty: 0.15 }, { item: 'white_cheese', qty: 0.05 }, { item: 'onions', qty: 0.03, optional: true }, { item: 'oil', qty: 0.01 }, { item: 'bread', qty: 0.05, optional: true }],
    steps: ['Soften the chopped onion and tomatoes in the oil.', 'Add the crumbled sirene and let it melt.', 'Stir in the beaten eggs and cook until just set. Serve with bread.'],
  },
  {
    id: 'chicken_pasta', en: 'Chicken pasta with tomato', bg: 'Паста с пиле и домати', slots: MAIN, minutes: 30, needs: BOIL, batch: true,
    ingredients: [{ item: 'pasta', qty: 0.09 }, { item: 'chicken_breast', qty: 0.12 }, { item: 'canned_tomatoes', qty: 0.12 }, { item: 'oil', qty: 0.01 }],
    steps: ['Dice and brown the chicken in the oil.', 'Add the tomatoes, salt, pepper and basil. Simmer 10 minutes.', 'Boil the pasta and mix with the sauce.'],
  },
  {
    id: 'chicken_mushrooms', en: 'Chicken with mushrooms and rice', bg: 'Пиле с гъби и ориз', slots: MAIN, minutes: 35, needs: BOIL,
    ingredients: [{ item: 'chicken_breast', qty: 0.15 }, { item: 'mushrooms', qty: 0.1 }, { item: 'rice', qty: 0.07 }, { item: 'oil', qty: 0.01 }],
    steps: ['Cook the rice.', 'Brown the sliced chicken, add the mushrooms and cook 8 minutes.', 'Season and serve over the rice.'],
  },
  {
    id: 'moussaka', en: 'Moussaka', bg: 'Мусака', slots: MAIN, minutes: 75, needs: ['oven', 'airfryer'], batch: true,
    ingredients: [{ item: 'mince', qty: 0.12 }, { item: 'potatoes', qty: 0.3 }, { item: 'eggs', qty: 1 }, { item: 'yogurt', qty: 0.08 }, { item: 'onions', qty: 0.03, optional: true }, { item: 'oil', qty: 0.01 }],
    steps: ['Fry the onion and mince with salt, pepper and paprika.', 'Mix with diced potatoes in a baking dish, add a cup of water.', 'Bake at 200°C for 40 minutes.', 'Whisk the eggs with the yogurt, pour over the top and bake 15 minutes more until golden.'],
  },
  {
    id: 'cabbage_rice', en: 'Cabbage with rice', bg: 'Зеле с ориз', slots: MAIN, minutes: 50, needs: [...BOIL, 'oven'], batch: true,
    ingredients: [{ item: 'cabbage', qty: 0.3 }, { item: 'rice', qty: 0.05 }, { item: 'onions', qty: 0.03, optional: true }, { item: 'canned_tomatoes', qty: 0.05, optional: true }, { item: 'oil', qty: 0.015 }],
    steps: ['Soften the onion and shredded cabbage in the oil for 10 minutes.', 'Add the rice, tomatoes, paprika, salt and a cup of water.', 'Cook covered for 25 minutes (or bake at 180°C) until the rice is soft.'],
  },
  {
    id: 'tarator', en: 'Tarator with bread', bg: 'Таратор с хляб', slots: ['lunch'], minutes: 10,
    ingredients: [{ item: 'yogurt', qty: 0.2 }, { item: 'cucumbers', qty: 0.15 }, { item: 'oil', qty: 0.005, optional: true }, { item: 'bread', qty: 0.06, optional: true }],
    steps: ['Finely dice or grate the cucumber.', 'Whisk the yogurt with cold water until runny, add the cucumber, salt, dill and a drop of oil.', 'Chill and serve with bread.'],
  },

  // ---------- snacks ----------
  { id: 'apple', en: 'Apple', bg: 'Ябълка', slots: ['snack'], minutes: 1, ingredients: [{ item: 'apples', qty: 0.18 }], steps: ['Wash and eat.'] },
  { id: 'banana', en: 'Banana', bg: 'Банан', slots: ['snack'], minutes: 1, ingredients: [{ item: 'bananas', qty: 0.15 }], steps: ['Peel and eat.'] },
  { id: 'orange', en: 'Orange', bg: 'Портокал', slots: ['snack'], minutes: 2, ingredients: [{ item: 'oranges', qty: 0.2 }], steps: ['Peel and eat.'] },
  { id: 'yogurt_snack', en: 'Bowl of yogurt', bg: 'Кисело мляко', slots: ['snack'], minutes: 1, ingredients: [{ item: 'yogurt', qty: 0.2 }], steps: ['Serve plain or with fruit.'] },
  {
    id: 'egg_cucumber', en: 'Boiled egg and cucumber', bg: 'Варено яйце с краставица', slots: ['snack'], minutes: 10, needs: BOIL,
    ingredients: [{ item: 'eggs', qty: 1 }, { item: 'cucumbers', qty: 0.1 }],
    steps: ['Boil the egg for 8 minutes (or boil a few at once for the week).', 'Slice the cucumber and add salt.'],
  },
  {
    id: 'izvara_snack', en: 'Cottage cheese with banana', bg: 'Извара с банан', slots: ['snack'], minutes: 3,
    ingredients: [{ item: 'cottage_cheese', qty: 0.1 }, { item: 'bananas', qty: 0.06, optional: true }],
    steps: ['Mash a little banana into the cottage cheese.'],
  },
  { id: 'carrot_sticks', en: 'Carrot sticks', bg: 'Моркови на пръчици', slots: ['snack'], minutes: 3, ingredients: [{ item: 'carrots', qty: 0.1 }], steps: ['Peel and cut into sticks.'] },
];

export const RECIPE_BY_ID = Object.fromEntries(RECIPES.map((r) => [r.id, r]));

export const SLOT_LABEL: Record<MealSlot, string> = {
  get breakfast() { return t('Breakfast'); },
  get lunch() { return t('Lunch'); },
  get snack() { return t('Snack'); },
  get dinner() { return t('Dinner'); },
};
export const SLOT_ORDER: MealSlot[] = ['breakfast', 'lunch', 'snack', 'dinner'];

/** Method steps in the interface language. */
export function stepsOf(recipe: Recipe) {
  return getLang() === 'bg' ? (STEPS_BG[recipe.id] ?? recipe.steps) : recipe.steps;
}
