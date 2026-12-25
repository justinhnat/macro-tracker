# Macros: personal food and macro tracker

Mobile-first PWA for logging food fast, tracking calories, protein, carbs and fat against lifting-day and rest-day goals, with cloud sync between phone and computer.

**Setup: see [docs/SETUP.md](docs/SETUP.md).**

## Features
- Tap + on a food to log your usual amount (with Undo). Tap its name for servings, grams, meal, favorite, pin, edit.
- Breakfast, lunch, dinner and snacks; edit servings, move between meals, remove.
- 546 starter foods, your own custom foods, USDA search, and a Dining Hall section for Penn State items you save once and reuse.
- Pinned foods first (you set the order), then favorites, then what you log most.
- Saved meals: log a meal, tap "Save meal", reuse it with one tap.
- Lifting / rest day toggle with separate goals; daily creatine check.
- Thermometer bars: blue = under, green = within your tolerance (default ±5%), red = over. White tick = goal. Protein counts as a minimum.
- New day at local midnight; nothing is deleted. History with date navigation, editing past days, weekly and monthly averages.
- Supabase Auth (Google or email magic link), row-level security, realtime sync, offline app shell and cached data.

## Stack
React 19 + Vite + TypeScript + Tailwind 4, TanStack Query (cached to the device), vite-plugin-pwa, Supabase (Postgres, Auth, RLS, Realtime, Edge Functions), Vercel.

## Project layout
```
src/
  App.tsx              tabs, auth gate, midnight rollover
  lib/api.ts           all database reads/writes (React Query hooks)
  lib/realtime.ts      live sync between devices
  lib/macros.ts        totals, goal status, averages
  pages/               Today, AddFood, History, Settings
  components/          MacroBar (thermometer), FoodCard, sheets
  index.css            design tokens: colors, radii, animation timing
supabase/
  migrations/          schema + RLS, starter foods (run in order)
  functions/food-search  USDA search Edge Function
  seed/foods.csv       edit this, then: python3 scripts/gen_seed.py
  tests/               RLS and API tests used during development
```

## Scripts
- `npm run dev`: local dev server
- `npm run build`: typecheck and production build
- `npm test`: unit and screen tests

## Later
- Barcode scanning: `foods.barcode` is already in the schema; add a scanner component and look up by barcode.
- Penn State menu import: the menu page asks automated tools not to read it, so the app links to it instead of scraping it.
