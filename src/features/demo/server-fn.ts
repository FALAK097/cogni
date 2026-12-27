import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import {
  getPublicDemoRecord,
  sanitizePublicDemoPayload,
} from "@/features/demo/server/demo-service";
import { getDb } from "@/lib/db/client";

export const getPublicDemoConfig = createServerFn({ method: "GET" })
  .validator(z.object({ slug: z.string().min(1).max(120) }))
  .handler(async ({ data }) => {
    const record = await getPublicDemoRecord(getDb(), data.slug);
    return record ? sanitizePublicDemoPayload(record) : null;
  });
