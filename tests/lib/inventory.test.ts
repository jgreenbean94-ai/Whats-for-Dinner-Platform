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
