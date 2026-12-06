import { z } from "zod";
import { MAX_MESSAGE_LENGTH } from "../constants";
import { sanitizePlainText } from "./common";

/** Chat message body: plain text, HTML stripped, length-bounded. */
export const sendMessageSchema = z
  .object({
    body: z
      .string()
      .transform((value) => sanitizePlainText(value, MAX_MESSAGE_LENGTH))
      .refine((value) => value.length > 0, "Write a message first")
      .refine(
        (value) => value.length <= MAX_MESSAGE_LENGTH,
        `Messages are limited to ${MAX_MESSAGE_LENGTH} characters`,
      ),
  })
  .strict();

export type SendMessageInput = z.infer<typeof sendMessageSchema>;
