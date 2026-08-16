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
