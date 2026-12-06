import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { getDatabase } from "@/lib/database.server";
import { ENTITY_NAMES } from "@/lib/entities";
import { requireUser } from "@/lib/auth-middleware";

const entity = z.enum(ENTITY_NAMES);
const query = z
  .record(z.string().min(1).max(80), z.union([z.string().max(1000), z.number().finite(), z.boolean(), z.null()]))
  .default({});

export const listRecords = createServerFn({ method: "GET" })
  .middleware([requireUser])
  .validator(
    z.object({
      entity,
      query,
      options: z
        .object({ sort: z.string().max(80).optional(), limit: z.number().int().min(0).max(1000).optional() })
        .optional(),
    }),
  )
  .handler(async ({ data }) => getDatabase().entities[data.entity].filter(data.query, data.options));

export const getRecord = createServerFn({ method: "GET" })
  .middleware([requireUser])
  .validator(z.object({ entity, id: z.string().min(1).max(100) }))
  .handler(async ({ data }) => getDatabase().entities[data.entity].get(data.id));

export const createPolicy = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(
    z.object({
      policy_key: z.string().min(1).max(80),
      domain_id: z.string().min(1).max(60),
      name: z.string().min(1).max(200),
      description: z.string().max(1000),
      priority: z.number().int().min(0).max(1000),
      enforcement: z.enum(["soft", "hard", "escalation"]),
      on_fail: z.enum(["REJECT", "REVIEW_REQUIRED"]),
      conditions: z.array(
        z.object({
          attribute: z.string().min(1).max(100),
          op: z.enum(["eq", "neq", "gt", "gte", "lt", "lte", "in", "not_in"]),
          value: z.union([z.string().max(500), z.number(), z.boolean(), z.array(z.string().max(100)).max(50)]),
          label: z.string().max(300),
        }),
      ).max(20),
      version: z.number().int().min(1),
      active: z.boolean(),
    }),
  )
  .handler(async ({ data }) => getDatabase().entities.Policy.create(data));
