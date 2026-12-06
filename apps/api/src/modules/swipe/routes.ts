import type { FastifyPluginAsync } from "fastify";
import { z } from "zod";
import type { SwipeService } from "./service";

const swipeBodySchema = z
  .object({
    targetUserId: z.string().uuid(),
    direction: z.enum(["LIKE", "PASS"]),
    idempotencyKey: z.string().trim().min(8).max(128),
  })
  .strict();

export interface SwipeRoutesOptions {
  service: SwipeService;
}

export const swipeRoutes: FastifyPluginAsync<SwipeRoutesOptions> = async (
  app,
  options,
) => {
  app.post(
    "/swipe",
    {
      preHandler: app.authenticate,
      config: { rateLimit: { max: 60, timeWindow: "1 minute" } },
    },
    async (request, reply): Promise<void> => {
      const body = swipeBodySchema.parse(request.body);
      const result = await options.service.record(request.currentUser!.id, body);
      reply.code(200).send(result);
    },
  );
};
