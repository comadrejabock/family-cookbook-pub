# Family Recipe Box

====================================================================
RECETARIO FAMILIAR 
====================================================================

---
SECTION 1 · GOAL & CONTEXT
---

Build a private, bilingual (EN/ES) family cookbook web app called "Recetario Familiar".
The app digitizes handwritten recipes via photo OCR, voice dictation, and manual entry,
stores them with rich metadata, and lets invited family members browse, search, cook with,
and export printable recipe books.

The app must feel like a high-end food magazine meets a digital family scrapbook —
warm, editorial, and tactile. It must NOT look like an admin dashboard.

Tech stack: React + Tailwind CSS + Supabase (auth, database, storage).
Use Google Fonts (Fraunces for headings, Inter for body).
Use Lucide React for icons throughout.
Language stack: i18n with English ("en") and Spanish ("es") UI translations.


---
SECTION 2 · VISUAL THEME — "THE MODERN HERITAGE KITCHEN"
---

Color palette (apply globally via CSS variables):
  --color-bg:          #FAF9F6   ← Linen White; page background
  --color-surface:     #FFFFFF   ← Pure white; cards and panels
  --color-primary:     #2D5A47   ← Forest Green; primary buttons, key headings
  --color-accent:      #D96C4A   ← Warm Terracotta; secondary actions, pills, highlights
  --color-text:        #1A1A1A   ← Near-black body text
  --color-muted:       #6B7280   ← Gray-500; timestamps, metadata
  --color-border:      #E5E1DA   ← Warm gray; card borders
  --shadow-card:       0 4px 16px rgba(0,0,0,0.08)   ← Soft lift

Typography:
  - Headings / recipe titles / app logo: 'Fraunces', serif (weight 600-700)
  - Body, ingredients, steps, labels: 'Inter', sans-serif (weight 400-500)
  - Import both from Google Fonts

Card style (apply to ALL recipe cards, panels, forms):
  background: #FFFFFF
  border-radius: 16px
  box-shadow: 0 4px 16px rgba(0,0,0,0.08)
  border: 1px solid #E5E1DA
  padding: 24px

Tag / pill style:
  border-radius: 9999px
  padding: 4px 12px
  font-size: 12px
  font-weight: 600
  letter-spacing: 0.03em
  Color map by food type (apply consistently):
    Meats     → background #7F1D1D, text #FEE2E2
    Salads    → background #14532D, text #D1FAE5
    Desserts  → background #78350F, text #FEF3C7
    Soups     → background #1E3A5F, text #DBEAFE
    Vegetarian→ background #3B0764, text #F3E8FF
    Pantry tag→ background #D96C4A, text #FFFFFF

Hero/home header:
  Use a warm, blurred rustic kitchen table image as the background of the hero section
  (can be an Unsplash image: https://images.unsplash.com/photo-1556909114-f6e7ad7d3136?w=1600)
  Apply a subtle dark overlay (rgba(0,0,0,0.35)) so text remains legible on top.


---
SECTION 3 · DATA MODEL
---

Use Supabase. Create the following tables:

TABLE: profiles
  id              uuid  PK (references auth.users)
  name            text  NOT NULL
  email           text  NOT NULL
  role            text  NOT NULL  CHECK(role IN ('ADMIN','RECIPE_OWNER','VIEWER'))
  preferred_lang  text  NOT NULL DEFAULT 'es'  CHECK(preferred_lang IN ('en','es'))
  active          boolean NOT NULL DEFAULT true
  avatar_url      text
  created_at      timestamptz DEFAULT now()

TABLE: categories
  id        uuid PK DEFAULT gen_random_uuid()
  name_en   text NOT NULL
  name_es   text NOT NULL
  color_hex text            -- optional accent color per category
  created_at timestamptz DEFAULT now()

Seed categories on first run:
  (Meats/Carnes, Salads/Ensaladas, Desserts/Postres, Soups/Sopas,
   Vegetarian/Vegetariano, Breads/Panes, Drinks/Bebidas, Snacks/Aperitivos)

TABLE: recipes
  id                uuid PK DEFAULT gen_random_uuid()
  title_en          text
  title_es          text
  description_en    text
  description_es    text
  ingredients_en    text  -- CRITICAL: one ingredient per line, newline-separated
  ingredients_es    text  -- CRITICAL: one ingredient per line, newline-separated
  steps_en          text  -- CRITICAL: one step per line, newline-separated
  steps_es          text  -- CRITICAL: one step per line, newline-separated
  notes_en          text
  notes_es          text
  main_language     text  NOT NULL DEFAULT 'es' CHECK(main_language IN ('en','es'))
  tags              text[]   -- array of free-form strings e.g. ["quick","vegetarian"]
  dish_photo_url    text
  notebook_photo_urls text[] DEFAULT '{}'  -- array of storage URLs
  created_by        uuid REFERENCES profiles(id)
  updated_by        uuid REFERENCES profiles(id)
  created_at        timestamptz DEFAULT now()
  updated_at        timestamptz DEFAULT now()
  is_published      boolean DEFAULT true

TABLE: recipe_categories  (junction)
  recipe_id     uuid REFERENCES recipes(id) ON DELETE CASCADE
  category_id   uuid REFERENCES categories(id) ON DELETE CASCADE
  PRIMARY KEY (recipe_id, category_id)

TABLE: book_projects
  id            uuid PK DEFAULT gen_random_uuid()
  name          text NOT NULL
  description   text
  language      text NOT NULL CHECK(language IN ('en','es'))
  cover_image_url text
  created_by    uuid REFERENCES profiles(id)
  created_at    timestamptz DEFAULT now()
  updated_at    timestamptz DEFAULT now()

TABLE: book_project_recipes  (junction with ordering)
  book_project_id uuid REFERENCES book_projects(id) ON DELETE CASCADE
  recipe_id       uuid REFERENCES recipes(id) ON DELETE CASCADE
  position        integer NOT NULL
  PRIMARY KEY (book_project_id, recipe_id)

TABLE: invitations
  id             uuid PK DEFAULT gen_random_uuid()
  email          text NOT NULL
  role_to_assign text NOT NULL CHECK(role_to_assign IN ('ADMIN','RECIPE_OWNER','VIEWER'))
  invited_by     uuid REFERENCES profiles(id)
  token          text UNIQUE NOT NULL
  status         text NOT NULL DEFAULT 'PENDING' CHECK(status IN ('PENDING','ACCEPTED','CANCELLED'))
  created_at     timestamptz DEFAULT now()
  expires_at     timestamptz DEFAULT (now() + interval '7 days')

TABLE: favorites
  user_id    uuid REFERENCES profiles(id) ON DELETE CASCADE
  recipe_id  uuid REFERENCES recipes(id) ON DELETE CASCADE
  created_at timestamptz DEFAULT now()
  PRIMARY KEY (user_id, recipe_id)

IMPORTANT DATA MODEL NOTES:
1. ingredients_en / ingredients_es and steps_en / steps_es are plain text fields where
   each item is separated by a newline character (\n). When rendering, split on \n and
   map to 

 or 

 elements. Never join them into a paragraph.
2. tags is a Postgres text[] array to allow indexed full-text and array-contains queries.
3. The favorites table is new (not in v1) — it powers the "Favoritos" nav section.
4. book_project_recipes.position enables drag-and-drop ordering of recipes in a book.
5. Enable Row Level Security (RLS) on all tables. Policies detailed in Section 6.


---
SECTION 4 · PANTRY MATCHER — INGREDIENT NORMALIZATION (CRITICAL)
---

The pantry feature requires robust ingredient matching. Because ingredients are stored
as free text (e.g. "2 cups all-purpose flour"), matching must normalize both sides.

Implement this helper function (use it in the PantryMatcher component):

```typescript
// src/lib/pantryMatcher.ts

export interface RecipeMatch {
  recipeId: string;
  title: string;
  dishPhotoUrl?: string;
  score: number;           // 0-100
  totalIngredients: number;
  missingIngredients: string[];
  tier: 'READY' | 'ALMOST' | 'STORE_RUN' | 'NO_MATCH';
}

/**
 * Strips quantities, units, and punctuation to get the core ingredient name.
 * e.g. "2 cups all-purpose flour" → "flour"
 *      "1 kg de pollo" → "pollo"
 */
export function normalizeIngredient(raw: string): string {
  return raw
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')      // strip accents
    .replace(/\d+[\d/.,]*\s*/g, '')       // strip numbers/fractions
    .replace(/\b(cups?|tbsp?|tsp?|oz|lb|kg|g|ml|l|tazas?|cucharadas?|cucharitas?|gramos?|litros?)\b/g, '')
    .replace(/[^a-z\s]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function matchRecipesToPantry(
  recipes: Array<{
    id: string;
    title_en: string | null;
    title_es: string | null;
    ingredients_en: string | null;
    ingredients_es: string | null;
    dish_photo_url?: string | null;
  }>,
  pantryItems: string[],   // raw strings typed by user
  lang: 'en' | 'es'
): RecipeMatch[] {
  const normalizedPantry = pantryItems.map(normalizeIngredient).filter(Boolean);

  return recipes
    .map(recipe => {
      const rawIngredients = lang === 'en'
        ? (recipe.ingredients_en || recipe.ingredients_es || '')
        : (recipe.ingredients_es || recipe.ingredients_en || '');

      const ingredientLines = rawIngredients
        .split('\n')
        .map(s => s.trim())
        .filter(Boolean);

      const totalIngredients = ingredientLines.length;
      if (totalIngredients === 0) return null;

      const missingIngredients = ingredientLines.filter(line => {
        const normalized = normalizeIngredient(line);
        return !normalizedPantry.some(p =>
          normalized.includes(p) || p.includes(normalized)
        );
      });

      const matchCount = totalIngredients - missingIngredients.length;
      const score = Math.round((matchCount / totalIngredients) * 100);

      let tier: RecipeMatch['tier'];
      if (missingIngredients.length === 0) tier = 'READY';
      else if (missingIngredients.length <= 2) tier = 'ALMOST';
      else if (matchCount > 0) tier = 'STORE_RUN';
      else tier = 'NO_MATCH';

      return {
        recipeId: recipe.id,
        title: lang === 'en' ? (recipe.title_en || recipe.title_es || '') : (recipe.title_es || recipe.title_en || ''),
        dishPhotoUrl: recipe.dish_photo_url || undefined,
        score,
        totalIngredients,
        missingIngredients,
        tier,
      };
    })
    .filter((r): r is RecipeMatch => r !== null && r.tier !== 'NO_MATCH')
    .sort((a, b) => b.score - a.score);
}
```

Use matchRecipesToPantry() inside the PantryDrawer component (see Section 7).
Fetch ALL recipes (id, title_en, title_es, ingredients_en, ingredients_es, dish_photo_url)
once on mount (or when pantry changes) and run this function client-side.


---
SECTION 5 · INGREDIENT SCALING HELPER
---

Implement this helper so the recipe detail page can scale quantities:

```typescript
// src/lib/ingredientScaler.ts

/**
 * Scales numeric quantities in an ingredient string by a multiplier.
 * e.g. scaleIngredient("2 cups flour", 2) → "4 cups flour"
 *      scaleIngredient("1/2 tsp salt", 2) → "1 tsp salt"
 */
export function scaleIngredient(line: string, multiplier: number): string {
  return line.replace(
    /(\d+)\s*\/\s*(\d+)|\d+\.?\d*/g,
    (match, num, den) => {
      if (num && den) {
        const result = (parseInt(num) / parseInt(den)) * multiplier;
        // Return as fraction if clean, else decimal
        return result % 1 === 0 ? String(result) : result.toFixed(2);
      }
      const result = parseFloat(match) * multiplier;
      return result % 1 === 0 ? String(result) : result.toFixed(2);
    }
  );
}

export function scaleIngredientsList(raw: string, multiplier: number): string {
  return raw.split('\n').map(line => scaleIngredient(line, multiplier)).join('\n');
}
```

In the Recipe Detail page, add a scale selector component:
  [½×]  [1×]  [2×]  [3×]
Forest Green for the active multiplier button, outlined for inactive.
When a multiplier is selected, apply scaleIngredientsList to ingredients before rendering.
Default multiplier is 1×.


---
SECTION 6 · AUTHENTICATION, ROLES & PERMISSIONS
---

Authentication:
- Use Supabase Auth with email+password ONLY.
- NO public sign-up form. The sign-up page must not exist or must be disabled.
- The only way to create an account is via an invitation link.
- The login page (/login) shows only: logo, email field, password field, "Sign in" button.
  Style it warmly: linen background, centered card with the Forest Green brand.

Roles (stored in profiles.role):
  ADMIN        → Full access: manage users, all recipes, all books, categories, invitations.
  RECIPE_OWNER → Can add/edit their own recipes, create their own books, invite VIEWER/RECIPE_OWNER.
  VIEWER       → Read-only: browse, search, use Pantry, view/print books.

Invitation flow:
  1. ADMIN (or RECIPE_OWNER) opens "Invite User" modal: enters email, selects role.
  2. System inserts a row in invitations with a generated token (uuid).
  3. System sends email via Supabase Email (or a simple mailto: link in dev mode) with:
     URL: /accept-invite?token={token}
  4. Invitee opens /accept-invite?token={token}:
     - Page validates token is PENDING and not expired.
     - Shows a simple form: Name, Password, Preferred Language (EN/ES), "Create Account".
     - On submit: create Supabase auth user, insert profiles row, mark invitation ACCEPTED.
  5. If token is invalid or expired, show a friendly error with a "Contact the admin" message.

Supabase RLS policies (implement all of these):
  profiles:   SELECT allowed for all authenticated users.
              UPDATE allowed only for own row or ADMIN.
  recipes:    SELECT allowed for all authenticated users (active=true).
              INSERT allowed for ADMIN and RECIPE_OWNER.
              UPDATE allowed for ADMIN or row's created_by = auth.uid().
              DELETE allowed for ADMIN or row's created_by = auth.uid().
  categories: SELECT all authenticated. INSERT/UPDATE/DELETE only ADMIN.
  book_projects: SELECT all authenticated.
                 INSERT/UPDATE/DELETE for ADMIN or created_by = auth.uid().
  book_project_recipes: same as book_projects.
  invitations: SELECT/INSERT for ADMIN and RECIPE_OWNER. UPDATE/DELETE for ADMIN only.
  favorites:  Full access only for own rows (user_id = auth.uid()).


---
SECTION 7 · PAGE STRUCTURE & NAVIGATION
---

Routes:
  /login                   → Login page
  /accept-invite           → Accept invitation page
  /                        → Home / Explore (recipe discovery)
  /recipes/new             → Add recipe (ADMIN, RECIPE_OWNER only)
  /recipes/:id             → Recipe detail view
  /recipes/:id/edit        → Edit recipe (ADMIN or creator only)
  /books                   → My Books list
  /books/new               → Create book
  /books/:id               → Book detail + recipe ordering
  /books/:id/print         → Print-optimized view
  /admin                   → Admin panel (ADMIN only)
  /profile                 → User profile + language settings

Navigation bar (visible on all authenticated pages):
  Left:  "Recetario Familiar" logo (Fraunces serif, Forest Green)
  Center (desktop): Recetas | Favoritos | Mis Libros
  Right: [Pantry button (terracotta pill, labeled "La despensa" / "Pantry")]
         [User avatar dropdown → Perfil / Profile, Configuración, Cerrar sesión]
         [Admin badge link → only for ADMIN role]
  Mobile: hamburger menu that reveals the same items as a full-screen drawer.

The navigation bar background is #FAF9F6 with a subtle bottom border (#E5E1DA).
Active nav link: underlined with Forest Green color.


---
SECTION 8 · HOME / EXPLORE PAGE
---

Layout (top to bottom):

1. HERO SECTION
   Full-width, ~280px tall.
   Background: rustic kitchen table image (see Section 2) with dark overlay.
   Center-aligned content:
   - App logo "Recetario Familiar" in Fraunces serif, white, 36px.
   - Subtitle in Inter, white, 14px. (EN: "A family's culinary legacy." / ES: "El legado culinario de la familia.")
   - Main search bar below: white rounded pill, placeholder "Buscar recetas…" / "Search recipes…"
     Width: 480px max on desktop, full width on mobile.
     On submit/type: filters the recipe grid below in real time.
   - "La despensa / Pantry" button: Terracotta pill next to or below search bar.
     Clicking opens the Pantry Drawer from the right side.

2. CATEGORY QUICK-FILTER STRIP
   Horizontal scroll row of category chips below the hero.
   Each chip: category name (in user's language), colored background per category type.
   "All" chip first (Forest Green).
   Clicking a chip filters the grid to that category. Multi-select supported.

3. RECIPE GRID
   Masonry or CSS grid layout (2 cols mobile, 3 cols tablet, 4 cols desktop).
   Vary card heights slightly by showing/hiding description based on available data.
   Each recipe card shows:
   - Dish photo (if available) or a warm placeholder illustration (SVG of a fork+leaf).
   - Recipe title (Fraunces serif, 16px, Forest Green).
   - 1–3 category/tag pills (colored per type).
   - One-line description (if available), truncated to 1 line.
   - "Added by [Name], [Year]" in muted gray, 11px.
   - Heart icon (top-right corner) to toggle favorite. Filled Terracotta if favorited.
   - On hover: card lifts slightly (transform: translateY(-2px), shadow increases).
   - Clicking a card navigates to /recipes/:id.

4. PANTRY DRAWER (right-side panel, overlaid on the page)
   Triggered by "La despensa / Pantry" button. Slides in from right.
   Width: 420px on desktop, full screen on mobile.
   Background: #FAF9F6. Has a close (X) button top-right.

   Header:
   - Title: "La despensa" / "Pantry" — Fraunces serif, Forest Green, 24px.
   - Subtitle: "¿Qué tienes en la cocina hoy?" / "What do you have in your kitchen today?" — Inter, muted.

   Ingredient Input:
   - Text input with Search icon, placeholder: "Añade ingredientes (ej: pollo)…" / "Add ingredients (e.g. chicken)…"
   - On Enter or comma: add the typed ingredient as a Terracotta pill below.
   - Pills: "ingredient name × " — clicking × removes it.
   - "Limpiar todo / Clear all" text button below pills.

   Results (displayed below the input area, scrollable):
   Fetch all recipes and run matchRecipesToPantry() with the current pantry list.
   Group results into three tiers:

   TIER 1: "✓ Listos para cocinar" / "✓ Ready to Cook"
     Section header in Forest Green, bold.
     Cards: white, green-left-border (4px), green check icon, score badge "100%".
     Show recipe thumbnail (60×60px), title, short description.

   TIER 2: "⚡ Casi listos" / "⚡ Almost There"
     Section header in Terracotta, bold.
     Cards: white, terracotta-left-border (4px).
     Show thumbnail, title, score badge (e.g. "80%") in orange.
     Below title: "Falta: [parsley, caldo]" / "Missing: [parsley, broth]"
     — missing ingredients in red-tinted text, comma-separated.

   TIER 3: "🛒 Necesita una visita a la tienda" / "🛒 Needs a Store Run"
     Section header in muted gray, smaller.
     Collapsed by default — show "Ver X recetas / View X recipes" toggle button.
     When expanded: show cards muted (opacity 0.7), score badge, missing ingredients list.

   Bottom button: "Ver todas las recetas coincidentes / View all matching recipes"
   → Terracotta pill, full-width. Closes drawer and applies pantry as a filter on the main grid.

   If pantry is empty: show an illustrated empty state ("Agrega ingredientes para empezar…").
   If no matches found: show "No encontramos recetas. ¡Intenta con otros ingredientes!" with a small illustration.


---
SECTION 9 · ADD / EDIT RECIPE PAGE
---

This page is accessible only to ADMIN and RECIPE_OWNER roles.
The default input method shown first is Photo OCR.

Page layout: single-column, centered, max-width 720px, on #FAF9F6 background.
Page title: "Nueva Receta de Familia" / "New Family Recipe" — Fraunces serif, Forest Green.

INPUT METHOD SELECTOR (top of page):
Three tabs: [📷 From Photo] [🎙 Voice Dictation] [✏️ Type Manually]
Active tab: Forest Green underline.

─── TAB 1: FROM PHOTO (OCR) ───

Step 1 — Upload photos:
  Large drag-and-drop zone: dashed border (#D96C4A), rounded, 200px tall.
  Label: "Arrastra las fotos del cuaderno o haz clic para seleccionar" /
         "Drag notebook photos here or click to select"
  Supports multiple files (JPG, PNG, HEIC). Show thumbnails of uploaded images in a row.

Step 2 — Extract:
  "Extraer receta / Extract Recipe" button (Forest Green, full-width).
  On click: send each image to the Anthropic Vision API (or Supabase Edge Function)
  with this system prompt:
  ───────────────────────────────────────────────────────────────────────
  You are a recipe extraction assistant. Given an image of a handwritten recipe,
  extract and return a valid JSON object with this exact structure:
  {
    "detected_language": "en" or "es",
    "title": "string",
    "description": "string or null",
    "ingredients": ["one ingredient per array item, preserving quantities"],
    "steps": ["one step per array item, in order"],
    "notes": "string or null"
  }
  Rules:
  - Preserve original quantities and units exactly as written.
  - Each ingredient must be a separate array item. Never merge them.
  - Each step must be a separate array item. Never merge them.
  - Personal annotations, source references, or cooking tips go into "notes".
  - If the recipe is in Spanish, output field values in Spanish. Same for English.
  - Return ONLY the JSON object, no markdown, no explanation.
  ───────────────────────────────────────────────────────────────────────
  While processing: show a spinner with text "Analizando tu receta…" / "Analyzing your recipe…"

Step 3 — Review & fill (same layout as manual form below, pre-populated from OCR output):
  Display a success banner: "¡Receta extraída! Revisa y edita antes de guardar." /
                            "Recipe extracted! Review and edit before saving."

─── TAB 2: VOICE DICTATION ───

Use the useSpeechToText hook (see Section 18).
Language for recognition: user's preferredLanguage mapped to 'es-ES' or 'en-US'.

Layout — a single centered card with:
  1. Large animated microphone icon (60px). Forest Green when idle, pulsing Terracotta when active.
  2. Status text below icon:
     Idle:      "Presiona el micrófono y dicta tu receta" / "Press the mic and dictate your recipe"
     Listening: "Escuchando… habla ahora" / "Listening… speak now" (with pulse animation)
  3. Start/Stop button: large, full-width. Forest Green = "Iniciar / Start", Terracotta = "Detener / Stop".
  4. Transcript area: read-only textarea showing the captured text in real time.
  5. "Usar este texto / Use this text" button (Forest Green) — copies transcript
     into the manual form fields (Tab 3), then switches to Tab 3 for review and editing.

DICTATION GUIDANCE shown above the mic (italic, muted):
  ES: "Tip: dicta ingrediente por ingrediente y di 'siguiente' para pasar al siguiente campo."
  EN: "Tip: dictate one ingredient at a time and say 'next' to move to the next field."

On browser not supporting Web Speech API: show the warning toast (see Section 18)
and disable the Start button with label "No disponible en este navegador / Not available in this browser".

─── TAB 3: MANUAL ENTRY (and shared form after OCR or Voice) ───

The form has 4 card-based sections:

SECTION A — "Información General / Recipe Info" (white card):
  - Recipe title (text input, large, Fraunces font hint, required)
  - Short description (textarea, optional, 2 rows)
  - Categories (multi-select combobox — search + select from categories table)
  - Tags (multi-select combobox with free-text creation — type + Enter adds tag)
    Selected values render as colored pills below the input.
  - Language note: if user's preferredLanguage is "es", the title and description
    are stored as title_es and description_es. Show a small "(ES)" badge.
    Provide a "Añadir versión en inglés / Add English version" expandable area
    to optionally fill title_en and description_en.

SECTION B — "Ingredientes / Ingredients" (white card):
  - Large textarea (min 8 rows).
  - Helper text below input: "Un ingrediente por línea (ej: 2 tazas de harina)" /
    "One ingredient per line (e.g.: 2 cups flour)"
  - Character count below.
  - Language note: shows "(ES)" or "(EN)" badge matching primary language.
  - Expandable "Traducción / Translation" area:
    - Contains a second textarea for the other language.
    - "Traducir automáticamente / Auto-translate" button calls Claude API to translate.
    - CRITICAL: translation must preserve one-ingredient-per-line format.

SECTION C — "Pasos / Steps" (white card):
  - Large textarea (min 8 rows).
  - Helper text: "Un paso por línea" / "One step per line"
  - Same expandable translation area as ingredients.
  - CRITICAL: translation must preserve one-step-per-line format.

SECTION D — "Notas y Fotos / Notes & Photos" (white card):
  - Notes textarea (optional). Label: "Notas personales, fuente, tips…"
  - Dish Photo: single image upload (optional). Shows thumbnail after upload.
  - Notebook photos: shown from OCR tab if applicable, or uploadable here too.
    Displayed as a small grid of thumbnails.

BOTTOM ACTION BAR (sticky on desktop):
  [Cancel / Cancelar]  [Save Recipe / Guardar Receta ▶]
  Save button: Forest Green background, white text, disabled until title + ingredients + steps have content.

Validation on save:
  - At least one of title_en or title_es must be non-empty.
  - At least one of ingredients_en or ingredients_es must be non-empty.
  - At least one of steps_en or steps_es must be non-empty.
  - Show inline error messages below failing fields in red.


---
SECTION 10 · RECIPE DETAIL VIEW
---

URL: /recipes/:id
Layout: max-width 800px, centered, #FAF9F6 background.

TOP SECTION:
  - Recipe title (Fraunces, 32px, Forest Green).
  - Subtitle/description below, Inter, muted.
  - Tag pills (colored per type) in a row.
  - "Added by [Name], [Year]" — small, muted.
  - Action row (right-aligned):
    [♡ Favorite]  [EN/ES Toggle]  [🍳 Cooking Mode]
    For ADMIN or recipe creator: [✏️ Edit]  [🗑 Delete]

HERITAGE SECTION ("Del cuaderno / From the notebook"):
  Only shown if notebook_photo_urls is not empty.
  Display photos in a 3-column thumbnail grid.
  Each thumbnail: rounded, shadow, clicking opens a full-screen lightbox/modal.
  Label: "Del cuaderno / From the notebook" in Fraunces, small, muted.

DISH PHOTO:
  If dish_photo_url exists: show as a large rounded hero image (full width, max 400px tall).
  If absent: show a warm SVG placeholder (a stylized bowl illustration or fork+leaf).

INGREDIENTS SECTION (white card):
  Title: "Ingredientes / Ingredients" in Fraunces, Forest Green.
  Scale selector: [½×]  [1×]  [2×]  [3×] — active in Forest Green.
  Render ingredients as a vertical bullet list (•), one per line.
  Apply scaleIngredientsList() based on selected multiplier.
  In Cooking Mode: each bullet becomes a checkbox. Clicking strikes through the line.

STEPS SECTION (white card):
  Title: "Instrucciones / Steps" in Fraunces, Forest Green.
  Render steps as a numbered list (1., 2., 3., …) with generous spacing (margin-bottom: 16px).

NOTES SECTION (white card, only if notes exist):
  Title: "Notas / Notes" in Fraunces, muted tone.
  Render as plain paragraph text, italic, muted color.

COOKING MODE behavior (activated by "🍳 Cooking Mode" button):
  - Overlay: semi-transparent dark backdrop (rgba(0,0,0,0.6)) covers the whole page.
  - Center a single white floating panel (max-width 600px, high contrast).
  - Font sizes: ingredient lines → 20px. Step lines → 22px.
  - Ingredients: rendered as interactive checkboxes. Tapping toggles line-through and muted color.
  - Steps: numbered, extra spacing, clearly legible.
  - A large "✕ Salir del modo cocina / Exit Cooking Mode" button at the bottom.
  - Scale selector remains visible in Cooking Mode.

EN/ES TOGGLE behavior:
  - Toggle button in the action row switches between EN and ES content.
  - When toggled: swap title, description, ingredients, steps, notes to the other language version.
  - Layout does not change — only text content swaps.
  - If the other-language version is empty, show a subtle banner:
    "Esta versión aún no está traducida. / This version is not yet translated."
    With a "Traducir / Translate" button that calls the Claude API to auto-translate.


---
SECTION 11 · SEARCH & FILTERS PAGE (/recipes)
---

Layout: sidebar (desktop) or top-filter drawer (mobile).

SEARCH BAR (full width, prominent):
  Placeholder: "Buscar por título, ingrediente, etiqueta…" / "Search by title, ingredient, tag…"
  Searches across: title (in user's language), description, ingredients text, tags array, notes.
  Real-time search with 300ms debounce.
  Powered by Supabase full-text search or ilike queries.

FILTERS PANEL (sidebar on desktop, collapsible on mobile):
  1. Categories: searchable multi-select combobox. Selected values as pills with × to remove.
  2. Tags: searchable multi-select combobox. Selected values as pills.
  3. Author: dropdown of all profile names.
  4. Sort by: dropdown — "Newest", "Oldest", "A–Z", "Z–A".
  "Clear all filters" link below. Filters update grid in real time.

RESULTS GRID: same masonry card layout as Home (Section 8 Step 3).
Show result count: "X recetas encontradas / X recipes found" above the grid.
Empty state: warm illustration + "No encontramos recetas con esos filtros." + "Limpiar filtros" button.


---
SECTION 12 · BOOKS / PRINTABLE COOKBOOK
---

/books page:
  Title: "Mis Libros / My Books" in Fraunces.
  Show book projects as horizontal cards: cover image thumbnail, name, language badge (EN/ES),
  recipe count, "Added by [Name]".
  [+ New Book / + Nuevo Libro] button (Forest Green) — only for ADMIN and RECIPE_OWNER.

/books/new — Create Book:
  Form: Name (required), Description, Language (EN or ES), optional cover image upload.

/books/:id — Book Detail:
  Header: book name, description, language badge, "Print" button.
  Recipe list: ordered, draggable (drag-and-drop to reorder).
  [+ Add Recipes] button → opens a modal with a searchable recipe multi-select.
  Remove recipe button (×) per row.

/books/:id/print — Print View:
  Apply @media print styles. No navigation bar. No interactive elements.
  Layout (A4-friendly):
    Page 1: Cover — Book name (Fraunces, large), description, optional cover image.
    Page 2: Table of Contents — numbered list of recipe titles.
    Following pages: one recipe per "page break" section.
      Each recipe: title (Fraunces, 24px), description, ingredients as bullets,
      steps as numbered list, notes in italics.
      Only show the language matching book_projects.language.
  Print button: uses window.print(). The print stylesheet hides all UI chrome.


---
SECTION 13 · ADMIN PANEL (/admin)
---

Accessible only to ADMIN role. If non-admin tries to access, redirect to /.

Tabs:
  1. Users — Table: name, email, role badge, language, active toggle, "Change role" dropdown, "Deactivate" button.
  2. Invitations — Table: email, role, status badge, invited by, expiry. "Cancel" button for PENDING.
     [+ Invite User] button → modal: email field, role dropdown, "Send Invite".
  3. Categories — List of categories with name_en and name_es, color swatch.
     [+ Add Category] and edit/delete per row (with confirmation modal for delete).

User profile /profile:
  - Edit name, avatar, preferred language.
  - Change password (Supabase auth).
  - "Invite a friend" shortcut (if ADMIN or RECIPE_OWNER).


---
SECTION 14 · INTERNATIONALIZATION (i18n)
---

Use react-i18next (or a simple context-based i18n system).
Every UI label, button, placeholder, error message, and empty state must have EN and ES versions.
The user's preferredLanguage (from profiles table) sets the UI language on login.
Provide a language toggle in the profile settings and in the nav (a small EN/ES flag/button).

Key translations to include (sample):
  "search_placeholder" → EN: "Search recipes…" / ES: "Buscar recetas…"
  "pantry_title"       → EN: "Pantry" / ES: "La despensa"
  "pantry_subtitle"    → EN: "What do you have in your kitchen today?" / ES: "¿Qué tienes en la cocina hoy?"
  "ready_to_cook"      → EN: "Ready to Cook" / ES: "Listos para cocinar"
  "almost_there"       → EN: "Almost There" / ES: "Casi listos"
  "store_run"          → EN: "Needs a Store Run" / ES: "Necesita una visita a la tienda"
  "cooking_mode"       → EN: "Cooking Mode" / ES: "Modo cocina"
  "missing_ingredient" → EN: "Missing:" / ES: "Falta:"
  "added_by"           → EN: "Added by {name}, {year}" / ES: "Añadida por {name}, {year}"
  "scale_half"         → EN: "½×" / ES: "½×"
  "no_translation"     → EN: "Not yet translated." / ES: "Sin traducción aún."


---
SECTION 15 · EDGE CASES & VALIDATIONS
---

1. OCR failure: if the API returns an error or invalid JSON, show:
   "No pudimos leer la imagen. Por favor intenta con mejor iluminación o escríbela manualmente."
   Keep uploaded images visible. Allow user to fall back to manual entry without losing photos.

2. Empty pantry: show illustrated empty state in drawer. Disable "Find Recipes" button.

3. Recipe with no ingredients: exclude from Pantry matching entirely.

4. Translation missing: on recipe detail, if the toggled language has no content,
   show the "Traducir / Translate" banner (see Section 10).

5. Invitation expiry: if token is older than 7 days or status !== 'PENDING',
   show "Este enlace ha expirado. Pide una nueva invitación." / "Link expired. Ask for a new invite."

6. Delete recipe with book associations: show warning modal —
   "Esta receta está en [N] libro(s). ¿Seguro que quieres eliminarla?" Confirm required.

7. Deactivated user: if profiles.active = false, Supabase sign-in still works but
   the app should check active on every auth-gated route and redirect to a
   "Tu cuenta está desactivada. Contacta al administrador." page.

8. Image upload size: limit uploads to 10MB per image. Show error if exceeded.

9. Book with 0 recipes: disable "Print" button, show tooltip "Añade al menos una receta / Add at least one recipe."

10. Ingredient scaling: if a line contains no numeric value, return it unchanged.
    Never modify non-numeric text.

11. Search with no results: show warm illustrated empty state (not a bare "No results" text).

12. Concurrent edit conflict: if two users edit the same recipe, last-write-wins
    (Supabase default). No conflict UI needed in v1.


---
SECTION 16 · NON-FUNCTIONAL REQUIREMENTS
---

- Responsive: mobile-first. All pages must work on 375px width (iPhone SE) and up.
- Performance: recipe list should paginate or lazy-load (20 per page) to keep initial load fast.
- Accessibility: all interactive elements must have aria-labels. Color contrast must meet WCAG AA.
- Voice dictation: implemented via the browser-native Web Speech API (no paid service).
  Works best in Chrome and Edge. Graceful degradation for unsupported browsers (toast message).
- No public sign-up. The /register or /signup route must not exist or must redirect to /login.
- All user-facing copy must be neutral (no hardcoded "Grandma", "Mom", etc.
  Family references may only appear in user-generated recipe titles and descriptions).
- PWA-ready: add a basic web manifest so the app can be saved to home screen.
- Image storage: use Supabase Storage buckets — "dish-photos" and "notebook-photos" — with private access for active signed-in members.


---
SECTION 17 · SEED DATA (for development and demo)
---

Seed the following on first run or via a Supabase migration:

1 ADMIN user:
  name: Admin
  role: ADMIN
  preferred_lang: es

3 sample recipes (in Spanish, with ingredients as newline-separated text):
  Recipe 1: "Tarta de Manzana (Tía Elena)"
    categories: Desserts
    tags: ["clasica", "postres", "familiar"]
    ingredients_es: "2 tazas de harina\n1 taza de azúcar\n6 manzanas grandes\n1 lámina de hojaldre\n1 pizca de sal"
    steps_es: "Precalentar el horno a 180°C\nPelar y cortar las manzanas\nMezclar la harina con el azúcar y la sal\nExtender el hojaldre en el molde\nAgregar las manzanas encima\nHornear 35 minutos"
    notes_es: "Receta clásica de la familia. Mejor tibia con helado."

  Recipe 2: "Pollo a la Crema"
    categories: Meats
    tags: ["cremoso", "familiar", "cena"]
    ingredients_es: "500g de pechuga de pollo\n1 taza de crema de leche\n1 cebolla\n2 dientes de ajo\nSal y pimienta\nPerejil fresco"
    steps_es: "Cortar el pollo en trozos\nSofreír la cebolla y el ajo\nAgregar el pollo y sellar\nVerter la crema y cocinar 15 minutos\nSazonar y decorar con perejil"

  Recipe 3: "Sopa de Tomate"
    categories: Soups
    tags: ["vegano", "rapido"]
    ingredients_es: "4 tomates maduros\n1 cebolla\n2 dientes de ajo\n1 litro de caldo\nAceite de oliva\nAlbahaca fresca"
    steps_es: "Asar los tomates y la cebolla\nLicuar con el caldo\nCalentar y sazonar\nServir con albahaca"

---
SECTION 18 · SPEECH-TO-TEXT (VOICE DICTATION) — WEB SPEECH API
---

Implement voice dictation using the browser-native Web Speech API.
NO external libraries, NO API keys, NO paid services required.
This runs entirely client-side inside Chrome/Edge (best support) and modern browsers.

WHERE TO ADD THE MICROPHONE BUTTON:
Add a microphone (🎙) icon button next to each of the following fields in the
Add/Edit Recipe form (Sections B and C):
  - Ingredients textarea
  - Steps textarea
  - Notes textarea
Also add it to any free-text input where the user types content (not dropdowns or titles).

IMPLEMENTATION — use this hook exactly:

```typescript
// src/hooks/useSpeechToText.ts
import { useState, useRef, useCallback } from 'react';

interface UseSpeechToTextOptions {
  lang?: string;           // 'es-ES' or 'en-US' based on user's preferredLanguage
  onResult: (transcript: string) => void;
  onError?: (error: string) => void;
}

export function useSpeechToText({ lang = 'es-ES', onResult, onError }: UseSpeechToTextOptions) {
  const [isListening, setIsListening] = useState(false);
  const recognitionRef = useRef<SpeechRecognition | null>(null);

  const startListening = useCallback(() => {
    const SpeechRecognition =
      (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;

    if (!SpeechRecognition) {
      onError?.('Speech recognition is not supported in this browser. Please use Chrome or Edge.');
      return;
    }

    const recognition = new SpeechRecognition();
    recognition.lang = lang;
    recognition.continuous = true;       // keeps recording until stopped
    recognition.interimResults = false;  // only final, confirmed results

    recognition.onresult = (event: SpeechRecognitionEvent) => {
      const transcript = Array.from(event.results)
        .map(result => result[0].transcript)
        .join('\n');                      // each utterance on its own line (perfect for steps/ingredients)
      onResult(transcript);
    };

    recognition.onerror = (event: SpeechRecognitionErrorEvent) => {
      setIsListening(false);
      onError?.(event.error);
    };

    recognition.onend = () => setIsListening(false);

    recognitionRef.current = recognition;
    recognition.start();
    setIsListening(true);
  }, [lang, onResult, onError]);

  const stopListening = useCallback(() => {
    recognitionRef.current?.stop();
    setIsListening(false);
  }, []);

  return { isListening, startListening, stopListening };
}
```

HOW TO USE IT IN THE FORM:
When the mic button is clicked, call startListening().
Append the returned transcript to the current textarea value (do not replace it).
Each recognized utterance appends on a new line — this naturally produces
the one-ingredient-per-line / one-step-per-line format we require.
While listening: mic button turns Terracotta and pulses (CSS animation: pulse 1s infinite).
Clicking again: calls stopListening().

LANGUAGE: pass the user's preferredLanguage mapped as:
  'es' → lang: 'es-ES'
  'en' → lang: 'en-US'

BROWSER SUPPORT WARNING:
If window.SpeechRecognition and window.webkitSpeechRecognition are both undefined,
show a non-blocking toast notification:
  ES: "La dictación por voz requiere Chrome o Edge. Puedes escribir manualmente."
  EN: "Voice dictation requires Chrome or Edge. You can type manually instead."
Do NOT disable or hide the button — just show the toast on click.

COOKING MODE — "NEXT STEP" VOICE COMMAND (bonus):
In Cooking Mode (Section 10), also activate a passive voice listener that responds
to the spoken phrase "siguiente" (ES) or "next" (EN) to advance to the next step
in the steps list. Highlight the current step with a Forest Green left border.
This is an enhancement — implement only if it does not complicate the core features.


The first admin user is created manually in Supabase Auth. Credentials are never stored in the code.

VISUAL REFERENCE IMAGES ATTACHED:

Two mockup images are attached to this prompt. Use them as the primary visual reference for layout, spacing, component style, and overall aesthetic. 
Image 1 (mobile screens): Shows the Add Recipe form, Advanced Search/Filter page, Recipe Detail view, and User Profile screen. Use these for component layout, card structure, typography hierarchy, and the warm color palette.
Image 2 (desktop + Pantry Drawer): Shows the full desktop layout with the "Tu Despensa" pantry drawer open on the right side. Use this as the definitive reference for the Pantry Drawer UI, the tiered match results (Listos / Casi Listos), the ingredient pills, and the overall desktop grid layout.
Where the mockups conflict with the written spec, the WRITTEN SPEC takes priority (e.g. exact colors, copy, data model). Use the images for spatial layout and visual feel only.

====================================================================
END OF PROMPT
====================================================================

This project was built with [Lovable](https://lovable.dev).

**Live app**: https://sandyscookbook.lovable.app

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/ae94c168-a976-4ea5-a3e2-9bbe496b0295).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```
