# Phase 1: Foundation + Home Inventory Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a deployed, passcode-protected Next.js app for tracking home inventory (pantry/fridge/freezer/household) and owned appliances, including receipt/shelf-photo bulk import via Claude's vision API.

**Architecture:** Next.js (App Router, TypeScript) full-stack monolith. Server actions call a thin Prisma data-access layer (`src/lib/inventory.ts`, `src/lib/appliances.ts`) backed by Postgres (Neon). A single shared household passcode gates access via an iron-session cookie checked in middleware. Receipt/shelf photos are sent server-side to Claude's vision API, parsed into structured candidates, and reviewed/edited client-side before a bulk-insert action writes them to the database. Images are never persisted.

**Tech Stack:** Next.js 14 (App Router), TypeScript, Tailwind CSS, Prisma + Postgres (Neon), iron-session, @anthropic-ai/sdk, zod, Vitest + vitest-mock-extended.

**Spec:** [docs/superpowers/specs/2026-08-16-household-platform-phase1-foundation-inventory-design.md](../specs/2026-08-16-household-platform-phase1-foundation-inventory-design.md)

## Global Constraints

- Auth is a single shared household passcode (`HOUSEHOLD_PASSCODE` env var) plus a signed session cookie — no user table, no per-user identity.
- Images from scan flows are **never persisted** — processed via the Anthropic API, then discarded; only extracted structured data reaches Postgres.
- Scan uploads: single image per scan, JPEG/PNG/HEIC only, ~10MB cap.
- Data model is exactly `InventoryItem` (name, category, status, expirationDate, notes) and `Appliance` (name, notes) as defined in the spec — no additional fields without a spec update.
- Testing: Vitest for data-layer logic (mocked Prisma client, no real DB in tests); manual browser verification for UI flows; no e2e suite in Phase 1.
- Status has exactly one source of truth: manual tap-to-cycle (`IN_STOCK → LOW → OUT → IN_STOCK`). No threshold/quantity math.

---

## File Structure

```
household-platform/
  package.json, tsconfig.json, next.config.js, tailwind.config.ts,
  postcss.config.js, vitest.config.ts, .env.example, .gitignore
  prisma/
    schema.prisma                    # InventoryItem, Category, Status, Appliance
  src/
    middleware.ts                    # route protection, thin wrapper over auth-check.ts
    lib/
      db.ts                          # Prisma client singleton
      session.ts                     # verifyPasscode, getSession, sessionOptions, SessionData
      auth-check.ts                  # isPublicPath (pure, used by middleware)
      inventory.ts                   # data-access + pure helpers (cycleStatus, isExpiringSoon)
      appliances.ts                  # data-access
      extraction.ts                  # ExtractedItem schema + parseExtractionResponse (pure)
      claude.ts                      # extractItemsFromImage (Anthropic SDK wrapper)
    app/
      layout.tsx
      globals.css
      page.tsx                       # redirects to /inventory
      login/
        page.tsx
        actions.ts                   # login()
      inventory/
        page.tsx
        actions.ts                   # create/update/delete/cycleStatus actions
        components/
          AddItemForm.tsx
          EditItemForm.tsx
      appliances/
        page.tsx
        actions.ts
        components/
          AddApplianceForm.tsx
          EditApplianceForm.tsx
      scan/
        actions.ts                   # extractReceiptItemsAction, extractShelfItemsAction, confirmImportAction
        receipt/page.tsx
        shelf/page.tsx
        components/
          ScanForm.tsx
  tests/
    lib/
      session.test.ts
      auth-check.test.ts
      inventory.test.ts
      appliances.test.ts
      extraction.test.ts
      claude.test.ts
```

---

### Task 1: Project scaffold

**Files:**
- Create: `package.json`, `tsconfig.json`, `next.config.js`, `tailwind.config.ts`, `postcss.config.js`, `vitest.config.ts`, `.env.example`, `.gitignore`
- Create: `src/app/layout.tsx`, `src/app/globals.css`, `src/app/page.tsx`

**Interfaces:**
- Produces: a running Next.js dev server on `localhost:3000`, path alias `@/*` → `./src/*`, `npm test` wired to Vitest.

- [ ] **Step 1: Write `package.json`**

```json
{
  "name": "household-platform",
  "version": "0.1.0",
  "private": true,
  "scripts": {
    "dev": "next dev",
    "build": "next build",
    "start": "next start",
    "lint": "next lint",
    "test": "vitest run",
    "test:watch": "vitest",
    "prisma:generate": "prisma generate",
    "prisma:migrate": "prisma migrate dev"
  },
  "dependencies": {
    "@anthropic-ai/sdk": "^0.27.0",
    "@prisma/client": "^5.18.0",
    "iron-session": "^8.0.4",
    "next": "^14.2.5",
    "react": "^18.3.1",
    "react-dom": "^18.3.1",
    "zod": "^3.23.8"
  },
  "devDependencies": {
    "@types/node": "^20.14.0",
    "@types/react": "^18.3.3",
    "@types/react-dom": "^18.3.0",
    "autoprefixer": "^10.4.19",
    "postcss": "^8.4.39",
    "prisma": "^5.18.0",
    "tailwindcss": "^3.4.6",
    "typescript": "^5.5.3",
    "vitest": "^2.0.4",
    "vitest-mock-extended": "^2.0.0"
  }
}
```

- [ ] **Step 2: Write `tsconfig.json`**

```json
{
  "compilerOptions": {
    "target": "ES2017",
    "lib": ["dom", "dom.iterable", "esnext"],
    "allowJs": true,
    "skipLibCheck": true,
    "strict": true,
    "noEmit": true,
    "esModuleInterop": true,
    "module": "esnext",
    "moduleResolution": "bundler",
    "resolveJsonModule": true,
    "isolatedModules": true,
    "jsx": "preserve",
    "incremental": true,
    "plugins": [{ "name": "next" }],
    "paths": { "@/*": ["./src/*"] }
  },
  "include": ["next-env.d.ts", "**/*.ts", "**/*.tsx", ".next/types/**/*.ts"],
  "exclude": ["node_modules"]
}
```

- [ ] **Step 3: Write `next.config.js`, `tailwind.config.ts`, `postcss.config.js`**

```js
// next.config.js
/** @type {import('next').NextConfig} */
const nextConfig = {};
module.exports = nextConfig;
```

```ts
// tailwind.config.ts
import type { Config } from 'tailwindcss';

const config: Config = {
  content: ['./src/**/*.{js,ts,jsx,tsx,mdx}'],
  theme: { extend: {} },
  plugins: [],
};
export default config;
```

```js
// postcss.config.js
module.exports = {
  plugins: { tailwindcss: {}, autoprefixer: {} },
};
```

- [ ] **Step 4: Write `vitest.config.ts`**

```ts
import { defineConfig } from 'vitest/config';
import path from 'path';

export default defineConfig({
  test: {
    environment: 'node',
    globals: true,
  },
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
});
```

- [ ] **Step 5: Write `.env.example` and `.gitignore`**

```
# .env.example
DATABASE_URL="postgresql://user:password@host/dbname?sslmode=require"
HOUSEHOLD_PASSCODE="choose-a-passcode"
SESSION_SECRET="at-least-32-characters-of-random-text-here"
ANTHROPIC_API_KEY="sk-ant-..."
```

```
# .gitignore
node_modules
.next
.env
.env.local
dist
```

- [ ] **Step 6: Write `src/app/globals.css`, `src/app/layout.tsx`, `src/app/page.tsx`**

```css
/* src/app/globals.css */
@tailwind base;
@tailwind components;
@tailwind utilities;
```

```tsx
// src/app/layout.tsx
import './globals.css';
import type { ReactNode } from 'react';

export const metadata = {
  title: 'Household Platform',
  description: 'Home inventory, appliances, and more',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-gray-50 text-gray-900">{children}</body>
    </html>
  );
}
```

```tsx
// src/app/page.tsx
import { redirect } from 'next/navigation';

export default function HomePage() {
  redirect('/inventory');
}
```

- [ ] **Step 7: Install and verify the build**

Run:
```bash
npm install
npm run build
```
Expected: build completes without errors (it will fail to statically render `/inventory` since it doesn't exist yet as a route producing content — that's fine, we just need `npm install` to succeed and Next.js/TypeScript/Tailwind to be wired correctly; a `next build` failure specifically about a missing `/inventory` page is expected at this point and will resolve once later tasks land. If you'd rather have a clean build now, temporarily point `redirect('/inventory')` — leave as-is; Next.js does not require the target route to exist at build time for a redirect).

- [ ] **Step 8: Commit**

```bash
git add package.json tsconfig.json next.config.js tailwind.config.ts postcss.config.js vitest.config.ts .env.example .gitignore src/app
git commit -m "Scaffold Next.js project with TypeScript, Tailwind, Vitest"
```

---

### Task 2: Database schema and client

**Files:**
- Create: `prisma/schema.prisma`
- Create: `src/lib/db.ts`

**Interfaces:**
- Produces: `db` (a `PrismaClient` singleton, `src/lib/db.ts`), and generated Prisma types `InventoryItem`, `Category`, `Status`, `Appliance` from `@prisma/client`, used by every later data-access task.

- [ ] **Step 1: Write `prisma/schema.prisma`**

```prisma
generator client {
  provider = "prisma-client-js"
}

datasource db {
  provider = "postgresql"
  url      = env("DATABASE_URL")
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

model InventoryItem {
  id             String    @id @default(cuid())
  name           String
  category       Category  @default(PANTRY)
  status         Status    @default(IN_STOCK)
  expirationDate DateTime?
  notes          String?
  createdAt      DateTime  @default(now())
  updatedAt      DateTime  @updatedAt
}

model Appliance {
  id        String   @id @default(cuid())
  name      String
  notes     String?
  createdAt DateTime @default(now())
  updatedAt DateTime @updatedAt
}
```

- [ ] **Step 2: Write `src/lib/db.ts`**

```ts
import { PrismaClient } from '@prisma/client';

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

export const db = globalForPrisma.prisma ?? new PrismaClient();

if (process.env.NODE_ENV !== 'production') {
  globalForPrisma.prisma = db;
}
```

- [ ] **Step 3: Create a free Neon Postgres database (manual, one-time)**

1. Go to https://neon.tech, create a free account/project.
2. Copy the connection string it gives you (includes `?sslmode=require`).
3. Create `.env` in the project root (copy from `.env.example`) and set `DATABASE_URL` to that connection string.

- [ ] **Step 4: Generate the client and run the first migration**

Run:
```bash
npx prisma generate
npx prisma migrate dev --name init
```
Expected: migration succeeds, creates `InventoryItem` and `Appliance` tables in your Neon database, and `@prisma/client` types (`InventoryItem`, `Category`, `Status`, `Appliance`) are generated and importable.

- [ ] **Step 5: Commit**

```bash
git add prisma src/lib/db.ts .gitignore
git commit -m "Add Prisma schema for InventoryItem and Appliance, and db client"
```

---

### Task 3: Session helpers

**Files:**
- Create: `src/lib/session.ts`
- Test: `tests/lib/session.test.ts`

**Interfaces:**
- Consumes: env vars `HOUSEHOLD_PASSCODE`, `SESSION_SECRET`.
- Produces: `verifyPasscode(input: string): boolean`, `sessionOptions` (iron-session config object), `SessionData` interface (`{ authenticated: boolean }`), `getSession(): Promise<IronSession<SessionData>>` — consumed by Task 4 (middleware) and Task 5 (login action).

- [ ] **Step 1: Write the failing test**

```ts
// tests/lib/session.test.ts
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { verifyPasscode } from '@/lib/session';

describe('verifyPasscode', () => {
  const originalEnv = process.env.HOUSEHOLD_PASSCODE;

  beforeEach(() => {
    process.env.HOUSEHOLD_PASSCODE = 'test-passcode-123';
  });

  afterEach(() => {
    process.env.HOUSEHOLD_PASSCODE = originalEnv;
  });

  it('returns true for the correct passcode', () => {
    expect(verifyPasscode('test-passcode-123')).toBe(true);
  });

  it('returns false for an incorrect passcode', () => {
    expect(verifyPasscode('wrong')).toBe(false);
  });

  it('throws if HOUSEHOLD_PASSCODE is not configured', () => {
    delete process.env.HOUSEHOLD_PASSCODE;
    expect(() => verifyPasscode('anything')).toThrow('HOUSEHOLD_PASSCODE');
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run tests/lib/session.test.ts`
Expected: FAIL — `@/lib/session` does not exist yet.

- [ ] **Step 3: Write `src/lib/session.ts`**

```ts
import { getIronSession, type IronSession, type SessionOptions } from 'iron-session';
import { cookies } from 'next/headers';

export interface SessionData {
  authenticated: boolean;
}

export const sessionOptions: SessionOptions = {
  password: process.env.SESSION_SECRET ?? 'dev-only-fallback-secret-change-me-32chars',
  cookieName: 'household_session',
  cookieOptions: {
    secure: process.env.NODE_ENV === 'production',
  },
};

export function verifyPasscode(input: string): boolean {
  const expected = process.env.HOUSEHOLD_PASSCODE;
  if (!expected) {
    throw new Error('HOUSEHOLD_PASSCODE environment variable is not set');
  }
  return input === expected;
}

export async function getSession(): Promise<IronSession<SessionData>> {
  return getIronSession<SessionData>(await cookies(), sessionOptions);
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run tests/lib/session.test.ts`
Expected: PASS (3 tests)

- [ ] **Step 5: Commit**

```bash
git add src/lib/session.ts tests/lib/session.test.ts
git commit -m "Add session helpers with passcode verification"
```

---

### Task 4: Auth middleware

**Files:**
- Create: `src/lib/auth-check.ts`
- Create: `src/middleware.ts`
- Test: `tests/lib/auth-check.test.ts`

**Interfaces:**
- Consumes: `sessionOptions`, `SessionData` from `src/lib/session.ts` (Task 3).
- Produces: `isPublicPath(pathname: string): boolean` (pure, tested directly); `middleware.ts` is a thin wrapper with no independently-testable logic of its own.

- [ ] **Step 1: Write the failing test**

```ts
// tests/lib/auth-check.test.ts
import { describe, it, expect } from 'vitest';
import { isPublicPath } from '@/lib/auth-check';

describe('isPublicPath', () => {
  it('treats /login as public', () => {
    expect(isPublicPath('/login')).toBe(true);
  });

  it('treats /inventory as protected', () => {
    expect(isPublicPath('/inventory')).toBe(false);
  });

  it('treats the root path as protected', () => {
    expect(isPublicPath('/')).toBe(false);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run tests/lib/auth-check.test.ts`
Expected: FAIL — `@/lib/auth-check` does not exist yet.

- [ ] **Step 3: Write `src/lib/auth-check.ts`**

```ts
const PUBLIC_PATHS = ['/login'];

export function isPublicPath(pathname: string): boolean {
  return PUBLIC_PATHS.some((path) => pathname === path || pathname.startsWith(`${path}/`));
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run tests/lib/auth-check.test.ts`
Expected: PASS (3 tests)

- [ ] **Step 5: Write `src/middleware.ts`**

```ts
import { NextRequest, NextResponse } from 'next/server';
import { getIronSession } from 'iron-session';
import { sessionOptions, type SessionData } from '@/lib/session';
import { isPublicPath } from '@/lib/auth-check';

export async function middleware(request: NextRequest) {
  if (isPublicPath(request.nextUrl.pathname)) {
    return NextResponse.next();
  }

  const response = NextResponse.next();
  const session = await getIronSession<SessionData>(request, response, sessionOptions);

  if (!session.authenticated) {
    return NextResponse.redirect(new URL('/login', request.url));
  }

  return response;
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico).*)'],
};
```

- [ ] **Step 6: Commit**

```bash
git add src/lib/auth-check.ts src/middleware.ts tests/lib/auth-check.test.ts
git commit -m "Add auth middleware protecting all routes except /login"
```

---

### Task 5: Login page and action

**Files:**
- Create: `src/app/login/actions.ts`
- Create: `src/app/login/page.tsx`

**Interfaces:**
- Consumes: `verifyPasscode`, `getSession` from `src/lib/session.ts` (Task 3).
- Produces: `login(prevState, formData): Promise<{ error?: string }>` — no consumers within Phase 1 beyond the login form itself.

- [ ] **Step 1: Write `src/app/login/actions.ts`**

```ts
'use server';

import { redirect } from 'next/navigation';
import { verifyPasscode, getSession } from '@/lib/session';

export interface LoginState {
  error?: string;
}

export async function login(_prevState: LoginState, formData: FormData): Promise<LoginState> {
  const passcode = String(formData.get('passcode') ?? '');

  if (!verifyPasscode(passcode)) {
    return { error: 'Incorrect passcode' };
  }

  const session = await getSession();
  session.authenticated = true;
  await session.save();

  redirect('/inventory');
}
```

- [ ] **Step 2: Write `src/app/login/page.tsx`**

```tsx
'use client';

import { useFormState } from 'react-dom';
import { login, type LoginState } from './actions';

const initialState: LoginState = {};

export default function LoginPage() {
  const [state, formAction] = useFormState(login, initialState);

  return (
    <main className="flex min-h-screen items-center justify-center">
      <form action={formAction} className="w-full max-w-sm space-y-4 rounded border bg-white p-6 shadow">
        <h1 className="text-xl font-semibold">Household Platform</h1>
        <input
          type="password"
          name="passcode"
          placeholder="Household passcode"
          required
          className="w-full rounded border px-3 py-2"
        />
        {state?.error && <p className="text-sm text-red-600">{state.error}</p>}
        <button type="submit" className="w-full rounded bg-blue-600 px-4 py-2 text-white">
          Enter
        </button>
      </form>
    </main>
  );
}
```

- [ ] **Step 3: Manual verification**

Run: `npm run dev`, visit `http://localhost:3000` in a browser.
Expected: redirected to `/login`. Entering the wrong passcode shows "Incorrect passcode" and stays on the page. Entering the correct `HOUSEHOLD_PASSCODE` value from your `.env` redirects to `/inventory` (which will 404 until Task 8 — that's expected at this point).

- [ ] **Step 4: Commit**

```bash
git add src/app/login
git commit -m "Add login page with passcode-based auth"
```

---

### Task 6: Inventory data-access layer

**Files:**
- Create: `src/lib/inventory.ts`
- Test: `tests/lib/inventory.test.ts`

**Interfaces:**
- Consumes: `PrismaClient`, `InventoryItem`, `Category`, `Status` from `@prisma/client` (Task 2).
- Produces: `cycleStatus(current: Status): Status`, `isExpiringSoon(expirationDate: Date | null, withinDays?: number, now?: Date): boolean`, `listInventoryItems(prisma): Promise<InventoryItem[]>`, `createInventoryItem(prisma, input: CreateInventoryItemInput): Promise<InventoryItem>`, `updateInventoryItem(prisma, id, input: UpdateInventoryItemInput): Promise<InventoryItem>`, `deleteInventoryItem(prisma, id): Promise<void>`, `cycleItemStatus(prisma, id): Promise<InventoryItem>`, `bulkCreateInventoryItems(prisma, items: Array<{name: string; category: Category}>): Promise<InventoryItem[]>` — consumed by Task 7 (server actions) and Task 13 (scan import).

- [ ] **Step 1: Write the failing tests**

```ts
// tests/lib/inventory.test.ts
import { describe, it, expect } from 'vitest';
import { mockDeep } from 'vitest-mock-extended';
import type { PrismaClient } from '@prisma/client';
import {
  cycleStatus,
  isExpiringSoon,
  createInventoryItem,
  updateInventoryItem,
  deleteInventoryItem,
  cycleItemStatus,
  listInventoryItems,
  bulkCreateInventoryItems,
} from '@/lib/inventory';

describe('cycleStatus', () => {
  it('cycles IN_STOCK -> LOW -> OUT -> IN_STOCK', () => {
    expect(cycleStatus('IN_STOCK')).toBe('LOW');
    expect(cycleStatus('LOW')).toBe('OUT');
    expect(cycleStatus('OUT')).toBe('IN_STOCK');
  });
});

describe('isExpiringSoon', () => {
  const now = new Date('2026-08-16T00:00:00Z');

  it('returns true for a date within the window', () => {
    expect(isExpiringSoon(new Date('2026-08-20T00:00:00Z'), 7, now)).toBe(true);
  });

  it('returns false for a date beyond the window', () => {
    expect(isExpiringSoon(new Date('2026-09-01T00:00:00Z'), 7, now)).toBe(false);
  });

  it('returns false for a null date', () => {
    expect(isExpiringSoon(null, 7, now)).toBe(false);
  });

  it('returns false for a date already in the past', () => {
    expect(isExpiringSoon(new Date('2026-08-01T00:00:00Z'), 7, now)).toBe(false);
  });
});

const sampleItem = {
  id: '1',
  name: 'Eggs',
  category: 'PANTRY' as const,
  status: 'IN_STOCK' as const,
  expirationDate: null,
  notes: null,
  createdAt: new Date(),
  updatedAt: new Date(),
};

describe('createInventoryItem', () => {
  it('creates an item with a trimmed name and default category', async () => {
    const prisma = mockDeep<PrismaClient>();
    prisma.inventoryItem.create.mockResolvedValue(sampleItem);

    const result = await createInventoryItem(prisma, { name: '  Eggs  ' });

    expect(prisma.inventoryItem.create).toHaveBeenCalledWith({
      data: { name: 'Eggs', category: 'PANTRY', expirationDate: null, notes: null },
    });
    expect(result.name).toBe('Eggs');
  });

  it('throws when name is empty', async () => {
    const prisma = mockDeep<PrismaClient>();
    await expect(createInventoryItem(prisma, { name: '   ' })).rejects.toThrow('Item name is required');
  });
});

describe('updateInventoryItem', () => {
  it('passes the update through to prisma', async () => {
    const prisma = mockDeep<PrismaClient>();
    prisma.inventoryItem.update.mockResolvedValue({ ...sampleItem, name: 'Large Eggs' });

    const result = await updateInventoryItem(prisma, '1', { name: 'Large Eggs' });

    expect(prisma.inventoryItem.update).toHaveBeenCalledWith({
      where: { id: '1' },
      data: { name: 'Large Eggs' },
    });
    expect(result.name).toBe('Large Eggs');
  });
});

describe('deleteInventoryItem', () => {
  it('deletes the item by id', async () => {
    const prisma = mockDeep<PrismaClient>();
    prisma.inventoryItem.delete.mockResolvedValue(sampleItem);

    await deleteInventoryItem(prisma, '1');

    expect(prisma.inventoryItem.delete).toHaveBeenCalledWith({ where: { id: '1' } });
  });
});

describe('cycleItemStatus', () => {
  it('advances status by one step and persists it', async () => {
    const prisma = mockDeep<PrismaClient>();
    prisma.inventoryItem.findUniqueOrThrow.mockResolvedValue(sampleItem);
    prisma.inventoryItem.update.mockResolvedValue({ ...sampleItem, status: 'LOW' });

    const result = await cycleItemStatus(prisma, '1');

    expect(prisma.inventoryItem.update).toHaveBeenCalledWith({
      where: { id: '1' },
      data: { status: 'LOW' },
    });
    expect(result.status).toBe('LOW');
  });
});

describe('listInventoryItems', () => {
  it('returns items ordered by name', async () => {
    const prisma = mockDeep<PrismaClient>();
    prisma.inventoryItem.findMany.mockResolvedValue([sampleItem]);

    const result = await listInventoryItems(prisma);

    expect(prisma.inventoryItem.findMany).toHaveBeenCalledWith({ orderBy: { name: 'asc' } });
    expect(result).toEqual([sampleItem]);
  });
});

describe('bulkCreateInventoryItems', () => {
  it('creates one item per input, defaulting status to IN_STOCK', async () => {
    const prisma = mockDeep<PrismaClient>();
    prisma.inventoryItem.create.mockResolvedValue(sampleItem);

    await bulkCreateInventoryItems(prisma, [{ name: 'Milk', category: 'FRIDGE' }]);

    expect(prisma.inventoryItem.create).toHaveBeenCalledWith({
      data: { name: 'Milk', category: 'FRIDGE', status: 'IN_STOCK' },
    });
  });
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `npx vitest run tests/lib/inventory.test.ts`
Expected: FAIL — `@/lib/inventory` does not exist yet.

- [ ] **Step 3: Write `src/lib/inventory.ts`**

```ts
import type { PrismaClient, InventoryItem, Category, Status } from '@prisma/client';

const STATUS_CYCLE: Record<Status, Status> = {
  IN_STOCK: 'LOW',
  LOW: 'OUT',
  OUT: 'IN_STOCK',
};

export function cycleStatus(current: Status): Status {
  return STATUS_CYCLE[current];
}

export function isExpiringSoon(
  expirationDate: Date | null,
  withinDays: number = 7,
  now: Date = new Date()
): boolean {
  if (!expirationDate) return false;
  const msPerDay = 24 * 60 * 60 * 1000;
  const daysUntil = (expirationDate.getTime() - now.getTime()) / msPerDay;
  return daysUntil >= 0 && daysUntil <= withinDays;
}

export interface CreateInventoryItemInput {
  name: string;
  category?: Category;
  expirationDate?: Date | null;
  notes?: string | null;
}

export async function createInventoryItem(
  prisma: PrismaClient,
  input: CreateInventoryItemInput
): Promise<InventoryItem> {
  const name = input.name.trim();
  if (!name) {
    throw new Error('Item name is required');
  }
  return prisma.inventoryItem.create({
    data: {
      name,
      category: input.category ?? 'PANTRY',
      expirationDate: input.expirationDate ?? null,
      notes: input.notes ?? null,
    },
  });
}

export interface UpdateInventoryItemInput {
  name?: string;
  category?: Category;
  status?: Status;
  expirationDate?: Date | null;
  notes?: string | null;
}

export async function updateInventoryItem(
  prisma: PrismaClient,
  id: string,
  input: UpdateInventoryItemInput
): Promise<InventoryItem> {
  return prisma.inventoryItem.update({ where: { id }, data: input });
}

export async function deleteInventoryItem(prisma: PrismaClient, id: string): Promise<void> {
  await prisma.inventoryItem.delete({ where: { id } });
}

export async function cycleItemStatus(prisma: PrismaClient, id: string): Promise<InventoryItem> {
  const item = await prisma.inventoryItem.findUniqueOrThrow({ where: { id } });
  return prisma.inventoryItem.update({
    where: { id },
    data: { status: cycleStatus(item.status) },
  });
}

export async function listInventoryItems(prisma: PrismaClient): Promise<InventoryItem[]> {
  return prisma.inventoryItem.findMany({ orderBy: { name: 'asc' } });
}

export async function bulkCreateInventoryItems(
  prisma: PrismaClient,
  items: Array<{ name: string; category: Category }>
): Promise<InventoryItem[]> {
  const created: InventoryItem[] = [];
  for (const item of items) {
    created.push(
      await prisma.inventoryItem.create({
        data: { name: item.name.trim(), category: item.category, status: 'IN_STOCK' },
      })
    );
  }
  return created;
}
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `npx vitest run tests/lib/inventory.test.ts`
Expected: PASS (all tests)

- [ ] **Step 5: Commit**

```bash
git add src/lib/inventory.ts tests/lib/inventory.test.ts
git commit -m "Add inventory data-access layer with status cycling and expiration logic"
```

---

### Task 7: Inventory server actions

**Files:**
- Create: `src/app/inventory/actions.ts`

**Interfaces:**
- Consumes: `db` (Task 2), `createInventoryItem`, `updateInventoryItem`, `deleteInventoryItem`, `cycleItemStatus` (Task 6).
- Produces: `createInventoryItemAction(formData)`, `updateInventoryItemAction(id, formData)`, `deleteInventoryItemAction(formData)`, `cycleInventoryItemStatusAction(formData)` — consumed by Task 8/9 (UI).

- [ ] **Step 1: Write `src/app/inventory/actions.ts`**

```ts
'use server';

import { revalidatePath } from 'next/cache';
import { db } from '@/lib/db';
import {
  createInventoryItem,
  updateInventoryItem,
  deleteInventoryItem,
  cycleItemStatus,
  type CreateInventoryItemInput,
  type UpdateInventoryItemInput,
} from '@/lib/inventory';
import type { Category } from '@prisma/client';

export async function createInventoryItemAction(formData: FormData): Promise<void> {
  const category = formData.get('category');
  const expirationDateRaw = formData.get('expirationDate');
  const notes = formData.get('notes');

  const input: CreateInventoryItemInput = {
    name: String(formData.get('name') ?? ''),
    category: category ? (category as Category) : undefined,
    expirationDate: expirationDateRaw ? new Date(String(expirationDateRaw)) : null,
    notes: notes ? String(notes) : null,
  };

  await createInventoryItem(db, input);
  revalidatePath('/inventory');
}

export async function updateInventoryItemAction(id: string, formData: FormData): Promise<void> {
  const expirationDateRaw = formData.get('expirationDate');
  const notes = formData.get('notes');

  const input: UpdateInventoryItemInput = {
    name: String(formData.get('name') ?? ''),
    category: formData.get('category') as Category,
    expirationDate: expirationDateRaw ? new Date(String(expirationDateRaw)) : null,
    notes: notes ? String(notes) : null,
  };

  await updateInventoryItem(db, id, input);
  revalidatePath('/inventory');
}

export async function deleteInventoryItemAction(formData: FormData): Promise<void> {
  await deleteInventoryItem(db, String(formData.get('id')));
  revalidatePath('/inventory');
}

export async function cycleInventoryItemStatusAction(formData: FormData): Promise<void> {
  await cycleItemStatus(db, String(formData.get('id')));
  revalidatePath('/inventory');
}
```

- [ ] **Step 2: Commit**

```bash
git add src/app/inventory/actions.ts
git commit -m "Add inventory server actions"
```

---

### Task 8: Inventory list UI (view, status cycle, delete, expiring-soon)

**Files:**
- Create: `src/app/inventory/page.tsx`
- Create: `src/app/inventory/components/AddItemForm.tsx`

**Interfaces:**
- Consumes: `db` (Task 2), `listInventoryItems`, `isExpiringSoon` (Task 6), `createInventoryItemAction`, `deleteInventoryItemAction`, `cycleInventoryItemStatusAction` (Task 7).

- [ ] **Step 1: Write `src/app/inventory/components/AddItemForm.tsx`**

```tsx
'use client';

import type { Category } from '@prisma/client';
import { createInventoryItemAction } from '../actions';

const CATEGORIES: Category[] = ['PANTRY', 'FRIDGE', 'FREEZER', 'HOUSEHOLD'];

export function AddItemForm() {
  return (
    <form
      action={createInventoryItemAction}
      className="flex flex-wrap items-end gap-3 rounded border bg-white p-4"
    >
      <div>
        <label className="block text-sm">Name</label>
        <input type="text" name="name" required className="rounded border px-2 py-1" />
      </div>
      <div>
        <label className="block text-sm">Category</label>
        <select name="category" defaultValue="PANTRY" className="rounded border px-2 py-1">
          {CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
      </div>
      <div>
        <label className="block text-sm">Expiration</label>
        <input type="date" name="expirationDate" className="rounded border px-2 py-1" />
      </div>
      <button type="submit" className="rounded bg-blue-600 px-4 py-1.5 text-white">
        Add item
      </button>
    </form>
  );
}
```

- [ ] **Step 2: Write `src/app/inventory/page.tsx`**

```tsx
import { db } from '@/lib/db';
import { listInventoryItems, isExpiringSoon } from '@/lib/inventory';
import { cycleInventoryItemStatusAction, deleteInventoryItemAction } from './actions';
import { AddItemForm } from './components/AddItemForm';
import type { Category } from '@prisma/client';

const CATEGORY_LABELS: Record<Category, string> = {
  PANTRY: 'Pantry',
  FRIDGE: 'Fridge',
  FREEZER: 'Freezer',
  HOUSEHOLD: 'Household',
};

const STATUS_COLORS: Record<string, string> = {
  IN_STOCK: 'bg-green-100 text-green-800',
  LOW: 'bg-yellow-100 text-yellow-800',
  OUT: 'bg-red-100 text-red-800',
};

const CATEGORY_ORDER: Category[] = ['PANTRY', 'FRIDGE', 'FREEZER', 'HOUSEHOLD'];

export default async function InventoryPage() {
  const items = await listInventoryItems(db);
  const expiringSoon = items.filter((item) => isExpiringSoon(item.expirationDate));

  return (
    <main className="mx-auto max-w-3xl space-y-8 p-6">
      <h1 className="text-2xl font-semibold">Inventory</h1>
      <AddItemForm />

      {expiringSoon.length > 0 && (
        <section>
          <h2 className="mb-2 text-lg font-medium text-orange-700">Use soon</h2>
          <ul className="space-y-1">
            {expiringSoon.map((item) => (
              <li key={item.id} className="rounded border border-orange-200 bg-orange-50 px-3 py-2">
                {item.name} — expires {item.expirationDate?.toLocaleDateString()}
              </li>
            ))}
          </ul>
        </section>
      )}

      {items.length === 0 && <p className="text-gray-500">No items yet — add your first one above.</p>}

      {CATEGORY_ORDER.map((category) => {
        const categoryItems = items.filter((item) => item.category === category);
        if (categoryItems.length === 0) return null;
        return (
          <section key={category}>
            <h2 className="mb-2 text-lg font-medium">{CATEGORY_LABELS[category]}</h2>
            <ul className="space-y-1">
              {categoryItems.map((item) => (
                <li key={item.id} className="flex items-center justify-between rounded border px-3 py-2">
                  <span>{item.name}</span>
                  <div className="flex items-center gap-3">
                    <form action={cycleInventoryItemStatusAction}>
                      <input type="hidden" name="id" value={item.id} />
                      <button
                        type="submit"
                        className={`rounded px-2 py-1 text-xs font-medium ${STATUS_COLORS[item.status]}`}
                      >
                        {item.status.replace('_', ' ')}
                      </button>
                    </form>
                    <form action={deleteInventoryItemAction}>
                      <input type="hidden" name="id" value={item.id} />
                      <button type="submit" className="text-xs text-red-600">
                        Delete
                      </button>
                    </form>
                  </div>
                </li>
              ))}
            </ul>
          </section>
        );
      })}
    </main>
  );
}
```

- [ ] **Step 3: Manual verification**

Run: `npm run dev`, log in, visit `/inventory`.
Expected: empty state shows initially. Adding an item via the form shows it grouped under the right category. Clicking the status badge cycles In Stock → Low → Out → In Stock. Setting an expiration date within 7 days shows the item in "Use soon". Delete removes the item.

- [ ] **Step 4: Commit**

```bash
git add src/app/inventory/page.tsx src/app/inventory/components/AddItemForm.tsx
git commit -m "Add inventory list UI with status cycling and use-soon section"
```

---

### Task 9: Inventory edit UI

**Files:**
- Create: `src/app/inventory/components/EditItemForm.tsx`
- Modify: `src/app/inventory/page.tsx` (render `EditItemForm` per item instead of a bare name)

**Interfaces:**
- Consumes: `updateInventoryItemAction` (Task 7).

- [ ] **Step 1: Write `src/app/inventory/components/EditItemForm.tsx`**

```tsx
'use client';

import { useState } from 'react';
import type { Category, InventoryItem } from '@prisma/client';
import { updateInventoryItemAction } from '../actions';

const CATEGORIES: Category[] = ['PANTRY', 'FRIDGE', 'FREEZER', 'HOUSEHOLD'];

export function EditItemForm({ item }: { item: InventoryItem }) {
  const [editing, setEditing] = useState(false);

  if (!editing) {
    return (
      <button type="button" onClick={() => setEditing(true)} className="text-left">
        {item.name}
      </button>
    );
  }

  return (
    <form
      action={async (formData) => {
        await updateInventoryItemAction(item.id, formData);
        setEditing(false);
      }}
      className="flex flex-wrap items-center gap-2"
    >
      <input type="text" name="name" defaultValue={item.name} required className="rounded border px-2 py-1" />
      <select name="category" defaultValue={item.category} className="rounded border px-2 py-1">
        {CATEGORIES.map((c) => (
          <option key={c} value={c}>
            {c}
          </option>
        ))}
      </select>
      <input
        type="date"
        name="expirationDate"
        defaultValue={item.expirationDate ? item.expirationDate.toISOString().slice(0, 10) : ''}
        className="rounded border px-2 py-1"
      />
      <button type="submit" className="rounded bg-blue-600 px-3 py-1 text-sm text-white">
        Save
      </button>
      <button type="button" onClick={() => setEditing(false)} className="text-sm text-gray-600">
        Cancel
      </button>
    </form>
  );
}
```

- [ ] **Step 2: Modify `src/app/inventory/page.tsx` to use it**

Replace:
```tsx
                  <span>{item.name}</span>
```
With:
```tsx
                  <EditItemForm item={item} />
```
And add the import:
```tsx
import { EditItemForm } from './components/EditItemForm';
```

- [ ] **Step 3: Manual verification**

Run: `npm run dev`, visit `/inventory`.
Expected: clicking an item's name reveals an inline edit form; saving updates the name/category/expiration and re-groups the item under the correct category if changed; Cancel discards edits.

- [ ] **Step 4: Commit**

```bash
git add src/app/inventory/components/EditItemForm.tsx src/app/inventory/page.tsx
git commit -m "Add inline edit form for inventory items"
```

---

### Task 10: Appliances data-access layer

**Files:**
- Create: `src/lib/appliances.ts`
- Test: `tests/lib/appliances.test.ts`

**Interfaces:**
- Consumes: `PrismaClient`, `Appliance` from `@prisma/client` (Task 2).
- Produces: `listAppliances(prisma): Promise<Appliance[]>`, `createAppliance(prisma, input: CreateApplianceInput): Promise<Appliance>`, `updateAppliance(prisma, id, input: UpdateApplianceInput): Promise<Appliance>`, `deleteAppliance(prisma, id): Promise<void>` — consumed by Task 11.

- [ ] **Step 1: Write the failing tests**

```ts
// tests/lib/appliances.test.ts
import { describe, it, expect } from 'vitest';
import { mockDeep } from 'vitest-mock-extended';
import type { PrismaClient } from '@prisma/client';
import { listAppliances, createAppliance, updateAppliance, deleteAppliance } from '@/lib/appliances';

const sampleAppliance = {
  id: '1',
  name: 'Instant Pot Duo 6qt',
  notes: null,
  createdAt: new Date(),
  updatedAt: new Date(),
};

describe('createAppliance', () => {
  it('creates an appliance with a trimmed name', async () => {
    const prisma = mockDeep<PrismaClient>();
    prisma.appliance.create.mockResolvedValue(sampleAppliance);

    const result = await createAppliance(prisma, { name: '  Instant Pot Duo 6qt  ' });

    expect(prisma.appliance.create).toHaveBeenCalledWith({
      data: { name: 'Instant Pot Duo 6qt', notes: null },
    });
    expect(result.name).toBe('Instant Pot Duo 6qt');
  });

  it('throws when name is empty', async () => {
    const prisma = mockDeep<PrismaClient>();
    await expect(createAppliance(prisma, { name: '  ' })).rejects.toThrow('Appliance name is required');
  });
});

describe('updateAppliance', () => {
  it('passes the update through to prisma', async () => {
    const prisma = mockDeep<PrismaClient>();
    prisma.appliance.update.mockResolvedValue({ ...sampleAppliance, notes: '6 quart' });

    const result = await updateAppliance(prisma, '1', { notes: '6 quart' });

    expect(prisma.appliance.update).toHaveBeenCalledWith({ where: { id: '1' }, data: { notes: '6 quart' } });
    expect(result.notes).toBe('6 quart');
  });
});

describe('deleteAppliance', () => {
  it('deletes the appliance by id', async () => {
    const prisma = mockDeep<PrismaClient>();
    prisma.appliance.delete.mockResolvedValue(sampleAppliance);

    await deleteAppliance(prisma, '1');

    expect(prisma.appliance.delete).toHaveBeenCalledWith({ where: { id: '1' } });
  });
});

describe('listAppliances', () => {
  it('returns appliances ordered by name', async () => {
    const prisma = mockDeep<PrismaClient>();
    prisma.appliance.findMany.mockResolvedValue([sampleAppliance]);

    const result = await listAppliances(prisma);

    expect(prisma.appliance.findMany).toHaveBeenCalledWith({ orderBy: { name: 'asc' } });
    expect(result).toEqual([sampleAppliance]);
  });
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `npx vitest run tests/lib/appliances.test.ts`
Expected: FAIL — `@/lib/appliances` does not exist yet.

- [ ] **Step 3: Write `src/lib/appliances.ts`**

```ts
import type { PrismaClient, Appliance } from '@prisma/client';

export interface CreateApplianceInput {
  name: string;
  notes?: string | null;
}

export interface UpdateApplianceInput {
  name?: string;
  notes?: string | null;
}

export async function listAppliances(prisma: PrismaClient): Promise<Appliance[]> {
  return prisma.appliance.findMany({ orderBy: { name: 'asc' } });
}

export async function createAppliance(prisma: PrismaClient, input: CreateApplianceInput): Promise<Appliance> {
  const name = input.name.trim();
  if (!name) {
    throw new Error('Appliance name is required');
  }
  return prisma.appliance.create({ data: { name, notes: input.notes ?? null } });
}

export async function updateAppliance(
  prisma: PrismaClient,
  id: string,
  input: UpdateApplianceInput
): Promise<Appliance> {
  return prisma.appliance.update({ where: { id }, data: input });
}

export async function deleteAppliance(prisma: PrismaClient, id: string): Promise<void> {
  await prisma.appliance.delete({ where: { id } });
}
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `npx vitest run tests/lib/appliances.test.ts`
Expected: PASS (all tests)

- [ ] **Step 5: Commit**

```bash
git add src/lib/appliances.ts tests/lib/appliances.test.ts
git commit -m "Add appliances data-access layer"
```

---

### Task 11: Appliances server actions and UI

**Files:**
- Create: `src/app/appliances/actions.ts`
- Create: `src/app/appliances/page.tsx`
- Create: `src/app/appliances/components/AddApplianceForm.tsx`

**Interfaces:**
- Consumes: `db` (Task 2), `listAppliances`, `createAppliance`, `updateAppliance`, `deleteAppliance` (Task 10).

- [ ] **Step 1: Write `src/app/appliances/actions.ts`**

```ts
'use server';

import { revalidatePath } from 'next/cache';
import { db } from '@/lib/db';
import { createAppliance, updateAppliance, deleteAppliance } from '@/lib/appliances';

export async function createApplianceAction(formData: FormData): Promise<void> {
  const notes = formData.get('notes');
  await createAppliance(db, {
    name: String(formData.get('name') ?? ''),
    notes: notes ? String(notes) : null,
  });
  revalidatePath('/appliances');
}

export async function updateApplianceAction(id: string, formData: FormData): Promise<void> {
  const notes = formData.get('notes');
  await updateAppliance(db, id, {
    name: String(formData.get('name') ?? ''),
    notes: notes ? String(notes) : null,
  });
  revalidatePath('/appliances');
}

export async function deleteApplianceAction(formData: FormData): Promise<void> {
  await deleteAppliance(db, String(formData.get('id')));
  revalidatePath('/appliances');
}
```

- [ ] **Step 2: Write `src/app/appliances/components/AddApplianceForm.tsx`**

```tsx
'use client';

import { createApplianceAction } from '../actions';

export function AddApplianceForm() {
  return (
    <form action={createApplianceAction} className="flex flex-wrap items-end gap-3 rounded border bg-white p-4">
      <div>
        <label className="block text-sm">Name</label>
        <input type="text" name="name" required className="rounded border px-2 py-1" placeholder="Instant Pot Duo 6qt" />
      </div>
      <div>
        <label className="block text-sm">Notes</label>
        <input type="text" name="notes" className="rounded border px-2 py-1" />
      </div>
      <button type="submit" className="rounded bg-blue-600 px-4 py-1.5 text-white">
        Add appliance
      </button>
    </form>
  );
}
```

- [ ] **Step 3: Write `src/app/appliances/page.tsx`**

```tsx
import { db } from '@/lib/db';
import { listAppliances } from '@/lib/appliances';
import { deleteApplianceAction } from './actions';
import { AddApplianceForm } from './components/AddApplianceForm';

export default async function AppliancesPage() {
  const appliances = await listAppliances(db);

  return (
    <main className="mx-auto max-w-3xl space-y-6 p-6">
      <h1 className="text-2xl font-semibold">Appliances</h1>
      <AddApplianceForm />

      {appliances.length === 0 && <p className="text-gray-500">No appliances added yet.</p>}

      <ul className="space-y-1">
        {appliances.map((appliance) => (
          <li key={appliance.id} className="flex items-center justify-between rounded border px-3 py-2">
            <span>
              {appliance.name}
              {appliance.notes && <span className="ml-2 text-sm text-gray-500">{appliance.notes}</span>}
            </span>
            <form action={deleteApplianceAction}>
              <input type="hidden" name="id" value={appliance.id} />
              <button type="submit" className="text-xs text-red-600">
                Delete
              </button>
            </form>
          </li>
        ))}
      </ul>
    </main>
  );
}
```

- [ ] **Step 4: Manual verification**

Run: `npm run dev`, visit `/appliances`.
Expected: add/list/delete works for appliances (name + optional notes).

- [ ] **Step 5: Commit**

```bash
git add src/app/appliances
git commit -m "Add appliances page with add/list/delete"
```

---

### Task 12: Vision extraction — parsing and Claude wrapper

**Files:**
- Create: `src/lib/extraction.ts`
- Create: `src/lib/claude.ts`
- Test: `tests/lib/extraction.test.ts`
- Test: `tests/lib/claude.test.ts`

**Interfaces:**
- Consumes: `ANTHROPIC_API_KEY` env var.
- Produces: `ExtractedItem` type + `parseExtractionResponse(raw: string): ExtractedItem[]` (`extraction.ts`); `extractItemsFromImage(params: { imageBase64: string; mediaType: 'image/jpeg'|'image/png'|'image/heic'; mode: 'receipt'|'shelf' }): Promise<ExtractedItem[]>` (`claude.ts`) — consumed by Task 13.

- [ ] **Step 1: Write the failing test for `extraction.ts`**

```ts
// tests/lib/extraction.test.ts
import { describe, it, expect } from 'vitest';
import { parseExtractionResponse } from '@/lib/extraction';

describe('parseExtractionResponse', () => {
  it('parses a valid JSON array of items', () => {
    const raw = JSON.stringify([{ name: 'Milk', category: 'FRIDGE' }, { name: 'Rice' }]);
    expect(parseExtractionResponse(raw)).toEqual([
      { name: 'Milk', category: 'FRIDGE' },
      { name: 'Rice' },
    ]);
  });

  it('drops invalid entries but keeps valid ones', () => {
    const raw = JSON.stringify([{ name: 'Milk' }, { category: 'FRIDGE' }, { name: '' }]);
    expect(parseExtractionResponse(raw)).toEqual([{ name: 'Milk' }]);
  });

  it('returns an empty array for malformed JSON', () => {
    expect(parseExtractionResponse('not json')).toEqual([]);
  });

  it('returns an empty array when the top level is not an array', () => {
    expect(parseExtractionResponse(JSON.stringify({ name: 'Milk' }))).toEqual([]);
  });

  it('rejects an invalid category value', () => {
    const raw = JSON.stringify([{ name: 'Milk', category: 'NOT_A_CATEGORY' }]);
    expect(parseExtractionResponse(raw)).toEqual([]);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run tests/lib/extraction.test.ts`
Expected: FAIL — `@/lib/extraction` does not exist yet.

- [ ] **Step 3: Write `src/lib/extraction.ts`**

```ts
import { z } from 'zod';

export const CategorySchema = z.enum(['PANTRY', 'FRIDGE', 'FREEZER', 'HOUSEHOLD']);

export const ExtractedItemSchema = z.object({
  name: z.string().min(1),
  category: CategorySchema.optional(),
  quantity: z.string().optional(),
});

export type ExtractedItem = z.infer<typeof ExtractedItemSchema>;

export function parseExtractionResponse(raw: string): ExtractedItem[] {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return [];
  }
  if (!Array.isArray(parsed)) return [];

  const items: ExtractedItem[] = [];
  for (const candidate of parsed) {
    const result = ExtractedItemSchema.safeParse(candidate);
    if (result.success) {
      items.push(result.data);
    }
  }
  return items;
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run tests/lib/extraction.test.ts`
Expected: PASS (5 tests)

- [ ] **Step 5: Write the failing test for `claude.ts`**

```ts
// tests/lib/claude.test.ts
import { describe, it, expect, vi, beforeEach } from 'vitest';

const mockCreate = vi.fn();

vi.mock('@anthropic-ai/sdk', () => ({
  default: vi.fn().mockImplementation(() => ({
    messages: { create: mockCreate },
  })),
}));

import { extractItemsFromImage } from '@/lib/claude';

describe('extractItemsFromImage', () => {
  beforeEach(() => {
    mockCreate.mockReset();
  });

  it('returns parsed items from the API text response', async () => {
    mockCreate.mockResolvedValue({
      content: [{ type: 'text', text: '[{"name":"Milk","category":"FRIDGE"}]' }],
    });

    const items = await extractItemsFromImage({
      imageBase64: 'ZmFrZQ==',
      mediaType: 'image/jpeg',
      mode: 'shelf',
    });

    expect(items).toEqual([{ name: 'Milk', category: 'FRIDGE' }]);
    expect(mockCreate).toHaveBeenCalledTimes(1);
  });

  it('returns an empty array when the response has no text block', async () => {
    mockCreate.mockResolvedValue({ content: [] });

    const items = await extractItemsFromImage({
      imageBase64: 'ZmFrZQ==',
      mediaType: 'image/jpeg',
      mode: 'receipt',
    });

    expect(items).toEqual([]);
  });
});
```

- [ ] **Step 6: Run test to verify it fails**

Run: `npx vitest run tests/lib/claude.test.ts`
Expected: FAIL — `@/lib/claude` does not exist yet.

- [ ] **Step 7: Write `src/lib/claude.ts`**

```ts
import Anthropic from '@anthropic-ai/sdk';
import { parseExtractionResponse, type ExtractedItem } from './extraction';

const anthropic = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

export type ScanMode = 'receipt' | 'shelf';

const RECEIPT_PROMPT = `You are extracting grocery items from a photo of a store receipt.
List every distinct product line you can identify.
Return ONLY a JSON array like [{"name": "...", "category": "PANTRY"|"FRIDGE"|"FREEZER"|"HOUSEHOLD", "quantity": "..."}].
Omit "category" or "quantity" for a given item if you can't confidently infer it. No prose, no markdown code fences, just the JSON array.`;

const SHELF_PROMPT = `You are identifying grocery or household items visible in a photo of a pantry shelf, fridge, or freezer.
List every distinct item you can identify.
Return ONLY a JSON array like [{"name": "...", "category": "PANTRY"|"FRIDGE"|"FREEZER"|"HOUSEHOLD"}].
Omit "category" if you can't confidently infer it. No prose, no markdown code fences, just the JSON array.`;

export async function extractItemsFromImage(params: {
  imageBase64: string;
  mediaType: 'image/jpeg' | 'image/png' | 'image/heic';
  mode: ScanMode;
}): Promise<ExtractedItem[]> {
  const prompt = params.mode === 'receipt' ? RECEIPT_PROMPT : SHELF_PROMPT;

  const response = await anthropic.messages.create({
    model: 'claude-sonnet-5',
    max_tokens: 2048,
    messages: [
      {
        role: 'user',
        content: [
          { type: 'image', source: { type: 'base64', media_type: params.mediaType, data: params.imageBase64 } },
          { type: 'text', text: prompt },
        ],
      },
    ],
  });

  const textBlock = response.content.find((block) => block.type === 'text');
  if (!textBlock || textBlock.type !== 'text') return [];

  return parseExtractionResponse(textBlock.text.trim());
}
```

- [ ] **Step 8: Run test to verify it passes**

Run: `npx vitest run tests/lib/claude.test.ts`
Expected: PASS (2 tests)

- [ ] **Step 9: Commit**

```bash
git add src/lib/extraction.ts src/lib/claude.ts tests/lib/extraction.test.ts tests/lib/claude.test.ts
git commit -m "Add receipt/shelf photo extraction via Claude vision API"
```

---

### Task 13: Scan upload UI and import review

**Files:**
- Create: `src/app/scan/actions.ts`
- Create: `src/app/scan/components/ScanForm.tsx`
- Create: `src/app/scan/receipt/page.tsx`
- Create: `src/app/scan/shelf/page.tsx`
- Modify: `src/lib/inventory.ts` — none needed (`bulkCreateInventoryItems` already exists from Task 6)

**Interfaces:**
- Consumes: `extractItemsFromImage` (Task 12), `bulkCreateInventoryItems` (Task 6), `db` (Task 2).
- Produces: `extractReceiptItemsAction(formData)`, `extractShelfItemsAction(formData)`, `confirmImportAction(items)` — used only by `ScanForm.tsx` within this task.

- [ ] **Step 1: Write `src/app/scan/actions.ts`**

```ts
'use server';

import { revalidatePath } from 'next/cache';
import { db } from '@/lib/db';
import { bulkCreateInventoryItems } from '@/lib/inventory';
import { extractItemsFromImage, type ScanMode } from '@/lib/claude';
import type { ExtractedItem } from '@/lib/extraction';
import type { Category } from '@prisma/client';

const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;
const ALLOWED_TYPES = new Set(['image/jpeg', 'image/png', 'image/heic']);

export type ExtractResult = { items: ExtractedItem[] } | { error: string };

async function extractItemsAction(mode: ScanMode, formData: FormData): Promise<ExtractResult> {
  const file = formData.get('image');
  if (!(file instanceof File)) {
    return { error: 'No image provided.' };
  }
  if (!ALLOWED_TYPES.has(file.type)) {
    return { error: 'Please upload a JPEG, PNG, or HEIC photo.' };
  }
  if (file.size > MAX_UPLOAD_BYTES) {
    return { error: 'That photo is too large (10MB max).' };
  }

  try {
    const buffer = Buffer.from(await file.arrayBuffer());
    const items = await extractItemsFromImage({
      imageBase64: buffer.toString('base64'),
      mediaType: file.type as 'image/jpeg' | 'image/png' | 'image/heic',
      mode,
    });
    if (items.length === 0) {
      return { error: 'No items could be identified in that photo. Try another photo or add items manually.' };
    }
    return { items };
  } catch {
    return { error: 'Something went wrong reading that photo. Try again or add items manually.' };
  }
}

export async function extractReceiptItemsAction(formData: FormData): Promise<ExtractResult> {
  return extractItemsAction('receipt', formData);
}

export async function extractShelfItemsAction(formData: FormData): Promise<ExtractResult> {
  return extractItemsAction('shelf', formData);
}

export async function confirmImportAction(items: Array<{ name: string; category: Category }>): Promise<void> {
  await bulkCreateInventoryItems(db, items);
  revalidatePath('/inventory');
}
```

- [ ] **Step 2: Write `src/app/scan/components/ScanForm.tsx`**

```tsx
'use client';

import { useState, type ChangeEvent } from 'react';
import type { Category } from '@prisma/client';
import type { ExtractedItem } from '@/lib/extraction';
import { extractReceiptItemsAction, extractShelfItemsAction, confirmImportAction } from '../actions';

const CATEGORIES: Category[] = ['PANTRY', 'FRIDGE', 'FREEZER', 'HOUSEHOLD'];

type ReviewItem = ExtractedItem & { include: boolean };

export function ScanForm({ mode }: { mode: 'receipt' | 'shelf' }) {
  const [items, setItems] = useState<ReviewItem[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);

  async function handleFileChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    setLoading(true);
    setError(null);
    setDone(false);

    const formData = new FormData();
    formData.set('image', file);
    const action = mode === 'receipt' ? extractReceiptItemsAction : extractShelfItemsAction;
    const result = await action(formData);

    setLoading(false);
    if ('error' in result) {
      setError(result.error);
      setItems(null);
      return;
    }
    setItems(result.items.map((item) => ({ ...item, include: true })));
  }

  function updateItem(index: number, patch: Partial<ReviewItem>) {
    if (!items) return;
    const next = [...items];
    next[index] = { ...next[index], ...patch };
    setItems(next);
  }

  async function handleConfirm() {
    if (!items) return;
    const toCreate = items
      .filter((item) => item.include)
      .map((item) => ({ name: item.name, category: (item.category ?? 'PANTRY') as Category }));
    await confirmImportAction(toCreate);
    setItems(null);
    setDone(true);
  }

  return (
    <div className="space-y-4">
      <input type="file" accept="image/jpeg,image/png,image/heic" onChange={handleFileChange} disabled={loading} />
      {loading && <p>Reading photo…</p>}
      {done && <p className="text-green-700">Items added to inventory.</p>}
      {error && <p className="text-red-600">{error}</p>}

      {items && items.length > 0 && (
        <div className="space-y-2">
          {items.map((item, i) => (
            <div key={i} className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={item.include}
                onChange={(e) => updateItem(i, { include: e.target.checked })}
              />
              <input
                type="text"
                value={item.name}
                onChange={(e) => updateItem(i, { name: e.target.value })}
                className="rounded border px-2 py-1"
              />
              <select
                value={item.category ?? 'PANTRY'}
                onChange={(e) => updateItem(i, { category: e.target.value as Category })}
                className="rounded border px-2 py-1"
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
          ))}
          <button onClick={handleConfirm} className="rounded bg-green-600 px-4 py-2 text-white">
            Add {items.filter((i) => i.include).length} items to inventory
          </button>
        </div>
      )}
    </div>
  );
}
```

- [ ] **Step 3: Write `src/app/scan/receipt/page.tsx` and `src/app/scan/shelf/page.tsx`**

```tsx
// src/app/scan/receipt/page.tsx
import { ScanForm } from '../components/ScanForm';

export default function ScanReceiptPage() {
  return (
    <main className="mx-auto max-w-2xl space-y-4 p-6">
      <h1 className="text-2xl font-semibold">Scan receipt</h1>
      <p className="text-gray-600">Upload a photo of a grocery receipt to bulk-add items to your inventory.</p>
      <ScanForm mode="receipt" />
    </main>
  );
}
```

```tsx
// src/app/scan/shelf/page.tsx
import { ScanForm } from '../components/ScanForm';

export default function ScanShelfPage() {
  return (
    <main className="mx-auto max-w-2xl space-y-4 p-6">
      <h1 className="text-2xl font-semibold">Scan shelf</h1>
      <p className="text-gray-600">
        Upload a photo of a pantry shelf, fridge, or freezer to bulk-add the items you see to your inventory.
      </p>
      <ScanForm mode="shelf" />
    </main>
  );
}
```

- [ ] **Step 4: Manual verification**

Run: `npm run dev`, visit `/scan/receipt` and `/scan/shelf`.
Expected: uploading a real receipt photo returns a review list of candidate items with editable name/category and a checkbox to exclude; confirming adds the checked items to `/inventory`. Uploading a blurry/unrelated photo shows the friendly "no items identified" error with no crash. Uploading a >10MB or non-image file shows the corresponding validation error.

- [ ] **Step 5: Commit**

```bash
git add src/app/scan
git commit -m "Add receipt/shelf photo scan and import review UI"
```

---

### Task 14: Deploy to Vercel

**Files:**
- None (operational task — account setup and environment configuration)

**Interfaces:**
- Consumes: the full app from Tasks 1–13.
- Produces: a public URL serving the deployed app.

- [ ] **Step 1: Push the repo to a GitHub remote**

```bash
gh repo create household-platform --private --source=. --remote=origin
git push -u origin main
```

- [ ] **Step 2: Create a Vercel project (manual, one-time)**

1. Go to https://vercel.com, sign in, click "Add New Project."
2. Import the `household-platform` GitHub repo.
3. Framework preset should auto-detect as Next.js — leave build settings default.

- [ ] **Step 3: Set production environment variables in Vercel**

In the Vercel project's Settings → Environment Variables, add for Production (and Preview if desired):
- `DATABASE_URL` — your Neon connection string (can reuse the same Neon project, or create a second Neon database for production if you want dev/prod separated)
- `HOUSEHOLD_PASSCODE` — your chosen passcode
- `SESSION_SECRET` — a random 32+ character string (e.g. generate with `openssl rand -base64 32`)
- `ANTHROPIC_API_KEY` — your Anthropic API key

- [ ] **Step 4: Run the production migration**

From your local machine, pointed at the production `DATABASE_URL` (temporarily set it in your shell, or use `DATABASE_URL=... npx prisma migrate deploy`):

```bash
DATABASE_URL="<your production connection string>" npx prisma migrate deploy
```
Expected: applies the `init` migration to the production database.

- [ ] **Step 5: Deploy**

Trigger a deploy from the Vercel dashboard ("Deploy") or push to `main` if auto-deploy is on.
Expected: build succeeds; visiting the assigned `*.vercel.app` URL redirects to `/login`; logging in with `HOUSEHOLD_PASSCODE` reaches `/inventory`.

- [ ] **Step 6: Verify end-to-end on the deployed URL**

Manually check on the live URL: add an item, cycle its status, edit it, delete it, add an appliance, and run one receipt or shelf scan through to a successful import.

---

## Self-Review Notes

- **Spec coverage:** every Phase 1 feature (1–10 in the spec) maps to a task — list/grouping (8), quick add (8), status cycle (6, 8), edit/delete (6, 9, 8), use-soon (6, 8), scan receipt/shelf (12, 13), import review (13), appliance list (10, 11). Auth (3, 4, 5), deployment (14), and the data model (2) are covered. No spec section is without a task.
- **Placeholder scan:** no TBD/TODO/"add appropriate handling" phrases; every step has literal code or an exact command.
- **Type consistency:** `Category`, `Status`, `InventoryItem`, `Appliance`, `ExtractedItem` are defined once (Prisma schema / `extraction.ts`) and reused with matching names across all later tasks (`lib/inventory.ts`, `app/inventory/actions.ts`, `app/inventory/page.tsx`, `lib/claude.ts`, `app/scan/actions.ts`, `app/scan/components/ScanForm.tsx`). Function names (`cycleStatus`, `isExpiringSoon`, `bulkCreateInventoryItems`, etc.) are consistent between their defining task and every consuming task.
