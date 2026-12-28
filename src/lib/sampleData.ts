// Sample data for demo/development before Supabase is fully set up

export interface SampleRecipe {
  id: string;
  title_en: string | null;
  title_es: string | null;
  description_en: string | null;
  description_es: string | null;
  ingredients_en: string | null;
  ingredients_es: string | null;
  steps_en: string | null;
  steps_es: string | null;
  notes_en: string | null;
  notes_es: string | null;
  tags: string[];
  dish_photo_url: string | null;
  notebook_photo_urls: string[];
  categories: string[];
  created_by_name: string;
  created_at: string;
  is_published: boolean;
}

export const sampleCategories = [
  { id: 'cat-meats', name_en: 'Meats', name_es: 'Carnes', tag_class: 'tag-meats' },
  { id: 'cat-salads', name_en: 'Salads', name_es: 'Ensaladas', tag_class: 'tag-salads' },
  { id: 'cat-desserts', name_en: 'Desserts', name_es: 'Postres', tag_class: 'tag-desserts' },
  { id: 'cat-soups', name_en: 'Soups', name_es: 'Sopas', tag_class: 'tag-soups' },
  { id: 'cat-vegetarian', name_en: 'Vegetarian', name_es: 'Vegetariano', tag_class: 'tag-vegetarian' },
  { id: 'cat-breads', name_en: 'Breads', name_es: 'Panes', tag_class: 'tag-desserts' },
  { id: 'cat-drinks', name_en: 'Drinks', name_es: 'Bebidas', tag_class: 'tag-soups' },
  { id: 'cat-snacks', name_en: 'Snacks', name_es: 'Aperitivos', tag_class: 'tag-pantry' },
];

export const sampleRecipes: SampleRecipe[] = [
  {
    id: 'r1',
    title_en: "Aunt Elena's Apple Pie",
    title_es: 'Tarta de Manzana (Tía Elena)',
    description_en: "The famous apple pie recipe from Aunt Elena, a family treasure passed down through generations.",
    description_es: 'La famosa receta de tarta de manzana de la tía Elena, un tesoro familiar que pasa de generación en generación.',
    ingredients_en: "2 cups all-purpose flour\n1 cup sugar\n6 large apples\n1 sheet puff pastry\n1 pinch salt",
    ingredients_es: '2 tazas de harina\n1 taza de azúcar\n6 manzanas grandes\n1 lámina de hojaldre\n1 pizca de sal',
    steps_en: "Preheat oven to 180°C\nPeel and slice the apples\nMix flour with sugar and salt\nRoll out pastry in the pan\nAdd apples on top\nBake for 35 minutes",
    steps_es: 'Precalentar el horno a 180°C\nPelar y cortar las manzanas\nMezclar la harina con el azúcar y la sal\nExtender el hojaldre en el molde\nAgregar las manzanas encima\nHornear 35 minutos',
    notes_en: "Classic family recipe. Best served warm with ice cream.",
    notes_es: 'Receta clásica de la familia. Mejor tibia con helado.',
    tags: ['clasica', 'postres', 'familiar'],
    dish_photo_url: 'https://images.unsplash.com/photo-1568571780765-9276ac8b75a2?w=600',
    notebook_photo_urls: [],
    categories: ['cat-desserts'],
    created_by_name: 'Tía Elena',
    created_at: '2023-01-15',
    is_published: true,
  },
  {
    id: 'r2',
    title_en: 'Creamy Chicken',
    title_es: 'Pollo a la Crema',
    description_en: 'A creamy, comforting chicken dish perfect for family dinners.',
    description_es: 'Un plato cremoso y reconfortante, perfecto para cenas familiares.',
    ingredients_en: "500g chicken breast\n1 cup heavy cream\n1 onion\n2 garlic cloves\nSalt and pepper\nFresh parsley",
    ingredients_es: '500g de pechuga de pollo\n1 taza de crema de leche\n1 cebolla\n2 dientes de ajo\nSal y pimienta\nPerejil fresco',
    steps_en: "Cut chicken into pieces\nSauté onion and garlic\nAdd chicken and sear\nPour cream and cook 15 minutes\nSeason and garnish with parsley",
    steps_es: 'Cortar el pollo en trozos\nSofreír la cebolla y el ajo\nAgregar el pollo y sellar\nVerter la crema y cocinar 15 minutos\nSazonar y decorar con perejil',
    notes_en: null,
    notes_es: null,
    tags: ['cremoso', 'familiar', 'cena'],
    dish_photo_url: 'https://images.unsplash.com/photo-1604908176997-125f25cc6f3d?w=600',
    notebook_photo_urls: [],
    categories: ['cat-meats'],
    created_by_name: 'Abuela Ana',
    created_at: '2023-03-20',
    is_published: true,
  },
  {
    id: 'r3',
    title_en: 'Tomato Soup',
    title_es: 'Sopa de Tomate',
    description_en: 'A quick, vegan-friendly tomato soup with fresh basil.',
    description_es: 'Una sopa rápida de tomate con albahaca fresca, apta para veganos.',
    ingredients_en: "4 ripe tomatoes\n1 onion\n2 garlic cloves\n1 liter broth\nOlive oil\nFresh basil",
    ingredients_es: '4 tomates maduros\n1 cebolla\n2 dientes de ajo\n1 litro de caldo\nAceite de oliva\nAlbahaca fresca',
    steps_en: "Roast tomatoes and onion\nBlend with broth\nHeat and season\nServe with basil",
    steps_es: 'Asar los tomates y la cebolla\nLicuar con el caldo\nCalentar y sazonar\nServir con albahaca',
    notes_en: null,
    notes_es: null,
    tags: ['vegano', 'rapido'],
    dish_photo_url: 'https://images.unsplash.com/photo-1547592166-23ac45744acd?w=600',
    notebook_photo_urls: [],
    categories: ['cat-soups'],
    created_by_name: 'Tío Carlos',
    created_at: '2023-05-10',
    is_published: true,
  },
  {
    id: 'r4',
    title_en: 'Garden Salad with Vinaigrette',
    title_es: 'Ensalada del Huerto con Vinagreta',
    description_en: 'Fresh garden salad with a homemade honey vinaigrette.',
    description_es: 'Ensalada fresca del huerto con vinagreta casera de miel.',
    ingredients_en: "Mixed greens\n1 cucumber\n2 tomatoes\n1 carrot\nOlive oil\nHoney\nLemon juice",
    ingredients_es: 'Hojas verdes mixtas\n1 pepino\n2 tomates\n1 zanahoria\nAceite de oliva\nMiel\nJugo de limón',
    steps_en: "Wash and chop all vegetables\nMix olive oil, honey, and lemon\nToss salad with vinaigrette\nServe immediately",
    steps_es: 'Lavar y cortar las verduras\nMezclar aceite, miel y limón\nAliñar la ensalada\nServir inmediatamente',
    notes_en: null,
    notes_es: null,
    tags: ['fresco', 'rapido', 'saludable'],
    dish_photo_url: 'https://images.unsplash.com/photo-1512621776951-a57141f2eefd?w=600',
    notebook_photo_urls: [],
    categories: ['cat-salads'],
    created_by_name: 'Admin',
    created_at: '2024-01-05',
    is_published: true,
  },
  {
    id: 'r5',
    title_en: 'Stuffed Peppers (Beco Chico)',
    title_es: 'Papas Rellenas (Beco Chico)',
    description_en: 'Traditional stuffed peppers from the Beco Chico family recipe.',
    description_es: 'Papas rellenas tradicionales de la receta familiar de Beco Chico.',
    ingredients_en: "6 large potatoes\n300g ground beef\n1 onion\n2 eggs\nBreadcrumbs\nSalt and cumin",
    ingredients_es: '6 papas grandes\n300g de carne molida\n1 cebolla\n2 huevos\nPan rallado\nSal y comino',
    steps_en: "Boil potatoes until tender\nPrepare meat filling with onion and spices\nMash potatoes and form balls\nStuff with meat filling\nCoat in egg and breadcrumbs\nFry until golden",
    steps_es: 'Hervir las papas hasta que estén tiernas\nPreparar el relleno de carne con cebolla y especias\nHacer puré de papas y formar bolas\nRellenar con la carne\nPasar por huevo y pan rallado\nFreír hasta dorar',
    notes_en: null,
    notes_es: 'Receta del Beco Chico. Servir con salsa criolla.',
    tags: ['tradicional', 'familiar'],
    dish_photo_url: 'https://images.unsplash.com/photo-1596797038530-2c107229654b?w=600',
    notebook_photo_urls: [],
    categories: ['cat-meats', 'cat-snacks'],
    created_by_name: 'Abuela Ana',
    created_at: '2023-08-12',
    is_published: true,
  },
  {
    id: 'r6',
    title_en: 'Homemade Bread',
    title_es: 'Pan Casero',
    description_en: 'Simple rustic homemade bread, crispy on the outside and soft inside.',
    description_es: 'Pan casero rústico, crujiente por fuera y suave por dentro.',
    ingredients_en: "3 cups flour\n1 packet yeast\n1 cup warm water\n1 tsp salt\n1 tbsp sugar\n2 tbsp olive oil",
    ingredients_es: '3 tazas de harina\n1 sobre de levadura\n1 taza de agua tibia\n1 cucharadita de sal\n1 cucharada de azúcar\n2 cucharadas de aceite de oliva',
    steps_en: "Mix yeast with warm water and sugar\nAdd flour, salt and oil\nKnead for 10 minutes\nLet rise for 1 hour\nShape and bake at 200°C for 25 minutes",
    steps_es: 'Mezclar la levadura con agua tibia y azúcar\nAgregar harina, sal y aceite\nAmasar 10 minutos\nDejar levar 1 hora\nFormar y hornear a 200°C por 25 minutos',
    notes_en: null,
    notes_es: null,
    tags: ['basico', 'panaderia'],
    dish_photo_url: 'https://images.unsplash.com/photo-1509440159596-0249088772ff?w=600',
    notebook_photo_urls: [],
    categories: ['cat-breads'],
    created_by_name: 'Admin',
    created_at: '2024-02-14',
    is_published: true,
  },
];

export function getCategoryTagClass(categoryId: string): string {
  return sampleCategories.find(c => c.id === categoryId)?.tag_class || 'tag-pantry';
}
