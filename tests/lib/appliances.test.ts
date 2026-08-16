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
