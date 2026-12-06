import { buildApp } from "./app";
import { env } from "./lib/env";
import { disconnectPrisma } from "./lib/prisma";

async function main(): Promise<void> {
  const app = await buildApp();

  const shutdown = async (signal: string): Promise<void> => {
    app.log.info({ signal }, "shutting down");
    await app.close();
    await disconnectPrisma();
    process.exit(0);
  };

  for (const signal of ["SIGINT", "SIGTERM"] as const) {
    process.on(signal, () => {
      void shutdown(signal);
    });
  }

  try {
    await app.listen({ host: env.API_HOST, port: env.API_PORT });
    app.log.info(
      {
        env: env.NODE_ENV,
        supabase: env.supabase ? "configured" : "missing (development OTP provider)",
      },
      "Nestly API listening",
    );
  } catch (error) {
    app.log.error({ err: error }, "failed to start");
    process.exit(1);
  }
}

void main();
