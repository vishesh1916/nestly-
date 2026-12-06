import type { PrismaClient } from "@prisma/client";

let client: PrismaClient | null = null;

/**
 * Lazily constructs the Prisma client so unit tests can import modules that
 * depend on the repository layer without needing a database connection.
 */
export async function getPrisma(): Promise<PrismaClient> {
  if (!client) {
    const { PrismaClient: PrismaClientCtor } = await import("@prisma/client");
    client = new PrismaClientCtor();
  }
  return client;
}

export async function disconnectPrisma(): Promise<void> {
  if (client) {
    await client.$disconnect();
    client = null;
  }
}
