import type { PrismaClient } from "@prisma/client";

let client: PrismaClient | null = null;

/**
 * Render's DATABASE_URL was pinned to `connection_limit=1`, which made every
 * page's parallel API calls queue behind each other. Supabase's transaction
 * pooler handles a handful of client connections comfortably, so the client
 * widens it to five unless the environment asks for something else.
 *
 * The value is set here rather than in the dashboard so the behaviour is
 * reviewable and identical in every environment.
 */
function tunedDatabaseUrl(): string | undefined {
  const raw = process.env.DATABASE_URL;
  if (!raw) return undefined;

  try {
    const url = new URL(raw);
    if (!url.searchParams.has("connection_limit")) return raw;
    url.searchParams.set(
      "connection_limit",
      process.env.PRISMA_CONNECTION_LIMIT ?? "5",
    );
    return url.toString();
  } catch {
    return raw;
  }
}

/**
 * Lazily constructs the Prisma client so unit tests can import modules that
 * depend on the repository layer without needing a database connection.
 */
export async function getPrisma(): Promise<PrismaClient> {
  if (!client) {
    const { PrismaClient: PrismaClientCtor } = await import("@prisma/client");
    const url = tunedDatabaseUrl();
    client = url
      ? new PrismaClientCtor({ datasources: { db: { url } } })
      : new PrismaClientCtor();
  }
  return client;
}

export async function disconnectPrisma(): Promise<void> {
  if (client) {
    await client.$disconnect();
    client = null;
  }
}
