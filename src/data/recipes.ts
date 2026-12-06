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
  /** A treat: only planned when the user funds it from what the week saves (Profile.treats). */
  premium?: boolean;
};

const STOVE: Appliance[] = ['stove_electric', 'stove_gas'];
const OVEN: Appliance[] = ['oven', 'airfryer'];
const MAIN: MealSlot[] = ['lunch', 'dinner'];
/** A grill pan on the stove, an outdoor or electric grill, or an air fryer. */
const GRILLED: Appliance[] = ['stove_electric', 'stove_gas', 'airfryer', 'grill'];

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
    ingredients: [{ item: 'yogurt', qty: 0.3 }, { item: 'bananas', qty: 0.15 }],
    steps: ['Slice the banana into a bowl.', 'Add the yogurt. A little honey or cinnamon is nice if you have it.'],
  },
  {
    id: 'izvara_apple', en: 'Cottage cheese with apple', bg: 'Извара с ябълка', slots: ['breakfast'], minutes: 5,
    ingredients: [{ item: 'cottage_cheese', qty: 0.2 }, { item: 'apples', qty: 0.15 }],
    steps: ['Grate or dice the apple.', 'Mix it into the cottage cheese. Add cinnamon if you like.'],
  },
  {
    id: 'sirene_toast', en: 'Bread with sirene and tomato', bg: 'Филия със сирене и домат', slots: ['breakfast'], minutes: 5,
    ingredients: [{ item: 'bread', qty: 0.08 }, { item: 'white_cheese', qty: 0.05 }, { item: 'tomatoes', qty: 0.1 }, { item: 'cucumbers', qty: 0.08, optional: true }],
    steps: ['Slice the bread, cheese, tomato and cucumber.', 'Layer the cheese on the bread and serve the vegetables on the side.'],
  },
  {
    id: 'veg_omelette', en: 'Vegetable omelette', bg: 'Омлет със зеленчуци', slots: ['breakfast'], minutes: 15, needs: [...STOVE, 'multicooker'],
    ingredients: [{ item: 'eggs', qty: 3 }, { item: 'tomatoes', qty: 0.08 }, { item: 'mushrooms', qty: 0.05, optional: true }, { item: 'white_cheese', qty: 0.03, optional: true }, { item: 'oil', qty: 0.01 }],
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
    ingredients: [{ item: 'bread', qty: 0.12 }, { item: 'tomatoes', qty: 0.12 }, { item: 'olive_oil', qty: 0.01, optional: true }, { item: 'cucumbers', qty: 0.08, optional: true }],
    steps: ['Toast the bread if you can.', 'Rub or top it with ripe tomato, drizzle with olive oil and add salt.'],
  },
  {
    id: 'fruit_bowl', en: 'Fruit bowl with yogurt', bg: 'Плодова купа с кисело мляко', slots: ['breakfast', 'snack'], minutes: 5,
    ingredients: [{ item: 'apples', qty: 0.15 }, { item: 'bananas', qty: 0.15 }, { item: 'yogurt', qty: 0.15 }, { item: 'oranges', qty: 0.12, optional: true }],
    steps: ['Chop the fruit into a bowl.', 'Squeeze a little orange or lemon juice over it so the apple stays fresh.', 'Spoon the yogurt on top.'],
  },
  {
    id: 'milk_bread', en: 'Milk with buttered bread', bg: 'Мляко с филийка с масло', slots: ['breakfast'], minutes: 3,
    ingredients: [{ item: 'milk', qty: 0.25 }, { item: 'bread', qty: 0.08 }, { item: 'butter', qty: 0.01 }],
    steps: ['Spread butter on the bread.', 'Serve with a glass of milk, warm or cold.'],
  },
  {
    id: 'banitsa', en: 'Banitsa with sirene', bg: 'Баница със сирене', slots: ['breakfast'], minutes: 60, needs: OVEN,
    ingredients: [{ item: 'filo', qty: 0.07 }, { item: 'white_cheese', qty: 0.06 }, { item: 'eggs', qty: 1 }, { item: 'yogurt', qty: 0.06 }, { item: 'oil', qty: 0.015 }],
    steps: ['Whisk the eggs with the yogurt and crumble in the cheese.', 'Brush a baking dish with oil. Lay two sheets of filo, drizzle with oil and spread some filling; repeat until everything is used.', 'Pour the last of the filling on top and bake at 190°C for 35–40 minutes until golden.', 'Let it rest 10 minutes. It keeps well for tomorrow’s breakfast.'],
  },
  {
    id: 'palachinki', en: 'Pancakes (palachinki)', bg: 'Палачинки', slots: ['breakfast', 'snack'], minutes: 25, needs: STOVE,
    ingredients: [{ item: 'flour', qty: 0.05 }, { item: 'milk', qty: 0.12 }, { item: 'eggs', qty: 0.5 }, { item: 'oil', qty: 0.005 }, { item: 'bananas', qty: 0.06, optional: true }, { item: 'cottage_cheese', qty: 0.04, optional: true }],
    steps: ['Whisk the eggs, milk, flour and a pinch of salt into a thin batter.', 'Heat a lightly oiled pan and pour in a thin layer, tilting to spread it.', 'Cook about a minute per side.', 'Fill with sliced banana, cottage cheese or anything sweet you have.'],
  },
  {
    id: 'mekitsi', en: 'Mekitsi', bg: 'Мекици', slots: ['breakfast'], minutes: 30, needs: STOVE,
    ingredients: [{ item: 'flour', qty: 0.08 }, { item: 'yogurt', qty: 0.07 }, { item: 'eggs', qty: 0.5 }, { item: 'oil', qty: 0.03 }, { item: 'white_cheese', qty: 0.03, optional: true }],
    steps: ['Mix the yogurt with a pinch of baking soda, then the egg, salt and flour into a soft, sticky dough.', 'Heat the oil in a deep pan.', 'With oiled hands stretch pieces of dough flat and fry them until golden on both sides.', 'Drain on paper and serve with crumbled sirene or jam.'],
  },
  {
    id: 'french_toast', en: 'Eggy bread (parzheni filiyki)', bg: 'Пържени филийки', slots: ['breakfast'], minutes: 15, needs: STOVE,
    ingredients: [{ item: 'bread', qty: 0.08 }, { item: 'eggs', qty: 1 }, { item: 'milk', qty: 0.05 }, { item: 'oil', qty: 0.01 }, { item: 'white_cheese', qty: 0.03, optional: true }],
    steps: ['Whisk the egg with the milk and a pinch of salt.', 'Dip the slices of bread on both sides.', 'Fry in a little oil until golden, about 2 minutes per side.', 'Serve with sirene, or sweet with a little honey.'],
  },
  {
    id: 'popara', en: 'Popara', bg: 'Попара', slots: ['breakfast'], minutes: 10, needs: [...BOIL, 'microwave'],
    ingredients: [{ item: 'bread', qty: 0.08 }, { item: 'milk', qty: 0.2 }, { item: 'white_cheese', qty: 0.04 }, { item: 'butter', qty: 0.01, optional: true }],
    steps: ['Heat the milk until hot but not boiling.', 'Tear the bread into a bowl and crumble the sirene over it.', 'Pour the hot milk over, add the butter and let it soak for a minute.'],
  },
  {
    id: 'eggs_panagyurski', en: 'Panagyurishte-style eggs', bg: 'Яйца по панагюрски', slots: ['breakfast', 'lunch'], minutes: 15, needs: BOIL,
    ingredients: [{ item: 'eggs', qty: 3 }, { item: 'yogurt', qty: 0.2 }, { item: 'garlic', qty: 0.004 }, { item: 'butter', qty: 0.01, optional: true }, { item: 'bread', qty: 0.06, optional: true }],
    steps: ['Mix the yogurt with crushed garlic and salt and spread it in a plate.', 'Poach the eggs in barely simmering water with a splash of vinegar, 3–4 minutes.', 'Lay the eggs on the yogurt.', 'Melt the butter with paprika, pour over and serve with bread.'],
  },
  {
    id: 'lyutenitsa_toast', en: 'Bread with lyutenitsa and sirene', bg: 'Филия с лютеница и сирене', slots: ['breakfast', 'snack'], minutes: 3,
    ingredients: [{ item: 'bread', qty: 0.06 }, { item: 'lyutenitsa', qty: 0.04 }, { item: 'white_cheese', qty: 0.03 }],
    steps: ['Spread the lyutenitsa on the bread.', 'Crumble the sirene on top.'],
  },
  {
    id: 'apple_banitsa', en: 'Apple banitsa', bg: 'Ябълкова баница', slots: ['breakfast', 'snack'], minutes: 50, needs: OVEN,
    ingredients: [{ item: 'filo', qty: 0.05 }, { item: 'apples', qty: 0.15 }, { item: 'oil', qty: 0.01 }, { item: 'butter', qty: 0.01, optional: true }],
    steps: ['Grate the apples and mix with cinnamon (and a little sugar if you like).', 'Spread filling on each sheet of filo, roll it up and coil the rolls in an oiled dish.', 'Brush with oil or melted butter and bake at 180°C for 30 minutes.'],
  },

  {
    id: 'omelette_kashkaval', en: 'Omelette with kashkaval', bg: 'Омлет с кашкавал', slots: ['breakfast'], minutes: 10, needs: [...STOVE, 'multicooker'],
    ingredients: [{ item: 'eggs', qty: 3 }, { item: 'kashkaval', qty: 0.04 }, { item: 'butter', qty: 0.01 }, { item: 'tomatoes', qty: 0.08, optional: true }],
    steps: ['Whisk the eggs with a pinch of salt.', 'Melt the butter in a pan over medium heat and pour in the eggs.', 'When the bottom has set, grate the kashkaval over one half and fold the omelette.', 'Cook one more minute and serve with sliced tomato.'],
  },
  {
    id: 'banana_pancakes', en: 'Banana pancakes', bg: 'Бананови палачинки', slots: ['breakfast'], minutes: 15, needs: STOVE,
    ingredients: [{ item: 'bananas', qty: 0.15 }, { item: 'eggs', qty: 2 }, { item: 'flour', qty: 0.03 }, { item: 'oil', qty: 0.005 }, { item: 'yogurt', qty: 0.08, optional: true }],
    steps: ['Mash the banana with a fork and whisk in the eggs and flour.', 'Heat a drop of oil in a pan over medium heat.', 'Spoon in small pancakes and cook about 2 minutes per side.', 'Serve with a spoon of yogurt.'],
  },
  {
    id: 'chicken_omelette', en: 'Omelette with chicken', bg: 'Омлет с пилешко', slots: ['breakfast'], minutes: 15, needs: [...STOVE, 'multicooker'],
    ingredients: [{ item: 'eggs', qty: 3 }, { item: 'chicken_breast', qty: 0.07 }, { item: 'tomatoes', qty: 0.08, optional: true }, { item: 'white_cheese', qty: 0.03, optional: true }, { item: 'oil', qty: 0.005 }],
    steps: ['Dice the chicken and fry it in a little oil, 5 minutes.', 'Beat the eggs with salt and pour over the chicken.', 'Add diced tomato and crumbled sirene and cook on low heat with a lid until set.'],
  },
  {
    id: 'protein_pancakes', en: 'Cottage cheese protein pancakes', bg: 'Протеинови палачинки с извара', slots: ['breakfast'], minutes: 20, needs: STOVE,
    ingredients: [{ item: 'eggs', qty: 2 }, { item: 'cottage_cheese', qty: 0.15 }, { item: 'flour', qty: 0.035 }, { item: 'oil', qty: 0.005 }, { item: 'bananas', qty: 0.1, optional: true }],
    steps: ['Mix the eggs, cottage cheese and flour into a thick batter; mash in half the banana if you like.', 'Heat a pan with a drop of oil.', 'Cook small pancakes, 2 minutes a side.', 'Serve with the rest of the banana.'],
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
    ingredients: [{ item: 'chicken_breast', qty: 0.2 }, { item: 'tomatoes', qty: 0.15 }, { item: 'cucumbers', qty: 0.15 }, { item: 'olive_oil', qty: 0.015 }, { item: 'lemons', qty: 0.02, optional: true }, { item: 'bread', qty: 0.05, optional: true }],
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
    ingredients: [{ item: 'beans', qty: 0.1 }, { item: 'onions', qty: 0.05 }, { item: 'carrots', qty: 0.05 }, { item: 'canned_tomatoes', qty: 0.05, optional: true }, { item: 'oil', qty: 0.01 }, { item: 'bread', qty: 0.05, optional: true }],
    steps: ['Soak the beans overnight, then drain.', 'Cover with fresh water and simmer for about 60 minutes until almost soft.', 'Add chopped onion, carrot, tomatoes and oil. Cook 30 minutes more.', 'Season with salt, dry mint (джоджен) and paprika.'],
  },
  {
    id: 'lentil_stew', en: 'Lentil stew', bg: 'Леща яхния', slots: MAIN, minutes: 40, needs: BOIL, batch: true,
    ingredients: [{ item: 'lentils', qty: 0.08 }, { item: 'onions', qty: 0.05 }, { item: 'carrots', qty: 0.06 }, { item: 'canned_tomatoes', qty: 0.06, optional: true }, { item: 'oil', qty: 0.01 }],
    steps: ['Soften the chopped onion and carrot in the oil.', 'Add the rinsed lentils, tomatoes and three times their volume of water.', 'Simmer 30 minutes, season with salt, paprika and savory.'],
  },
  {
    id: 'bean_salad', en: 'Quick bean salad', bg: 'Бърза салата с боб', slots: MAIN, minutes: 10,
    ingredients: [{ item: 'canned_beans', qty: 0.3 }, { item: 'tomatoes', qty: 0.1 }, { item: 'onions', qty: 0.03, optional: true }, { item: 'olive_oil', qty: 0.015 }, { item: 'bread', qty: 0.05, optional: true }],
    steps: ['Drain and rinse the beans.', 'Mix with chopped tomato and thinly sliced onion.', 'Dress with olive oil, vinegar or lemon, and salt.'],
  },
  {
    id: 'potato_stew', en: 'Potato stew (yahniya)', bg: 'Картофена яхния', slots: MAIN, minutes: 45, needs: BOIL, batch: true,
    ingredients: [{ item: 'potatoes', qty: 0.3 }, { item: 'onions', qty: 0.05 }, { item: 'carrots', qty: 0.05 }, { item: 'canned_tomatoes', qty: 0.08 }, { item: 'oil', qty: 0.015 }],
    steps: ['Soften the onion and carrot in the oil with paprika.', 'Add diced potatoes, tomatoes and water to just cover.', 'Simmer 30 minutes until the potatoes are soft. Season with salt and parsley.'],
  },
  {
    id: 'mushroom_rice', en: 'Mushroom rice', bg: 'Ориз с гъби', slots: MAIN, minutes: 35, needs: BOIL, batch: true,
    ingredients: [{ item: 'rice', qty: 0.09 }, { item: 'mushrooms', qty: 0.12 }, { item: 'onions', qty: 0.04 }, { item: 'carrots', qty: 0.04, optional: true }, { item: 'oil', qty: 0.015 }],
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
    ingredients: [{ item: 'eggs', qty: 3 }, { item: 'tomatoes', qty: 0.15 }, { item: 'white_cheese', qty: 0.05 }, { item: 'onions', qty: 0.03, optional: true }, { item: 'oil', qty: 0.01 }, { item: 'bread', qty: 0.05, optional: true }],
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
    ingredients: [{ item: 'cabbage', qty: 0.3 }, { item: 'rice', qty: 0.07 }, { item: 'onions', qty: 0.03, optional: true }, { item: 'canned_tomatoes', qty: 0.05, optional: true }, { item: 'oil', qty: 0.015 }],
    steps: ['Soften the onion and shredded cabbage in the oil for 10 minutes.', 'Add the rice, tomatoes, paprika, salt and a cup of water.', 'Cook covered for 25 minutes (or bake at 180°C) until the rice is soft.'],
  },
  {
    id: 'tarator', en: 'Tarator with bread', bg: 'Таратор с хляб', slots: ['lunch'], minutes: 10,
    ingredients: [{ item: 'yogurt', qty: 0.25 }, { item: 'cucumbers', qty: 0.2 }, { item: 'oil', qty: 0.01 }, { item: 'bread', qty: 0.1 }],
    steps: ['Finely dice or grate the cucumber.', 'Whisk the yogurt with cold water until runny, add the cucumber, salt, dill and a drop of oil.', 'Chill and serve with bread.'],
  },
  {
    id: 'sirene_shopski', en: 'Shopski-style baked sirene', bg: 'Сирене по шопски', slots: MAIN, minutes: 30, needs: OVEN,
    ingredients: [{ item: 'white_cheese', qty: 0.12 }, { item: 'tomatoes', qty: 0.15 }, { item: 'eggs', qty: 1 }, { item: 'butter', qty: 0.01, optional: true }, { item: 'bread', qty: 0.05, optional: true }],
    steps: ['Put the cheese in a small ovenproof dish (гювече) with sliced tomato on top.', 'Add a knob of butter and bake at 200°C for 15 minutes.', 'Crack an egg on top and bake 5 minutes more.', 'Serve hot with bread.'],
  },
  {
    id: 'pea_stew', en: 'Pea stew with chicken', bg: 'Грах яхния с пиле', slots: MAIN, minutes: 45, needs: BOIL, batch: true,
    ingredients: [{ item: 'chicken_legs', qty: 0.2 }, { item: 'peas', qty: 0.15 }, { item: 'carrots', qty: 0.05 }, { item: 'onions', qty: 0.03, optional: true }, { item: 'canned_tomatoes', qty: 0.05, optional: true }, { item: 'oil', qty: 0.01 }],
    steps: ['Brown the chicken in the oil, add the chopped onion and carrot for 5 minutes.', 'Add paprika, the tomatoes and a cup of water; simmer 25 minutes.', 'Stir in the drained peas and cook 10 minutes more. Finish with dill.'],
  },
  {
    id: 'chicken_soup', en: 'Chicken soup', bg: 'Пилешка супа', slots: MAIN, minutes: 50, needs: BOIL, batch: true,
    ingredients: [{ item: 'chicken_legs', qty: 0.2 }, { item: 'carrots', qty: 0.05 }, { item: 'potatoes', qty: 0.15 }, { item: 'onions', qty: 0.03, optional: true }, { item: 'pasta', qty: 0.02, optional: true }, { item: 'eggs', qty: 0.5, optional: true }, { item: 'yogurt', qty: 0.05, optional: true }, { item: 'lemons', qty: 0.01, optional: true }],
    steps: ['Simmer the chicken in salted water for 30 minutes, then take it out and pull the meat off the bones.', 'Add the diced carrot, potato and onion (and a handful of small pasta) and cook 15 minutes.', 'Return the meat. Whisk the egg with the yogurt, temper it with a ladle of broth and stir it in off the heat.', 'Add a squeeze of lemon and parsley.'],
  },
  {
    id: 'guvech', en: 'Pork guvech', bg: 'Гювеч със свинско', slots: MAIN, minutes: 80, needs: OVEN, batch: true,
    ingredients: [{ item: 'pork', qty: 0.12 }, { item: 'potatoes', qty: 0.2 }, { item: 'carrots', qty: 0.05 }, { item: 'canned_tomatoes', qty: 0.08 }, { item: 'onions', qty: 0.04, optional: true }, { item: 'peas', qty: 0.05, optional: true }, { item: 'oil', qty: 0.01 }],
    steps: ['Cut the pork, potatoes, carrot and onion into chunks.', 'Mix everything in a deep dish with the tomatoes, oil, paprika, savory, salt and a cup of water.', 'Cover and bake at 190°C for 50 minutes, add the peas, then bake 15 minutes uncovered.'],
  },
  {
    id: 'sarmi', en: 'Cabbage rolls with mince', bg: 'Зелеви сарми с кайма', slots: MAIN, minutes: 90, needs: [...BOIL, 'oven'], batch: true,
    ingredients: [{ item: 'cabbage', qty: 0.25 }, { item: 'mince', qty: 0.1 }, { item: 'rice', qty: 0.04 }, { item: 'onions', qty: 0.03, optional: true }, { item: 'oil', qty: 0.01 }, { item: 'yogurt', qty: 0.05, optional: true }],
    steps: ['Blanch the cabbage leaves in boiling water for 2–3 minutes until soft.', 'Fry the onion and mince, add the rice, paprika, salt and a little water; cook 5 minutes.', 'Wrap a spoonful of filling in each leaf and pack the rolls tightly in a pot.', 'Cover with water and cook gently for 50 minutes (or bake at 180°C). Serve with yogurt.'],
  },
  {
    id: 'plakia', en: 'Fish plakia', bg: 'Рибна плакия', slots: MAIN, minutes: 50, needs: OVEN, batch: true,
    ingredients: [{ item: 'mackerel', qty: 0.2 }, { item: 'onions', qty: 0.06 }, { item: 'carrots', qty: 0.05 }, { item: 'canned_tomatoes', qty: 0.08 }, { item: 'oil', qty: 0.015 }, { item: 'lemons', qty: 0.01, optional: true }],
    steps: ['Thaw the fish and cut it into portions.', 'Soften the sliced onion and carrot in the oil, add the tomatoes, paprika, bay leaf and salt.', 'Spread the vegetables in a dish, lay the fish on top with lemon slices and bake at 190°C for 25 minutes.'],
  },
  {
    id: 'pork_rice', en: 'Pork with rice', bg: 'Свинско с ориз', slots: MAIN, minutes: 60, needs: BOIL, batch: true,
    ingredients: [{ item: 'pork', qty: 0.15 }, { item: 'rice', qty: 0.08 }, { item: 'onions', qty: 0.03, optional: true }, { item: 'carrots', qty: 0.04, optional: true }, { item: 'oil', qty: 0.01 }],
    steps: ['Brown the diced pork in the oil with the onion and carrot.', 'Add paprika, salt and two cups of water and simmer 25 minutes.', 'Add the rice and cook covered for 20 minutes until soft.'],
  },
  {
    id: 'potato_gratin', en: 'Potato gratin with kashkaval', bg: 'Картофи огретен', slots: MAIN, minutes: 50, needs: OVEN,
    ingredients: [{ item: 'potatoes', qty: 0.3 }, { item: 'milk', qty: 0.1 }, { item: 'kashkaval', qty: 0.05 }, { item: 'butter', qty: 0.01 }, { item: 'garlic', qty: 0.003, optional: true }],
    steps: ['Slice the potatoes thinly and layer them in a buttered dish with salt, pepper and garlic.', 'Pour over the milk, cover and bake at 190°C for 30 minutes.', 'Top with grated kashkaval and bake 10 minutes more until golden.'],
  },
  {
    id: 'pasta_mushrooms', en: 'Pasta with mushrooms and kashkaval', bg: 'Паста с гъби и кашкавал', slots: MAIN, minutes: 25, needs: BOIL,
    ingredients: [{ item: 'pasta', qty: 0.1 }, { item: 'mushrooms', qty: 0.12 }, { item: 'kashkaval', qty: 0.04 }, { item: 'garlic', qty: 0.003, optional: true }, { item: 'oil', qty: 0.01 }],
    steps: ['Cook the pasta in salted water.', 'Fry the sliced mushrooms and garlic in the oil for 8 minutes.', 'Toss with the pasta and a splash of the cooking water, then grate kashkaval over the top.'],
  },
  {
    id: 'kavarma', en: 'Pork kavarma', bg: 'Свинска кавърма', slots: MAIN, minutes: 50, needs: COOK,
    ingredients: [{ item: 'pork', qty: 0.15 }, { item: 'onions', qty: 0.08 }, { item: 'canned_tomatoes', qty: 0.05 }, { item: 'mushrooms', qty: 0.06, optional: true }, { item: 'eggs', qty: 1, optional: true }, { item: 'oil', qty: 0.015 }],
    steps: ['Cut the pork into small pieces and fry it in the oil until browned.', 'Add the sliced onion and mushrooms and cook until soft.', 'Add the tomatoes, paprika and a little water and simmer 20 minutes.', 'For an oven finish, crack an egg on top and bake 5 minutes.'],
  },
  {
    id: 'trout_garlic', en: 'Trout with lemon and garlic', bg: 'Пъстърва с лимон и чесън', slots: MAIN, minutes: 35, needs: OVEN, premium: true,
    ingredients: [{ item: 'trout', qty: 0.3 }, { item: 'potatoes', qty: 0.25 }, { item: 'lemons', qty: 0.04 }, { item: 'garlic', qty: 0.005 }, { item: 'oil', qty: 0.015 }, { item: 'olive_oil', qty: 0.01, optional: true }],
    steps: ['Cut the potatoes into wedges, toss with oil and salt and start them at 200°C for 15 minutes.', 'Fill the fish with lemon slices, crushed garlic and parsley; season inside and out.', 'Lay the fish on the potatoes and bake 20 minutes more (air fryer: 190°C, 12–15 minutes).', 'Drizzle with olive oil and lemon.'],
  },
  {
    id: 'pork_fillet_mushroom', en: 'Pork tenderloin with mushroom sauce', bg: 'Свинско филе с гъбен сос', slots: MAIN, minutes: 35, needs: COOK, premium: true,
    ingredients: [{ item: 'pork_fillet', qty: 0.18 }, { item: 'mushrooms', qty: 0.1 }, { item: 'milk', qty: 0.08 }, { item: 'potatoes', qty: 0.2 }, { item: 'butter', qty: 0.01 }, { item: 'flour', qty: 0.01, optional: true }, { item: 'garlic', qty: 0.003, optional: true }],
    steps: ['Boil the potatoes and mash them with half the butter.', 'Slice the pork into medallions, season and sear 3 minutes per side; set aside.', 'In the same pan melt the rest of the butter, fry the mushrooms and garlic, dust with the flour and stir in the milk.', 'Simmer the sauce until thick, return the pork for 2 minutes and serve over the mash.'],
  },
  {
    id: 'pork_fillet_roast', en: 'Roast pork with garlic potatoes', bg: 'Печено свинско филе с картофи', slots: MAIN, minutes: 70, needs: ROAST, premium: true,
    ingredients: [{ item: 'pork_fillet', qty: 0.2 }, { item: 'potatoes', qty: 0.3 }, { item: 'garlic', qty: 0.006 }, { item: 'onions', qty: 0.04, optional: true }, { item: 'oil', qty: 0.015 }],
    steps: ['Rub the pork with oil, crushed garlic, salt, pepper and savory.', 'Put it in a dish on potato chunks and onion with half a cup of water.', 'Roast covered at 190°C for 40 minutes, then uncovered for 20 until golden.', 'Rest 10 minutes, then slice.'],
  },
  {
    id: 'chicken_mushroom_bake', en: 'Chicken with mushrooms and kashkaval', bg: 'Пиле с гъби и кашкавал на фурна', slots: MAIN, minutes: 45, needs: OVEN, premium: true,
    ingredients: [{ item: 'chicken_breast', qty: 0.18 }, { item: 'mushrooms', qty: 0.1 }, { item: 'kashkaval', qty: 0.05 }, { item: 'potatoes', qty: 0.2 }, { item: 'oil', qty: 0.01 }, { item: 'milk', qty: 0.05, optional: true }],
    steps: ['Slice the potatoes thinly into an oiled dish, season and bake at 200°C for 15 minutes.', 'Lay seasoned chicken fillets on top, cover with the sliced mushrooms and a splash of milk.', 'Bake 20 minutes, top with grated kashkaval and bake 8 minutes more.'],
  },
  {
    id: 'stuffed_chicken', en: 'Chicken stuffed with rice and mushrooms', bg: 'Пълнено пиле с ориз и гъби', slots: MAIN, minutes: 110, needs: ROAST, premium: true, batch: true,
    ingredients: [{ item: 'whole_chicken', qty: 0.4 }, { item: 'rice', qty: 0.05 }, { item: 'mushrooms', qty: 0.06 }, { item: 'butter', qty: 0.01 }, { item: 'onions', qty: 0.03, optional: true }, { item: 'oil', qty: 0.01 }],
    steps: ['Fry the onion and mushrooms in the butter, add the rinsed rice, salt and pepper.', 'Fill the chicken with the mixture and tie or pin it closed.', 'Rub with oil and paprika and roast at 190°C for about 90 minutes with a cup of water in the dish.', 'Rest 10 minutes before carving.'],
  },
  {
    id: 'beef_stew', en: 'Beef stew with potatoes', bg: 'Телешко с картофи', slots: MAIN, minutes: 120, needs: [...BOIL, 'oven'], premium: true, batch: true,
    ingredients: [{ item: 'beef', qty: 0.18 }, { item: 'potatoes', qty: 0.25 }, { item: 'carrots', qty: 0.06 }, { item: 'onions', qty: 0.05 }, { item: 'canned_tomatoes', qty: 0.05, optional: true }, { item: 'oil', qty: 0.01 }],
    steps: ['Cut the beef into chunks and brown it well in the oil.', 'Add the onion and carrot, paprika, bay leaf and water to cover; simmer gently for 70 minutes.', 'Add the potatoes and tomatoes and cook 25 minutes more until everything is tender.'],
  },
  {
    id: 'beef_mushrooms', en: 'Beef with mushrooms and rice', bg: 'Телешко с гъби и ориз', slots: MAIN, minutes: 100, needs: BOIL, premium: true,
    ingredients: [{ item: 'beef', qty: 0.18 }, { item: 'mushrooms', qty: 0.12 }, { item: 'rice', qty: 0.07 }, { item: 'onions', qty: 0.05 }, { item: 'oil', qty: 0.01 }],
    steps: ['Brown the beef chunks in the oil, add the onion and a cup of water and simmer 60 minutes.', 'Add the sliced mushrooms and cook 20 minutes more, seasoning with pepper and thyme.', 'Cook the rice and serve the beef over it.'],
  },

  {
    id: 'potato_pancakes', en: 'Potato patties with yogurt', bg: 'Картофени кюфтета с кисело мляко', slots: MAIN, minutes: 35, needs: STOVE,
    ingredients: [{ item: 'potatoes', qty: 0.3 }, { item: 'eggs', qty: 1 }, { item: 'flour', qty: 0.03 }, { item: 'white_cheese', qty: 0.04 }, { item: 'oil', qty: 0.02 }, { item: 'yogurt', qty: 0.1, optional: true }],
    steps: ['Boil the potatoes until soft, drain and mash them.', 'Mix in the egg, flour, crumbled sirene, salt and pepper; shape into flat patties.', 'Fry in the oil about 3 minutes per side until golden.', 'Serve with yogurt.'],
  },
  {
    id: 'chicken_yogurt', en: 'Chicken baked in yogurt and garlic', bg: 'Пиле с кисело мляко и чесън на фурна', slots: MAIN, minutes: 55, needs: ROAST,
    ingredients: [{ item: 'chicken_legs', qty: 0.3 }, { item: 'yogurt', qty: 0.1 }, { item: 'garlic', qty: 0.005 }, { item: 'potatoes', qty: 0.25 }, { item: 'oil', qty: 0.01 }],
    steps: ['Mix the yogurt with crushed garlic, paprika, salt and pepper.', 'Coat the chicken in it and leave for 10 minutes while you cut the potatoes into wedges.', 'Put everything in a dish, drizzle with oil and bake at 200 °C for 40–45 minutes until golden.'],
  },
  {
    id: 'beans_oven', en: 'Oven-baked beans', bg: 'Боб на фурна', slots: MAIN, minutes: 100, needs: ['oven'], batch: true,
    ingredients: [{ item: 'beans', qty: 0.1 }, { item: 'onions', qty: 0.06 }, { item: 'carrots', qty: 0.05 }, { item: 'canned_tomatoes', qty: 0.08 }, { item: 'lyutenitsa', qty: 0.03, optional: true }, { item: 'oil', qty: 0.02 }],
    steps: ['Soak the beans overnight, then boil them in fresh water for about 50 minutes until soft.', 'Fry the chopped onion and carrot in the oil, add paprika, the tomatoes and lyutenitsa.', 'Mix with the beans and a little of their water in an oven dish.', 'Bake at 200 °C for 30 minutes until the top caramelises.'],
  },
  {
    id: 'meatballs_tomato', en: 'Meatballs in tomato sauce with rice', bg: 'Кюфтета в доматен сос с ориз', slots: MAIN, minutes: 45, needs: BOIL, batch: true,
    ingredients: [{ item: 'mince', qty: 0.15 }, { item: 'canned_tomatoes', qty: 0.12 }, { item: 'rice', qty: 0.07 }, { item: 'onions', qty: 0.03 }, { item: 'oil', qty: 0.01 }, { item: 'eggs', qty: 0.5, optional: true }],
    steps: ['Mix the mince with grated onion, the egg, salt, pepper and cumin; shape small meatballs.', 'Brown them in the oil, then add the tomatoes and a glass of water and simmer 20 minutes.', 'Boil the rice meanwhile and serve the meatballs and sauce over it.'],
  },
  {
    id: 'chicken_cabbage', en: 'Chicken with cabbage', bg: 'Пиле със зеле', slots: MAIN, minutes: 70, needs: [...BOIL, 'oven'], batch: true,
    ingredients: [{ item: 'chicken_legs', qty: 0.25 }, { item: 'cabbage', qty: 0.3 }, { item: 'onions', qty: 0.04 }, { item: 'canned_tomatoes', qty: 0.05, optional: true }, { item: 'oil', qty: 0.015 }],
    steps: ['Brown the chicken pieces in the oil and take them out.', 'Soften the chopped onion and shredded cabbage in the same pot with paprika and salt.', 'Put the chicken back on top, add the tomatoes and a little water and cook covered 45 minutes (or bake at 190 °C).'],
  },
  {
    id: 'pork_skewers', en: 'Pork skewers with potatoes', bg: 'Свински шишчета с картофи', slots: MAIN, minutes: 50, needs: ['oven', 'airfryer', 'grill'],
    ingredients: [{ item: 'pork', qty: 0.18 }, { item: 'onions', qty: 0.05 }, { item: 'potatoes', qty: 0.25 }, { item: 'oil', qty: 0.015 }, { item: 'tomatoes', qty: 0.1, optional: true }],
    steps: ['Cut the pork into cubes and the onion into pieces; season with salt, pepper and savory.', 'Thread onto skewers, alternating meat and onion.', 'Cook in the oven, air fryer or grill with the potato wedges, turning once, 30–35 minutes.', 'Serve with a tomato salad.'],
  },
  {
    id: 'fish_rice', en: 'Fish with rice and vegetables', bg: 'Риба с ориз и зеленчуци', slots: MAIN, minutes: 40, needs: COOK,
    ingredients: [{ item: 'mackerel', qty: 0.2 }, { item: 'rice', qty: 0.07 }, { item: 'onions', qty: 0.04 }, { item: 'carrots', qty: 0.05 }, { item: 'oil', qty: 0.015 }, { item: 'lemons', qty: 0.02, optional: true }],
    steps: ['Thaw the fish, season it with salt and lemon.', 'Soften the onion and carrot in the oil, stir in the rice and add twice its volume of water.', 'Lay the fish on top, cover and cook on low heat 20 minutes until the rice is done.'],
  },
  {
    id: 'makaroni_furna', en: 'Baked macaroni with sirene', bg: 'Макарони на фурна със сирене', slots: MAIN, minutes: 45, needs: ['oven'], batch: true,
    ingredients: [{ item: 'pasta', qty: 0.1 }, { item: 'white_cheese', qty: 0.06 }, { item: 'eggs', qty: 1 }, { item: 'milk', qty: 0.1 }, { item: 'butter', qty: 0.01 }],
    steps: ['Boil the macaroni 2 minutes less than the packet says and drain.', 'Mix with the crumbled sirene and butter and spread in an oven dish.', 'Whisk the eggs with the milk and pour over.', 'Bake at 200 °C for 25 minutes until golden on top.'],
  },
  {
    id: 'beef_goulash', en: 'Beef goulash', bg: 'Телешки гулаш', slots: MAIN, minutes: 110, needs: BOIL, premium: true, batch: true,
    ingredients: [{ item: 'beef', qty: 0.2 }, { item: 'onions', qty: 0.08 }, { item: 'potatoes', qty: 0.2 }, { item: 'canned_tomatoes', qty: 0.08 }, { item: 'garlic', qty: 0.004 }, { item: 'oil', qty: 0.015 }],
    steps: ['Cut the beef into cubes and brown it in the oil in batches.', 'Add plenty of sliced onion and cook until golden, then the garlic and a generous spoon of paprika.', 'Add the tomatoes and water to cover and simmer gently for 70 minutes.', 'Add the potato cubes and cook 25 minutes more, until the sauce is thick.'],
  },
  {
    id: 'pork_fillet_kashkaval', en: 'Pork tenderloin with mushrooms and kashkaval', bg: 'Свинско филе с гъби и кашкавал', slots: MAIN, minutes: 45, needs: ['oven', 'airfryer'], premium: true,
    ingredients: [{ item: 'pork_fillet', qty: 0.18 }, { item: 'mushrooms', qty: 0.08 }, { item: 'kashkaval', qty: 0.04 }, { item: 'potatoes', qty: 0.25 }, { item: 'butter', qty: 0.01 }, { item: 'oil', qty: 0.01 }],
    steps: ['Cut the tenderloin into thick medallions, season and sear 2 minutes per side.', 'Soften the sliced mushrooms in the butter.', 'Put the medallions in a dish, top with the mushrooms and grated kashkaval, with potato wedges around them.', 'Bake at 200 °C for 25 minutes.'],
  },
  {
    id: 'chicken_rolls', en: 'Chicken rolls with kashkaval', bg: 'Пилешки рулца с кашкавал', slots: MAIN, minutes: 40, needs: ['oven', 'airfryer'], premium: true,
    ingredients: [{ item: 'chicken_breast', qty: 0.2 }, { item: 'kashkaval', qty: 0.04 }, { item: 'mushrooms', qty: 0.05, optional: true }, { item: 'rice', qty: 0.07 }, { item: 'butter', qty: 0.01 }, { item: 'oil', qty: 0.01 }],
    steps: ['Cut the breast into thin slices and flatten them; season with salt, pepper and paprika.', 'Put a strip of kashkaval (and chopped mushrooms) on each and roll up; fix with a toothpick.', 'Brush with oil and bake at 200 °C for 25 minutes.', 'Serve with rice tossed in the butter.'],
  },
  {
    id: 'trout_butter', en: 'Pan-fried fish in butter and lemon', bg: 'Риба в масло с лимон', slots: MAIN, minutes: 25, needs: STOVE, premium: true,
    ingredients: [{ item: 'trout', qty: 0.3 }, { item: 'butter', qty: 0.02 }, { item: 'lemons', qty: 0.04 }, { item: 'garlic', qty: 0.004 }, { item: 'potatoes', qty: 0.25 }],
    steps: ['Boil the potatoes in salted water.', 'Pat the fish dry, season and fry in half the butter, skin side first, 4 minutes per side.', 'Add the rest of the butter, crushed garlic and lemon juice and spoon it over the fish for a minute.', 'Serve with the potatoes and the butter sauce.'],
  },
  // ---------- restaurant and grill classics, high-protein plates ----------
  {
    id: 'chicken_steak_salad', en: 'Grilled chicken steak with salad', bg: 'Пилешка пържола на скара със салата', slots: MAIN, minutes: 25, needs: GRILLED,
    ingredients: [{ item: 'chicken_breast', qty: 0.22 }, { item: 'tomatoes', qty: 0.15 }, { item: 'cucumbers', qty: 0.12 }, { item: 'olive_oil', qty: 0.015 }, { item: 'bread', qty: 0.08 }, { item: 'lemons', qty: 0.02, optional: true }],
    steps: ['Flatten the chicken breast a little and season with salt, pepper and a drop of oil.', 'Cook in a hot grill pan, grill or air fryer, 5–6 minutes a side, until no longer pink inside.', 'Rest 3 minutes, then slice.', 'Serve with a tomato and cucumber salad dressed with olive oil and lemon, and bread.'],
  },
  {
    id: 'kyufte_shopska', en: 'Grilled kyufte with shopska salad', bg: 'Кюфтета на скара с шопска салата', slots: MAIN, minutes: 30, needs: GRILLED,
    ingredients: [{ item: 'mince', qty: 0.18 }, { item: 'onions', qty: 0.03 }, { item: 'tomatoes', qty: 0.15 }, { item: 'cucumbers', qty: 0.1 }, { item: 'white_cheese', qty: 0.04 }, { item: 'bread', qty: 0.06 }, { item: 'oil', qty: 0.01, optional: true }],
    steps: ['Mix the mince with finely grated onion, salt, pepper, cumin and savory; knead well and chill 10 minutes if you can.', 'Shape into flat oval kyufteta.', 'Grill in a hot grill pan, grill or air fryer, 4–5 minutes a side.', 'Serve with a salad of tomato, cucumber and onion topped with grated sirene, and bread.'],
  },
  {
    id: 'pork_steak', en: 'Pork neck steak with potatoes', bg: 'Свинска пържола с картофи', slots: MAIN, minutes: 40, needs: GRILLED,
    ingredients: [{ item: 'pork', qty: 0.2 }, { item: 'potatoes', qty: 0.25 }, { item: 'oil', qty: 0.015 }, { item: 'garlic', qty: 0.005, optional: true }, { item: 'tomatoes', qty: 0.1, optional: true }],
    steps: ['Season the pork with salt, pepper and a little oil; leave it while the potatoes cook.', 'Cut the potatoes into wedges, toss with oil and salt and cook in the oven or air fryer, 25–30 minutes (or fry them).', 'Cook the steak in a very hot pan or grill, 4–5 minutes a side.', 'Rub the potatoes with crushed garlic and serve with the steak and a tomato salad.'],
  },
  {
    id: 'chicken_skewers', en: 'Chicken skewers with rice', bg: 'Пилешки шишчета с ориз', slots: MAIN, minutes: 35, needs: GRILLED,
    ingredients: [{ item: 'chicken_breast', qty: 0.18 }, { item: 'onions', qty: 0.05 }, { item: 'rice', qty: 0.07 }, { item: 'oil', qty: 0.015 }, { item: 'carrots', qty: 0.04, optional: true }, { item: 'yogurt', qty: 0.05, optional: true }],
    steps: ['Cut the chicken into cubes; mix with salt, paprika, a little oil and yogurt if you have it.', 'Thread onto skewers with pieces of onion.', 'Cook the rice with grated carrot, 1 part rice to 2 parts salted water, 15–18 minutes.', 'Grill or fry the skewers, turning, 12–15 minutes, and serve on the rice.'],
  },
  {
    id: 'chicken_kavarma', en: 'Chicken kavarma', bg: 'Пилешка кавърма', slots: MAIN, minutes: 35, needs: COOK,
    ingredients: [{ item: 'chicken_breast', qty: 0.18 }, { item: 'onions', qty: 0.08 }, { item: 'mushrooms', qty: 0.06 }, { item: 'tomatoes', qty: 0.1 }, { item: 'oil', qty: 0.015 }, { item: 'bread', qty: 0.06 }, { item: 'eggs', qty: 1, optional: true }],
    steps: ['Cut the chicken into strips and fry in oil until golden.', 'Add the sliced onion and mushrooms; cook 5 minutes.', 'Add the diced tomato, salt, paprika and savory; simmer 10 minutes.', 'If you like, crack an egg on top for the last 3 minutes. Serve hot with bread.'],
  },
  {
    id: 'mixed_grill', en: 'Mixed grill with fries', bg: 'Мешана скара с картофки', slots: MAIN, minutes: 40, needs: GRILLED,
    ingredients: [{ item: 'pork', qty: 0.12 }, { item: 'mince', qty: 0.1 }, { item: 'potatoes', qty: 0.22 }, { item: 'oil', qty: 0.02 }, { item: 'onions', qty: 0.02 }, { item: 'lyutenitsa', qty: 0.03, optional: true }],
    steps: ['Season the pork with salt and pepper; mix the mince with grated onion, salt, cumin and savory and shape into kyufteta.', 'Cut the potatoes into sticks and fry or bake them with a little oil.', 'Grill the pork and the kyufteta in a hot pan or grill, 4–5 minutes a side.', 'Serve together with lyutenitsa.'],
  },
  {
    id: 'protein_bowl', en: 'Protein bowl: chicken, rice and beans', bg: 'Протеинова купа с пиле, ориз и боб', slots: MAIN, minutes: 25, needs: COOK,
    ingredients: [{ item: 'chicken_breast', qty: 0.17 }, { item: 'rice', qty: 0.06 }, { item: 'canned_beans', qty: 0.12 }, { item: 'tomatoes', qty: 0.1 }, { item: 'cucumbers', qty: 0.08 }, { item: 'olive_oil', qty: 0.01 }, { item: 'lemons', qty: 0.02, optional: true }],
    steps: ['Cook the rice in salted water, 15–18 minutes.', 'Season the chicken and cook it in a hot pan, 5–6 minutes a side; slice.', 'Rinse the beans; dice the tomato and cucumber.', 'Fill a bowl with rice, beans, vegetables and chicken; dress with olive oil and lemon.'],
  },
  {
    id: 'grilled_mackerel', en: 'Grilled mackerel with potatoes', bg: 'Скумрия на скара с картофи', slots: MAIN, minutes: 35, needs: GRILLED,
    ingredients: [{ item: 'mackerel', qty: 0.25 }, { item: 'potatoes', qty: 0.22 }, { item: 'olive_oil', qty: 0.015 }, { item: 'lemons', qty: 0.03 }, { item: 'garlic', qty: 0.005, optional: true }],
    steps: ['Boil the potatoes in salted water until soft, about 20 minutes.', 'Clean the fish if needed, pat dry, season with salt and brush with oil.', 'Grill or pan-fry 5–6 minutes a side, or cook in the air fryer at 200 °C for 15 minutes.', 'Dress the potatoes with olive oil, garlic and parsley, and serve with lemon.'],
  },
  {
    id: 'chicken_guvecheta', en: 'Chicken and mushroom clay-pot bake', bg: 'Гювече с пиле и гъби', slots: MAIN, minutes: 40, needs: ['oven', 'airfryer'],
    ingredients: [{ item: 'chicken_breast', qty: 0.15 }, { item: 'mushrooms', qty: 0.08 }, { item: 'tomatoes', qty: 0.1 }, { item: 'kashkaval', qty: 0.03 }, { item: 'eggs', qty: 1 }, { item: 'oil', qty: 0.01 }, { item: 'bread', qty: 0.06 }],
    steps: ['Cut the chicken, mushrooms and tomato into pieces and fry briefly in oil with salt and paprika.', 'Put it in an oven dish or clay pot and bake at 200 °C for 15 minutes.', 'Crack the egg on top, add the grated kashkaval and bake 5–7 minutes more.', 'Serve with bread.'],
  },
  {
    id: 'chicken_sach', en: 'Chicken sach with vegetables', bg: 'Пилешки сач със зеленчуци', slots: MAIN, minutes: 30, needs: COOK,
    ingredients: [{ item: 'chicken_breast', qty: 0.18 }, { item: 'mushrooms', qty: 0.06 }, { item: 'onions', qty: 0.05 }, { item: 'carrots', qty: 0.05 }, { item: 'tomatoes', qty: 0.08 }, { item: 'oil', qty: 0.02 }, { item: 'bread', qty: 0.06 }],
    steps: ['Cut the chicken into strips and the vegetables into pieces.', 'Fry the chicken in a wide hot pan until golden; take it out.', 'Fry the onion, carrot and mushrooms 5 minutes, add the tomato, then the chicken; season with salt, pepper and paprika.', 'Cook 5 minutes more and serve in the pan with bread.'],
  },
  {
    id: 'pork_schnitzel', en: 'Pork schnitzel with potatoes', bg: 'Свински шницел с картофи', slots: MAIN, minutes: 40, needs: STOVE,
    ingredients: [{ item: 'pork_fillet', qty: 0.16 }, { item: 'eggs', qty: 1 }, { item: 'flour', qty: 0.03 }, { item: 'oil', qty: 0.03 }, { item: 'potatoes', qty: 0.22 }, { item: 'lemons', qty: 0.02, optional: true }],
    steps: ['Boil the potatoes in salted water, about 20 minutes, then mash or dress with oil.', 'Slice the pork thinly and beat it flat; season with salt and pepper.', 'Coat in flour, then in beaten egg, and fry in hot oil 3–4 minutes a side until golden.', 'Serve with the potatoes and a slice of lemon.'],
  },
  {
    id: 'chicken_bites', en: 'Crispy chicken bites with potatoes', bg: 'Пилешки хапки с картофки', slots: MAIN, minutes: 35, needs: [...STOVE, 'airfryer'],
    ingredients: [{ item: 'chicken_breast', qty: 0.18 }, { item: 'eggs', qty: 1 }, { item: 'flour', qty: 0.04 }, { item: 'oil', qty: 0.03 }, { item: 'potatoes', qty: 0.2 }, { item: 'yogurt', qty: 0.08, optional: true }, { item: 'garlic', qty: 0.003, optional: true }],
    steps: ['Cut the chicken into bites and season with salt and paprika.', 'Coat in flour, then beaten egg, then flour again.', 'Fry in hot oil, or cook in the air fryer at 200 °C with a little oil, 12–15 minutes, with the potato sticks.', 'Serve with a garlic yogurt dip.'],
  },
  {
    id: 'sirene_pane', en: 'Breaded sirene with salad', bg: 'Сирене пане със салата', slots: MAIN, minutes: 20, needs: STOVE,
    ingredients: [{ item: 'white_cheese', qty: 0.12 }, { item: 'eggs', qty: 1 }, { item: 'flour', qty: 0.03 }, { item: 'oil', qty: 0.025 }, { item: 'tomatoes', qty: 0.15 }, { item: 'cucumbers', qty: 0.1 }, { item: 'bread', qty: 0.05, optional: true }],
    steps: ['Cut the sirene into thick slices and pat dry.', 'Coat in flour, then beaten egg, then flour again.', 'Fry in hot oil, about 1 minute a side, until golden.', 'Serve straight away with a tomato and cucumber salad.'],
  },
  {
    id: 'meatball_soup', en: 'Meatball soup (supa topcheta)', bg: 'Супа топчета', slots: ['lunch'], minutes: 45, needs: BOIL,
    ingredients: [{ item: 'mince', qty: 0.1 }, { item: 'rice', qty: 0.02 }, { item: 'potatoes', qty: 0.12 }, { item: 'carrots', qty: 0.04 }, { item: 'onions', qty: 0.03 }, { item: 'bread', qty: 0.08 }, { item: 'yogurt', qty: 0.05, optional: true }, { item: 'eggs', qty: 1, optional: true }],
    steps: ['Mix the mince with the rice, salt and savory and roll into small balls.', 'Boil diced potato, carrot and onion in salted water for 10 minutes.', 'Add the meatballs one by one and simmer 20 minutes.', 'Off the heat, stir in yogurt beaten with an egg, if you like. Serve with bread.'],
  },
  {
    id: 'lentil_egg_salad', en: 'Lentil salad with eggs', bg: 'Салата с леща и яйца', slots: ['lunch'], minutes: 30, needs: BOIL,
    ingredients: [{ item: 'lentils', qty: 0.07 }, { item: 'eggs', qty: 2 }, { item: 'tomatoes', qty: 0.1 }, { item: 'cucumbers', qty: 0.08 }, { item: 'onions', qty: 0.02 }, { item: 'olive_oil', qty: 0.015 }, { item: 'lemons', qty: 0.02, optional: true }],
    steps: ['Boil the lentils in water until tender but whole, 20–25 minutes; drain and cool.', 'Hard-boil the eggs, 9 minutes, and cut into quarters.', 'Dice the tomato, cucumber and onion.', 'Mix everything with olive oil, lemon, salt and pepper.'],
  },
  // ---------- snacks ----------
  { id: 'snezhanka', en: 'Snezhanka (yogurt and cucumber salad)', bg: 'Салата Снежанка', slots: ['snack'], minutes: 10, ingredients: [{ item: 'yogurt', qty: 0.2 }, { item: 'cucumbers', qty: 0.12 }, { item: 'garlic', qty: 0.003, optional: true }], steps: ['Strain the yogurt in a sieve for a thicker salad if you have time.', 'Dice the cucumber and mix it in with crushed garlic, salt and dill.'] },
  { id: 'protein_snack', en: 'Cottage cheese and boiled egg', bg: 'Извара с варено яйце', slots: ['snack'], minutes: 10, needs: [...STOVE, 'multicooker'], ingredients: [{ item: 'cottage_cheese', qty: 0.12 }, { item: 'eggs', qty: 1 }], steps: ['Hard-boil the egg, 9 minutes.', 'Serve with the cottage cheese, salt and pepper.'] },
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
  {
    id: 'kashkaval_tomato', en: 'Kashkaval and tomato', bg: 'Кашкавал с домат', slots: ['snack'], minutes: 3,
    ingredients: [{ item: 'kashkaval', qty: 0.03 }, { item: 'tomatoes', qty: 0.1 }],
    steps: ['Slice the kashkaval and tomato and add a pinch of salt.'],
  },
  {
    id: 'yogurt_apple', en: 'Yogurt with apple', bg: 'Кисело мляко с ябълка', slots: ['snack'], minutes: 3,
    ingredients: [{ item: 'yogurt', qty: 0.15 }, { item: 'apples', qty: 0.1 }],
    steps: ['Dice the apple into the yogurt. Cinnamon is nice.'],
  },
  {
    id: 'sirene_tomato', en: 'Sirene with tomato', bg: 'Сирене с домат', slots: ['snack'], minutes: 3,
    ingredients: [{ item: 'white_cheese', qty: 0.04 }, { item: 'tomatoes', qty: 0.12 }],
    steps: ['Slice the tomato, crumble the sirene over it and add a drop of oil if you like.'],
  },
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
