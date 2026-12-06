import type { FastifyPluginAsync } from "fastify";
import { z } from "zod";
import { reportSchema } from "@nestly/shared";
import type { ModerationService } from "./service";

const blockBodySchema = z.object({ blockedId: z.string().uuid() }).strict();
const blockParamsSchema = z.object({ blockedId: z.string().uuid() }).strict();

export interface ModerationRoutesOptions {
  service: ModerationService;
}

export const moderationRoutes: FastifyPluginAsync<ModerationRoutesOptions> = async (
  app,
  options,
) => {
  app.post(
    "/blocks",
    { preHandler: app.authenticate },
    async (request, reply): Promise<void> => {
      const body = blockBodySchema.parse(request.body);
      const result = await options.service.block(request.currentUser!.id, body.blockedId);
      reply.code(201).send(result);
    },
  );

  app.delete(
    "/blocks/:blockedId",
    { preHandler: app.authenticate },
    async (request, reply): Promise<void> => {
      const params = blockParamsSchema.parse(request.params);
      const result = await options.service.unblock(
        request.currentUser!.id,
        params.blockedId,
      );
      reply.code(200).send(result);
    },
  );

  app.get(
    "/blocks",
    { preHandler: app.authenticate },
    async (request, reply): Promise<void> => {
      const result = await options.service.listBlocked(request.currentUser!.id);
      reply.code(200).send(result);
    },
  );

  // Reporting is deliberately rate-limited below the global limit: it is a
  // safety action, not a browsing one.
  app.post(
    "/reports",
    {
      preHandler: app.authenticate,
      config: { rateLimit: { max: 10, timeWindow: "1 minute" } },
    },
    async (request, reply): Promise<void> => {
      const body = reportSchema.parse(request.body);
      const result = await options.service.report(request.currentUser!.id, body);
      reply.code(201).send(result);
    },
  );

  app.get(
    "/reports",
    { preHandler: app.authenticate },
    async (request, reply): Promise<void> => {
      const result = await options.service.listReports(request.currentUser!.id);
      reply.code(200).send(result);
    },
  );
};
