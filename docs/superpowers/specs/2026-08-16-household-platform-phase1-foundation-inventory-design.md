# Household Platform — Phase 1: Foundation + Home Inventory

Status: Approved
Date: 2026-08-16

## Context

A two-physician household needs a low-friction way to track what's on hand
(pantry/fridge/freezer/household supplies), generate grocery lists, and
save/design recipes. These three areas share a data model (inventory items,
recipe ingredients, and grocery list items all reference the same underlying
"things"), so this is being built as one system in three phases rather than
three separate apps.

- **Phase 1 (this spec):** Foundation (auth, deployment, data model) + Home
  Inventory (including receipt/photo import) + Appliance tracking.
- **Phase 2 (future):** Grocery List — auto-generated from inventory items
  marked low/out, plus a simple saved store directory (name/address/hours) so
  list items can be tagged with a preferred store.
- **Phase 3 (future):** Recipes — save/design recipes, plus recipe
  suggestions driven by current inventory (pantry/fridge/freezer) and owned
  appliances (e.g., "what can I make tonight with what's on hand and the
  appliances I own"), and grocery list gap-filling for missing ingredients.
  Store data from Phase 2 is intentionally *not* linked into suggestions —
  kept scoped to the grocery list.

Phases 2 and 3 will each get their own brainstorming/spec/plan cycle once
Phase 1 is built and in use. This document only commits to Phase 1's design in
detail.

## Goals

- Know what's on hand, quickly, to support meal-planning decisions.
- Minimize data-entry friction for a busy two-person household — manual add
  should take seconds; bulk import via receipt/shelf photo should handle the
  rest.
- Accessible from any device (phone at the store, laptop at home) via a
  deployed URL, not local-only.
- Capture owned kitchen appliances now (cheap, rarely-changing data) so
  Phase 3's inventory+appliance-aware recipe suggestions have what they need
  without a data-model change later.

## Non-goals (Phase 1)

- Barcode scanning
- Quantity-based automatic low-stock math (par levels/thresholds)
- Per-user accounts / knowing who added what
- Permanent photo storage
- Grocery list and recipe features (Phases 2/3)
- Using appliance data for anything — Phase 1 only captures the list; recipe
  suggestions that consume it are Phase 3

## Architecture

- **Framework:** Next.js (App Router), TypeScript, Tailwind CSS
- **Data layer:** Postgres via Neon (free tier), accessed through Prisma ORM
- **Hosting:** Vercel (free tier)
- **Auth:** Single shared household passcode. Checked server-side against an
  `HOUSEHOLD_PASSCODE` env var; on success, a signed httpOnly session cookie
  is set. Next.js middleware protects all routes except `/login` and redirects
  unauthenticated requests there. No user table, no per-user identity — this
  is a shared household tool, not a multi-tenant app.
- **AI/vision:** Anthropic API (Claude, vision-capable model) for receipt and
  shelf-photo item extraction. Requires an `ANTHROPIC_API_KEY` server-side env
  var. No dedicated OCR service — one integration handles both messy receipt
  text and object recognition in shelf photos.

## Data model

```prisma
model InventoryItem {
  id             String   @id @default(cuid())
  name           String
  category       Category
  status         Status   @default(IN_STOCK)
  expirationDate DateTime?
  notes          String?
  createdAt      DateTime @default(now())
  updatedAt      DateTime @updatedAt
}

enum Category {
  PANTRY
  FRIDGE
  FREEZER
  HOUSEHOLD
}

enum Status {
  IN_STOCK
  LOW
  OUT
}

model Appliance {
  id        String   @id @default(cuid())
  name      String
  notes     String?
  createdAt DateTime @default(now())
  updatedAt DateTime @updatedAt
}
```

`InventoryItem` is kept intentionally minimal. Phase 3 will add a
`RecipeIngredient`-style layer that references `InventoryItem` by
name-matching, and will read `Appliance` directly for suggestion filtering;
Phase 2 will read directly off `InventoryItem.status`. No schema changes
anticipated to these tables for those phases, but this isn't a hard
constraint — Phase 2/3 specs can extend them.

## Features

1. **Inventory list**, grouped by category (Pantry / Fridge / Freezer /
   Household), each item showing name, status badge, and expiration date if
   set.
2. **Quick add** — name is the only required field; category defaults to
   Pantry, everything else optional and editable after creation.
3. **Status cycle** — tap a badge to cycle In Stock → Low → Out → In Stock.
   This is the sole source of truth for status in Phase 1 (no computed
   thresholds).
4. **Edit / delete** an item.
5. **"Use soon" section** at the top of the list for anything expiring within
   7 days.
6. **Filter** by category, status, and expiring-soon.
7. **Scan receipt** — upload or capture a photo of a grocery receipt. Sent
   server-side to Claude's vision API with a receipt-extraction prompt;
   returns candidate items (name, guessed quantity/category where inferable).
8. **Scan shelf** — upload or capture a photo of a pantry shelf, fridge, or
   freezer. Sent server-side to Claude's vision API with an
   object-identification prompt; returns candidate items (name, guessed
   category).
9. **Import review screen** — shared by both scan flows. Candidates appear in
   an editable, checkable list (fix name, adjust category, uncheck anything
   wrong) before anything is written to the database. Confirming performs a
   bulk insert, all new items defaulting to `IN_STOCK`.
10. **Appliance list** — separate simple page for owned kitchen appliances
    (e.g., "Instant Pot Duo 6qt", "Air Fryer"). Add/edit/delete only — just a
    name and optional notes field, no status/category/expiration. Deliberately
    lightweight since this is a short, rarely-changing list whose only
    consumer right now is future Phase 3 suggestion logic.

## Import technical details

- Single image per scan; accepted formats JPEG/PNG/HEIC; ~10MB cap to stay
  within Vercel serverless function payload/time limits.
- Images are **not persisted**. The uploaded file is sent to the Anthropic API
  for extraction and then discarded — only the resulting structured item list
  (plain text/JSON) is ever written to Postgres. No blob storage needed in
  Phase 1.
- Extraction prompt returns structured JSON (`[{name, category?, quantity?}]`)
  which populates the review screen's editable rows.

## Error handling

- Form validation: `name` required on manual add; friendly inline errors.
- Optimistic UI updates on status-cycle/edit, with rollback + toast on failed
  save.
- Auth middleware redirects any unauthenticated request to `/login`.
- Empty states for zero-item categories and zero search/filter results.
- Scan flow: unreadable/blurry image or empty extraction result shows a
  friendly message with retry-or-manual-add options, rather than a raw error.
- Partial extraction (e.g., 8 of 12 receipt lines recognized) still surfaces
  the review screen with what was found; missed items are added manually.

## Testing

- **Vitest** for data-layer logic (Prisma queries, server actions, extraction
  JSON parsing/validation).
- Manual browser verification for UI flows (add/edit/delete, status cycling,
  scan-and-review, auth redirect).
- No e2e suite (Playwright) in Phase 1 — revisit if/when the app's surface
  area grows enough to justify it.

## Open items for future phases (not decided here)

- Grocery list generation rules and UI (Phase 2).
- Simple saved store directory (name/address/hours, manually entered — no
  maps API, no live price/availability lookups; those were considered and
  are either unneeded or not reliably feasible without a paid grocer API
  partnership) and store-tagging on grocery list items (Phase 2).
- Recipe data model, ingredient parsing, saving/designing recipes (Phase 3).
- Recipe suggestion algorithm sketch (Phase 3, to be finalized in that
  phase's spec): deterministic match/score, not ML. For each saved recipe,
  fuzzy-match its ingredients against current `InventoryItem` records, score
  = (in-stock ingredients, with `LOW` as partial credit) / (total
  ingredients), filter out recipes requiring an unowned `Appliance`, bucket
  into "ready now" (100% match) vs "almost there" (e.g. ≥70%), and offer a
  one-tap action to add an "almost there" recipe's missing ingredients to the
  grocery list. No external recipe database needed — operates only on your
  own saved recipes, inventory, and appliances.
- Grocery list gap-filling from selected recipes' missing ingredients
  (Phase 3, depends on both grocery list and recipes existing).
- Whether par-level/threshold-based status ever gets added as an opt-in.
