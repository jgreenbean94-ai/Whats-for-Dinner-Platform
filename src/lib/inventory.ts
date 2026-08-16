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
