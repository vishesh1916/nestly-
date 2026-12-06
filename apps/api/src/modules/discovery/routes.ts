import type { FastifyPluginAsync } from "fastify";
import { z } from "zod";
import { DECK_DEFAULT_LIMIT, DECK_MAX_LIMIT } from "@nestly/shared";
import type { DiscoveryService } from "./service";

const deckQuerySchema = z
  .object({
    limit: z.coerce.number().int().min(1).max(DECK_MAX_LIMIT).default(DECK_DEFAULT_LIMIT),
  })
  .strip();

export interface DiscoveryRoutesOptions {
  service: DiscoveryService;
}

export const discoveryRoutes: FastifyPluginAsync<DiscoveryRoutesOptions> = async (
  app,
  options,
) => {
  app.get(
    "/deck",
    { preHandler: app.authenticate },
    async (request, reply): Promise<void> => {
      const query = deckQuerySchema.parse(request.query);
      const deck = await options.service.getDeck(request.currentUser!.id, query.limit);
      reply.code(200).send(deck);
    },
  );
};
