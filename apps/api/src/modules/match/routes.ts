import type { FastifyPluginAsync } from "fastify";
import { z } from "zod";
import type { MatchService } from "./service";

const matchParamsSchema = z.object({ id: z.string().uuid() }).strict();

export interface MatchRoutesOptions {
  service: MatchService;
}

export const matchRoutes: FastifyPluginAsync<MatchRoutesOptions> = async (
  app,
  options,
) => {
  app.get(
    "/matches",
    { preHandler: app.authenticate },
    async (request, reply): Promise<void> => {
      const result = await options.service.list(request.currentUser!.id);
      reply.code(200).send(result);
    },
  );

  app.get(
    "/matches/:id",
    { preHandler: app.authenticate },
    async (request, reply): Promise<void> => {
      const params = matchParamsSchema.parse(request.params);
      const result = await options.service.getDetail(request.currentUser!.id, params.id);
      reply.code(200).send(result);
    },
  );
};
