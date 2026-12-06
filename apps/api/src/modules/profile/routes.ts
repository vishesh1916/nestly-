import type { FastifyPluginAsync } from "fastify";
import { compatibilityProfileSchema, profileBasicsSchema } from "@nestly/shared";
import { errors } from "../../lib/errors";
import type { ProfileService } from "./service";

export interface ProfileRoutesOptions {
  service: ProfileService;
}

export const profileRoutes: FastifyPluginAsync<ProfileRoutesOptions> = async (
  app,
  options,
) => {
  const { service } = options;

  app.get(
    "/me",
    { preHandler: app.authenticate },
    async (request, reply): Promise<void> => {
      const profile = await service.getProfile(request.currentUser!.id);
      reply.code(200).send(profile);
    },
  );

  app.put(
    "/me",
    { preHandler: app.authenticate },
    async (request, reply): Promise<void> => {
      // LEGAL: .strict() rejects any field outside the living-preference whitelist.
      const input = compatibilityProfileSchema.parse(request.body);
      const profile = await service.saveProfile(request.currentUser!.id, input);
      reply.code(200).send(profile);
    },
  );

  app.patch(
    "/me",
    { preHandler: app.authenticate },
    async (request, reply): Promise<void> => {
      const basics = profileBasicsSchema.parse(request.body);
      const profile = await service.updateBasics(request.currentUser!.id, basics);
      reply.code(200).send(profile);
    },
  );

  app.post(
    "/avatar",
    { preHandler: app.authenticate },
    async (request, reply): Promise<void> => {
      const file = await request.file();
      if (!file) throw errors.validation("Attach an image file");

      const buffer = await file.toBuffer();
      const result = await service.uploadAvatar(request.currentUser!.id, {
        buffer,
        mimetype: file.mimetype,
      });
      reply.code(201).send(result);
    },
  );
};
