import AsyncStorage from '@react-native-async-storage/async-storage';

import type { Deal, Recipe, RecipeIngredient } from '@/types';

const CUSTOM_RECIPES_KEY = 'student_deals_custom_recipes_v1';
const LOVED_RECIPES_KEY = 'student_deals_loved_recipes_v1';

export async function getSavedCustomRecipes(): Promise<Recipe[]> {
  try {
    const raw = await AsyncStorage.getItem(CUSTOM_RECIPES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as Recipe[]) : [];
  } catch {
    return [];
  }
}

export async function saveCustomRecipes(recipes: Recipe[]): Promise<void> {
  await AsyncStorage.setItem(CUSTOM_RECIPES_KEY, JSON.stringify(recipes));
}

export async function getLovedRecipes(): Promise<Recipe[]> {
  try {
    const raw = await AsyncStorage.getItem(LOVED_RECIPES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as Recipe[]) : [];
  } catch {
    return [];
  }
}

export async function saveLovedRecipes(recipes: Recipe[]): Promise<void> {
  await AsyncStorage.setItem(LOVED_RECIPES_KEY, JSON.stringify(recipes));
}

interface RealDishSpec {
  title: string;
  anchorKeywords: string[];
  prepTimeMinutes: number;
  servings: number;
  regularIngredientsCost: number;
  realIngredients: Array<{ name: string; amount: string }>;
  steps: string[];
  tip: string;
}

interface CuisineTemplate {
  key: string;
  tags: string[];
  keywords: string[];
  preferVegan?: boolean;
  dishes: RealDishSpec[];
}

const CUISINE_TEMPLATES: CuisineTemplate[] = [
  {
    key: 'japanese_teriyaki',
    tags: ['japanese', 'rice bowls', 'bento boxes', 'teriyaki'],
    keywords: ['japanese', 'japan', 'teriyaki', 'donburi', 'katsu', 'izakaya', 'bento', 'ramen', 'sushi', 'poke', 'hawaiian'],
    dishes: [
      {
        title: 'Teriyaki Chicken & Wilted Spinach Donburi',
        anchorKeywords: ['chicken', 'spinach', 'rice', 'onion'],
        prepTimeMinutes: 20,
        servings: 2,
        regularIngredientsCost: 1.45,
        realIngredients: [
          { name: 'Steamed jasmine or sushi rice', amount: '240 g' },
          { name: 'Soy sauce, honey & mirin/rice vinegar', amount: '3 tbsp soy + 1 tbsp honey' },
          { name: 'Fresh grated ginger, garlic & scallions', amount: '2 cloves + 2 stalks' },
          { name: 'Toasted sesame seeds', amount: '1 tsp' },
        ],
        steps: [
          'Steam rice cleanly for 12 minutes while deboning and slicing the discounted chicken into bite-sized pieces.',
          'Sear chicken skin-side down in a hot skillet for 5 minutes until golden and crisp.',
          'Pour in soy sauce, honey, grated ginger, garlic, and vinegar; bubble 2 minutes into a glossy teriyaki glaze.',
          'Toss fresh greens into the hot pan for 30 seconds until just wilted, then ladle over steamed rice and finish with scallions & sesame.',
        ],
        tip: 'Keep the pan hot before pouring the glaze so the sugars caramelize cleanly without steaming the chicken.',
      },
      {
        title: 'Shoyu Garlic Noodle Ramen with Soft-Boiled Egg',
        anchorKeywords: ['chicken', 'spinach', 'pasta', 'onion'],
        prepTimeMinutes: 16,
        servings: 2,
        regularIngredientsCost: 1.3,
        realIngredients: [
          { name: 'Ramen or thin wheat noodles', amount: '200 g' },
          { name: '2 large eggs (6.5-min soft-boiled)', amount: '2 eggs' },
          { name: 'Chicken/veggie broth + soy sauce + sesame oil', amount: '700 ml broth + 2 tbsp soy' },
          { name: 'Garlic, ginger & sliced spring onions', amount: '2 cloves + 2 stalks' },
        ],
        steps: [
          'Soft-boil 2 eggs for exactly 6 minutes 30 seconds, cool in cold water, peel, and halve.',
          'Simmer broth with crushed garlic, ginger, soy sauce, and seared chicken or sautéed onions for 8 minutes.',
          'Cook noodles directly or separately until springy, divide into bowls, and pour over piping-hot broth.',
          'Top with greens wilted in the broth, jammy eggs, scallions, and a drizzle of sesame oil.',
        ],
        tip: '6m30s boiling + an instant ice-water bath gives reliable jammy ramen yolks every single time.',
      },
    ],
  },
  {
    key: 'korean',
    tags: ['korean bbq', 'spicy asian', 'rice bowls', 'fermented'],
    keywords: ['korean', 'gochujang', 'bibimbap', 'kimchi', 'seoul', 'fermented'],
    dishes: [
      {
        title: 'Crispy Gochujang Chicken & Fried Egg Bibimbap',
        anchorKeywords: ['chicken', 'rice', 'spinach', 'onion'],
        prepTimeMinutes: 22,
        servings: 2,
        regularIngredientsCost: 1.65,
        realIngredients: [
          { name: '2 fried sunny-side eggs', amount: '2 large eggs' },
          { name: 'Gochujang chili paste (or sriracha + honey + soy)', amount: '1.5 tbsp + 1 tbsp soy' },
          { name: 'Julienne cucumber or grated carrot', amount: '1/2 cucumber' },
          { name: 'Toasted sesame oil & garlic', amount: '1 tbsp + 2 cloves' },
        ],
        steps: [
          'Cook rice and let it steam while quickly sautéing spinach with garlic and a drop of sesame oil.',
          'Brown diced chicken with sliced onion, soy, and gochujang glaze until sticky and caramelized.',
          'Fry 2 sunny-side eggs in a greased nonstick pan until the whites are crisp and yolks stay runny.',
          'Arrange rice, sticky spicy chicken, garlicky greens, crisp cucumber, and runny eggs in bowls and mix thoroughly.',
        ],
        tip: 'Press the rice undisturbed against the hot skillet for 2 minutes first for crispy golden nurungji bits.',
      },
    ],
  },
  {
    key: 'chinese_thai',
    tags: ['chinese wok', 'thai', 'spicy asian', 'stir-fry', 'sichuan', 'cantonese', 'noodles'],
    keywords: ['chinese', 'sichuan', 'cantonese', 'taiwanese', 'thai', 'vietnamese', 'pho', 'indonesian', 'filipino', 'malaysian', 'stir-fry', 'wok', 'dumplings', 'dim sum', 'noodles'],
    dishes: [
      {
        title: 'Sichuan Garlic-Chili Crisp Chicken Stir-Fry',
        anchorKeywords: ['chicken', 'onion', 'rice', 'spinach'],
        prepTimeMinutes: 18,
        servings: 2,
        regularIngredientsCost: 1.4,
        realIngredients: [
          { name: 'Steamed white rice', amount: '220 g' },
          { name: 'Chili oil/flakes, dark soy & rice vinegar', amount: '2 tbsp soy + 1 tsp chili' },
          { name: 'Bell pepper or green beans, sliced', amount: '1 pepper' },
          { name: 'Garlic, ginger & crushed roasted peanuts', amount: '3 cloves + 2 tbsp nuts' },
        ],
        steps: [
          'Heat oil until smoking in a wok or wide skillet, then flash-sear sliced chicken for 4 minutes without crowding.',
          'Toss in sliced onions, crisp bell pepper, garlic, and ginger for 2 minutes on high heat.',
          'Splash soy sauce, rice vinegar, and chili crisp around the rim of the pan to caramelize.',
          'Serve hot over steamed rice scattered with crushed peanuts for crunch.',
        ],
        tip: 'Salting and drying chicken pieces with a paper towel guarantees restaurant wok sear.',
      },
      {
        title: 'Bangkok Basil-Garlic Wok Rice with Crispy Egg',
        anchorKeywords: ['rice', 'chicken', 'onion', 'spinach'],
        prepTimeMinutes: 15,
        servings: 2,
        regularIngredientsCost: 1.25,
        realIngredients: [
          { name: '2 crisp-edged fried eggs', amount: '2 eggs' },
          { name: 'Oyster/soy sauce, chili flakes & pinch sugar', amount: '2 tbsp + 1 tsp sugar' },
          { name: 'Fresh basil (or cilantro) & lime wedges', amount: '1 handful + 1/2 lime' },
          { name: 'Garlic & green beans/courgette', amount: '3 cloves + 100 g' },
        ],
        steps: [
          'Fry 2 eggs in 1 tbsp shimmering oil until edges lace golden brown, then set on plates.',
          'Stir-fry minced garlic, chili, diced chicken, and onions on max heat for 5 minutes.',
          'Fold in sliced green beans, soy/oyster sauce, and steamed rice, tossing vigorously for 2 minutes.',
          'Kill the heat, fold through fresh basil, and squeeze lime over top with the crispy egg.',
        ],
        tip: 'Leftover day-old fridge rice fries into separate fluffy grains instead of clumping.',
      },
    ],
  },
  {
    key: 'italian',
    tags: ['italian pasta', 'cheesy comfort', 'baked pasta', 'lasagna', 'gnocchi', 'risotto'],
    keywords: ['italian', 'pasta', 'carbonara', 'bolognese', 'arrabbiata', 'penne', 'pizza', 'baked pasta', 'lasagna', 'gnocchi', 'risotto'],
    dishes: [
      {
        title: 'Creamy Garlic, Spinach & Aged Cheddar Penne',
        anchorKeywords: ['penne', 'pasta', 'cheddar', 'spinach', 'chicken'],
        prepTimeMinutes: 18,
        servings: 3,
        regularIngredientsCost: 1.35,
        realIngredients: [
          { name: 'Butter & extra-virgin olive oil', amount: '1 tbsp butter + 1 tbsp oil' },
          { name: 'Garlic cloves, crushed', amount: '3 cloves' },
          { name: 'Cracked black pepper & fresh lemon zest', amount: '1 tsp + zest of 1/2 lemon' },
          { name: 'Milk or cream splash (or pasta water emulsion)', amount: '60 ml' },
        ],
        steps: [
          'Boil discounted pasta in well-salted water for 8 minutes until al dente, saving 1 cup starchy pasta water before draining.',
          'Sauté crushed garlic gently in butter and olive oil for 60 seconds without browning.',
          'Toss pasta into the garlic butter with 1/2 cup pasta water and milk off-heat, stirring in grated cheddar until silky.',
          'Fold in fresh greens until wilted, finish with lemon zest and coarse black pepper.',
        ],
        tip: 'Melting cheese off the direct burner with starchy pasta water makes a silky sauce without splitting.',
      },
      {
        title: 'Arrabbiata Roasted Garlic & Tomato Penne Bake',
        anchorKeywords: ['penne', 'pasta', 'tomato', 'cheddar', 'onion'],
        prepTimeMinutes: 24,
        servings: 3,
        regularIngredientsCost: 1.1,
        realIngredients: [
          { name: 'Olive oil, crushed garlic & chili flakes', amount: '1 tbsp oil + 3 cloves + pinch chili' },
          { name: 'Dried oregano & fresh basil leaves', amount: '1 tsp + 4 leaves' },
          { name: 'Balsamic vinegar or pinch of sugar', amount: '1 tsp' },
        ],
        steps: [
          'Sauté finely diced onion and garlic in olive oil with chili flakes and oregano until sweet.',
          'Pour in crushed tomatoes with 1 tsp balsamic vinegar; simmer 10 minutes until thick and rich.',
          'Boil penne 2 minutes shy of al dente, toss into the sauce, and scatter grated cheese across the pan.',
          'Cover or broil 3 minutes until bubbling and golden; scatter basil over top.',
        ],
        tip: 'Slightly undercooking the pasta before simmering finishes it directly in the spiced tomato sauce.',
      },
    ],
  },
  {
    key: 'spanish_mediterranean',
    tags: ['spanish tapas', 'paella', 'mediterranean', 'greek', 'salads', 'pintxos'],
    keywords: ['spanish', 'tapas', 'paella', 'pintxos', 'portuguese', 'mediterranean', 'greek', 'salads', 'healthy bowls'],
    dishes: [
      {
        title: 'Caramelized Onion & Crushed Tomato Shakshuka',
        anchorKeywords: ['tomato', 'onion', 'spinach', 'cheddar'],
        prepTimeMinutes: 22,
        servings: 2,
        regularIngredientsCost: 1.7,
        realIngredients: [
          { name: '4 fresh eggs', amount: '4 large eggs' },
          { name: 'Crusty sourdough or baguette slices', amount: '4 slices' },
          { name: 'Smoked paprika (pimentón), cumin & garlic', amount: '1 tsp each' },
          { name: 'Olive oil & crumbled feta/parsley (optional)', amount: '1 tbsp oil' },
        ],
        steps: [
          'Cook sliced onions slowly in olive oil for 6 minutes until sweet and golden, then bloom smoked paprika, cumin, and garlic.',
          'Pour in crushed tomatoes and simmer 6 minutes until thick enough to hold wells.',
          'Make 4 shallow pockets, crack an egg into each, season lightly, and cover on medium-low for 4–5 minutes until whites set.',
          'Drizzle with olive oil and serve straight from the skillet with toasted crusty bread.',
        ],
        tip: 'Pull the pan off the heat while the egg yolks still jiggle—carryover heat sets the whites gently.',
      },
      {
        title: 'Mediterranean Crispy Chicken & Herb Rice Bowl',
        anchorKeywords: ['chicken', 'rice', 'tomato', 'onion', 'spinach'],
        prepTimeMinutes: 24,
        servings: 3,
        regularIngredientsCost: 1.5,
        realIngredients: [
          { name: 'Plain Greek yogurt, garlic & lemon juice (tzatziki)', amount: '120 g + 1/2 lemon' },
          { name: 'Cucumber & cherry tomatoes, diced', amount: '1/2 cucumber' },
          { name: 'Dried oregano, smoked paprika & olive oil', amount: '1.5 tsp + 1 tbsp oil' },
        ],
        steps: [
          'Rub chicken thighs with oregano, smoked paprika, garlic, salt, and olive oil; sear 6 minutes per side until crisp.',
          'Meanwhile simmer rice cleanly with sautéed onions until fluffy.',
          'Stir grated cucumber, lemon juice, minced garlic, and salt into plain Greek yogurt for instant cool tzatziki.',
          'Slice crisp chicken over warm rice, cucumber salad, greens, and dollops of lemony tzatziki.',
        ],
        tip: 'Cool yogurt-garlic sauce cuts straight through smoky grilled chicken for cafe-quality balance.',
      },
    ],
  },
  {
    key: 'mexican',
    tags: ['mexican', 'tacos', 'tex-mex', 'fajitas', 'quesadillas'],
    keywords: ['mexican', 'taco', 'tacos', 'burrito', 'tex-mex', 'chili', 'fajita', 'fajitas', 'quesadillas'],
    dishes: [
      {
        title: 'Sizzling Street-Style Chicken & Cheddar Quesadillas',
        anchorKeywords: ['chicken', 'cheddar', 'onion', 'tomato'],
        prepTimeMinutes: 16,
        servings: 2,
        regularIngredientsCost: 1.75,
        realIngredients: [
          { name: 'Large flour or corn tortillas', amount: '4 tortillas' },
          { name: 'Cumin, smoked paprika, lime juice & cilantro', amount: '1 tsp spices + 1 lime' },
          { name: 'Sour cream or Greek yogurt + pickled jalapeños', amount: '2 tbsp' },
        ],
        steps: [
          'Sear diced chicken with sliced onions, cumin, and paprika until smoky and browned.',
          'Wipe skillet clean, lay a tortilla flat, scatter discounted grated cheddar and warm chicken filling on half.',
          'Fold and griddle 2 minutes per side until blistered golden brown and cheese is molten.',
          'Cut into wedges and serve with lime, salsa/crushed tomato dip, and cool sour cream.',
        ],
        tip: 'Layering cheddar both under and over the warm filling locks every bite together cleanly.',
      },
    ],
  },
  {
    key: 'middle_eastern_indian',
    tags: ['indian curry', 'moroccan', 'lebanese', 'turkish', 'persian', 'israeli', 'ethiopian'],
    keywords: ['indian', 'masala', 'tikka', 'curry', 'moroccan', 'lebanese', 'turkish', 'persian', 'israeli', 'ethiopian', 'balkan', 'georgian'],
    dishes: [
      {
        title: 'Moroccan Honey-Paprika Chicken & Spiced Rice Tagine',
        anchorKeywords: ['chicken', 'rice', 'onion', 'chickpea'],
        prepTimeMinutes: 25,
        servings: 3,
        regularIngredientsCost: 1.55,
        realIngredients: [
          { name: 'Cumin, cinnamon pinch, turmeric & ginger', amount: '1.5 tsp total' },
          { name: 'Honey & fresh lemon wedges', amount: '1 tbsp honey + 1/2 lemon' },
          { name: 'Raisins or dried apricots + parsley', amount: '35 g' },
        ],
        steps: [
          'Sear spiced chicken and sliced onions in olive oil with cumin, smoked paprika, ginger, and a pinch of cinnamon.',
          'Add rinsed rice (or couscous), chickpeas/stock, honey, and raisins; simmer covered on low for 14 minutes.',
          'Rest 4 minutes off heat, fluff gently, and squeeze bright lemon juice over the pan.',
          'Finish with chopped parsley or crisp yogurt on the side.',
        ],
        tip: 'Sweet raisins + warm cinnamon against smoky seared chicken makes this taste slow-braised in 25 minutes.',
      },
      {
        title: 'Spiced Chickpea, Spinach & Basmati Curry Pulao',
        anchorKeywords: ['chickpea', 'rice', 'tomato', 'spinach', 'onion'],
        prepTimeMinutes: 22,
        servings: 3,
        regularIngredientsCost: 1.25,
        realIngredients: [
          { name: 'Curry powder, cumin & fresh garlic', amount: '2 tsp + 2 cloves' },
          { name: 'Coconut milk splash or plain yogurt', amount: '80 ml' },
          { name: 'Fresh lemon juice', amount: '1 tbsp' },
        ],
        steps: [
          'Sauté sliced onions and garlic in oil until caramelized, then bloom curry powder and cumin for 45 seconds.',
          'Add drained chickpeas and tomato sauce; simmer 6 minutes until velvety.',
          'Stir in coconut milk/yogurt splash and fresh spinach until bright green and wilted.',
          'Spoon rich curry alongside fluffy steamed basmati rice with fresh lemon.',
        ],
        tip: 'Steaming basmati rice separately keeps grains long and fluffy alongside rich curry sauce.',
      },
    ],
  },
  {
    key: 'french_bistro',
    tags: ['french bistro', 'cheesy comfort', 'sandwiches', 'griddled'],
    keywords: ['french', 'bistro', 'croque', 'sandwich', 'sandwiches', 'polish', 'german', 'nordic', 'british', 'oven roast', 'slow cooker', 'burgers'],
    dishes: [
      {
        title: 'French Onion & Aged Cheddar Bistro Toastie with Herb Salad',
        anchorKeywords: ['onion', 'cheddar', 'spinach'],
        prepTimeMinutes: 18,
        servings: 2,
        regularIngredientsCost: 1.45,
        realIngredients: [
          { name: 'Thick sourdough or country bread slices', amount: '4 slices' },
          { name: 'Dijon mustard, butter & fresh thyme/oregano', amount: '1 tbsp butter + 2 tsp Dijon' },
          { name: 'Balsamic/cider vinegar vinaigrette (1 tsp vinegar + 2 tsp oil)', amount: '1 tbsp' },
        ],
        steps: [
          'Caramelize thinly sliced yellow onions slowly in butter and a pinch of salt + thyme for 9 minutes until jammy brown.',
          'Spread Dijon mustard inside bread slices, pile on sweet onions and plenty of mature grated cheddar.',
          'Griddle slowly in a buttered skillet 3 minutes per side until deeply crunchy and melted inside.',
          'Toss fresh spinach leaves in quick vinegar-oil dressing and serve alongside crisp hot wedges.',
        ],
        tip: 'Low-and-slow onions + sharp Dijon mustard elevates an everyday cheese toastie into Parisian bistro comfort.',
      },
    ],
  },
  {
    key: 'vegan',
    tags: ['vegan', 'vegetarian', 'dairy-free', 'nut-free', 'high-fiber'],
    keywords: ['vegan', 'plant', 'vegetarian', 'meatless', 'veggie', 'tofu', 'dairy-free', 'nut-free', 'high-fiber', 'zero-waste'],
    dishes: [
      {
        title: 'Crispy Smoked-Paprika Chickpea & Tahini Salad Bowl',
        anchorKeywords: ['chickpea', 'spinach', 'onion', 'rice'],
        prepTimeMinutes: 18,
        servings: 2,
        regularIngredientsCost: 1.5,
        realIngredients: [
          { name: 'Tahini (or peanut butter) + lemon juice + warm water', amount: '1.5 tbsp + 1/2 lemon' },
          { name: 'Cucumber, cherry tomatoes & garlic', amount: '1/2 cucumber + 1 clove' },
          { name: 'Smoked paprika, cumin & olive oil', amount: '1 tsp + 1 tbsp oil' },
        ],
        steps: [
          'Pat drained chickpeas very dry, then pan-roast in olive oil with smoked paprika and cumin until crispy and blistered.',
          'Whisk tahini, lemon juice, grated garlic, salt, and 2 tbsp warm water into a creamy drizzle.',
          'Layer crisp greens, warm seasoned grains or crusty bread, diced cucumber, and hot smoky chickpeas.',
          'Drizzle creamy lemon-tahini sauce generously over the bowl.',
        ],
        tip: 'Blistering dry chickpeas in spiced oil gives crisp nutty crunch without turning on the oven.',
      },
    ],
  },
  {
    key: 'high_protein',
    tags: ['high-protein', 'meal prep', 'keto', 'low-carb', 'gluten-free', 'latin', 'peruvian', 'argentinian', 'brazilian', 'bbq grill', 'cajun'],
    keywords: ['protein', 'gym', 'bulk', 'muscle', 'macro', 'high-protein', 'keto', 'low-carb', 'meal prep', 'gluten-free', 'peruvian', 'argentinian', 'brazilian', 'caribbean', 'bbq', 'cajun', 'steak', 'beef', 'soul food'],
    dishes: [
      {
        title: 'Seared Chimichurri Chicken, Roasted Garlic & Egg Plate',
        anchorKeywords: ['chicken', 'onion', 'rice', 'spinach'],
        prepTimeMinutes: 22,
        servings: 2,
        regularIngredientsCost: 1.65,
        realIngredients: [
          { name: 'Parsley/cilantro, garlic, vinegar & olive oil (chimichurri)', amount: '3 tbsp herbs + 1 tbsp vinegar' },
          { name: '2 soft-boiled or fried eggs (protein boost)', amount: '2 eggs' },
          { name: 'Paprika, oregano & flaky salt', amount: '1 tsp each' },
        ],
        steps: [
          'Chop herbs finely with garlic, oregano, chili flakes, red wine/apple cider vinegar, and olive oil for bright chimichurri.',
          'Season chicken thighs cleanly and pan-sear skin-side down for 7 minutes until deeply browned, flipping 4 minutes more.',
          'Sauté onions cleanly in the chicken drippings, wilt fresh spinach alongside, and fry or boil 2 eggs.',
          'Plate chicken + warm rice/greens + eggs with bright herby chimichurri spooned on top.',
        ],
        tip: 'Fresh vinegar-herb chimichurri makes meal-prep chicken stay bright and punchy for 4 days.',
      },
    ],
  },
  {
    key: 'quick_breakfast',
    tags: ['15-min dorm', 'breakfast', 'brunch', '5-ingredient', 'air fryer', 'sheet pan', 'late-night eats', 'quick'],
    keywords: ['15-min', '15 min', 'quick', 'dorm', 'fast', 'easy', 'air fryer', 'sheet pan', 'one-pot', '5-ingredient', 'budget', 'late-night', 'breakfast', 'brunch', 'smoothies', 'sweet treats', 'protein shakes', 'wraps', 'griddled'],
    dishes: [
      {
        title: '15-Min Skillet Eggs, Crispy Potato/Onion & Melted Cheddar',
        anchorKeywords: ['cheddar', 'onion', 'tomato', 'spinach'],
        prepTimeMinutes: 15,
        servings: 2,
        regularIngredientsCost: 1.6,
        realIngredients: [
          { name: '3 large eggs + splash of milk', amount: '3 eggs' },
          { name: '1 diced potato or toasted tortilla wrap', amount: '1 medium potato' },
          { name: 'Butter, garlic powder & hot sauce', amount: '1 tbsp butter' },
        ],
        steps: [
          'Dice potato or tortilla strips finely and crisp in butter with sliced onions for 6 minutes.',
          'Toss in fresh spinach or spoonfuls of tomato sauce, then whisk 3 eggs cleanly and pour over top.',
          'Cook gently until softly scrambled or set, blanket in grated cheddar, and cover 90 seconds to melt.',
          'Serve hot straight from the pan with hot sauce.',
        ],
        tip: 'Whisking eggs with 1 tbsp milk makes them fluffier and doubles portion volume for pennies.',
      },
    ],
  },
];

function scoreDealFit(deal: Deal, anchorKeywords: string[]): number {
  const hay = `${deal.item} ${deal.category}`.toLowerCase();
  let matchScore = 0;
  for (let i = 0; i < anchorKeywords.length; i += 1) {
    if (hay.includes(anchorKeywords[i])) {
      matchScore += 30 - i * 4;
    }
  }
  return matchScore + deal.discountPercent * 0.4;
}

/**
 * Picks 1-2 compatible discounted hero items for a real dish.
 * Strongly prioritizes pairing 2 compatible deals from the SAME supermarket chain first;
 * falls back to 1 strong anchor from 1 chain rather than forcing unrelated mixed stores.
 */
function selectCompatibleDeals(
  deals: Deal[],
  anchorKeywords: string[],
  preferVegan?: boolean
): Deal[] {
  if (deals.length === 0) return [];

  const filtered = deals.filter((d) => {
    if (!preferVegan) return true;
    const cat = d.category.toLowerCase();
    const item = d.item.toLowerCase();
    return (
      !cat.includes('meat') &&
      !cat.includes('dairy') &&
      !item.includes('chicken') &&
      !item.includes('cheese') &&
      !item.includes('beef') &&
      !item.includes('pork')
    );
  });

  const pool = filtered.length > 0 ? filtered : deals;
  const scored = pool
    .map((d) => ({ deal: d, score: scoreDealFit(d, anchorKeywords) }))
    .sort((a, b) => b.score - a.score);

  // Filter items that actually fit the dish reasonably well
  const compatible = scored.filter((s) => s.score >= 28);
  const candidateList = compatible.length > 0 ? compatible : scored.slice(0, 3);

  // Priority 1: Best pair of compatible discounted ingredients from the SAME supermarket chain
  const byStore = new Map<string, Array<{ deal: Deal; score: number }>>();
  for (const entry of candidateList) {
    const key = entry.deal.supermarket.trim().toLowerCase();
    const list = byStore.get(key) ?? [];
    list.push(entry);
    byStore.set(key, list);
  }

  let bestSameStorePair: { pair: Deal[]; totalScore: number } | null = null;
  for (const entries of byStore.values()) {
    if (entries.length >= 2) {
      const topTwo = entries.slice(0, 2);
      const totalScore = topTwo[0].score + topTwo[1].score;
      if (!bestSameStorePair || totalScore > bestSameStorePair.totalScore) {
        bestSameStorePair = {
          pair: [topTwo[0].deal, topTwo[1].deal],
          totalScore,
        };
      }
    }
  }

  if (bestSameStorePair) {
    return bestSameStorePair.pair;
  }

  // Priority 2: Single strongest compatible discounted anchor (keeps shopping to 1 store)
  if (candidateList.length > 0) {
    return [candidateList[0].deal];
  }

  return [scored[0].deal];
}

function pickMatchingTemplate(prompt: string): CuisineTemplate {
  const lower = prompt.toLowerCase();
  const matched = CUISINE_TEMPLATES.find((tpl) =>
    tpl.keywords.some((kw) => lower.includes(kw))
  );
  if (matched) return matched;

  const cleanTopic = prompt.trim().slice(0, 32);
  return {
    key: 'custom',
    tags: cleanTopic ? [cleanTopic.toLowerCase()] : ['budget student'],
    keywords: [],
    dishes: [
      {
        title: cleanTopic ? `${cleanTopic}-Style Herb Skillet` : 'Herb-Seared Student Skillet',
        anchorKeywords: ['chicken', 'rice', 'tomato', 'onion'],
        prepTimeMinutes: 20,
        servings: 2,
        regularIngredientsCost: 1.4,
        realIngredients: [
          { name: 'Garlic cloves, fresh lemon & herbs', amount: '2 cloves + 1/2 lemon' },
          { name: 'Olive oil, smoked paprika & black pepper', amount: '1 tbsp + 1 tsp' },
          { name: 'Toasted flatbread or crusty bread', amount: '2 portions' },
        ],
        steps: [
          'Sear your main discounted ingredient in olive oil with smashed garlic and warm spices until deeply browned.',
          'Fold in secondary aromatics/greens and deglaze cleanly with fresh lemon juice.',
          'Warm flatbread alongside and plate hot with cracked black pepper.',
        ],
        tip: 'Resting cooked meat or roasted veggies 2 minutes off-heat locks juices cleanly inside.',
      },
    ],
  };
}

export interface GenerateCustomOptions {
  isWildcard?: boolean;
  wildcardStyle?: string;
}

export function generateCustomRecipe(
  prompt: string,
  deals: Deal[],
  variantSeed = 0,
  options: GenerateCustomOptions = {}
): Recipe {
  const cleanPrompt = prompt.trim();
  if (!cleanPrompt) {
    throw new Error('Pick a vibe or type what you are craving first.');
  }

  const tpl = pickMatchingTemplate(cleanPrompt);
  const dish = tpl.dishes[variantSeed % tpl.dishes.length];
  const chosenDeals = selectCompatibleDeals(deals, dish.anchorKeywords, tpl.preferVegan);

  const ingredients: RecipeIngredient[] = [
    ...chosenDeals.map((d) => ({
      name: d.item,
      amount: `1/2 pack (${d.unit})`,
      onSale: true,
      supermarket: d.supermarket,
    })),
    ...dish.realIngredients.map((ing) => ({
      name: ing.name,
      amount: ing.amount,
      onSale: false,
      supermarket: null,
    })),
  ];

  const dealCost = chosenDeals.reduce((sum, d) => sum + d.salePrice * 0.5, 0);
  const totalRounded = Math.round((dealCost + dish.regularIngredientsCost) * 100) / 100;
  const perServing = Math.round((totalRounded / dish.servings) * 100) / 100;

  let title = dish.title;
  if (
    options.wildcardStyle &&
    tpl.key !== 'custom' &&
    !title.toLowerCase().includes(options.wildcardStyle.toLowerCase())
  ) {
    title = `${options.wildcardStyle}-Style ${title}`;
  }

  const styleTag = (options.wildcardStyle || cleanPrompt).trim().toLowerCase();
  const dealTags = chosenDeals
    .map((d) => d.item.split('(')[0].trim().toLowerCase())
    .slice(0, 2);
  const structuredTags = Array.from(new Set([styleTag, ...tpl.tags, ...dealTags].filter(Boolean)));

  let wildcardHighlight: string | undefined;
  if (options.isWildcard && chosenDeals.length > 0) {
    const snippets = chosenDeals.map(
      (d) => `${d.item.split('(')[0].trim()} (-${d.discountPercent}% at ${d.supermarket})`
    );
    wildcardHighlight = `Cheap to try today thanks to ${snippets.join(' & ')}`;
  }

  return {
    id: `${options.isWildcard ? 'wildcard' : 'custom'}-${Date.now()}-${Math.floor(Math.random() * 10000)}`,
    title,
    prepTimeMinutes: dish.prepTimeMinutes,
    servings: dish.servings,
    estimatedCostPerServing: perServing,
    totalEstimatedCost: totalRounded,
    difficulty: 'Easy',
    overlappingDealItems: chosenDeals.map((d) => d.item),
    ingredients,
    steps: dish.steps,
    studentTip: wildcardHighlight ? `${wildcardHighlight}. ${dish.tip}` : dish.tip,
    tags: structuredTags,
    isWildcard: Boolean(options.isWildcard),
    wildcardStyle: options.wildcardStyle,
    wildcardHighlight,
  };
}
