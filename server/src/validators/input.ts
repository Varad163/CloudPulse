import { z } from "zod";
export const id = z.string().regex(/^[a-f\d]{24}$/i, "Invalid monitor ID");
export const input = z
  .object({
    name: z.string().trim().min(1).max(100),
    description: z.string().max(500).optional(),
    url: z.string().trim().max(2048).url(),
    interval: z.union([z.literal(1), z.literal(5), z.literal(10)]).optional(),
    timeout: z.number().int().min(500).max(30000).optional(),
    isEnabled: z.boolean().optional(),
  })
  .strict();
export const paging = z.object({
  page: z.coerce.number().int().positive().max(100000).default(1),
  limit: z.coerce.number().int().positive().max(100).default(20),
  monitorId: id.optional(),
  status: z.enum(["Down", "Operational", "Resolved", "Ongoing"]).optional(),
});
