import { cache } from "react";
import { prisma } from "@/lib/prisma";
import { ApiError } from "@/lib/errors";
import { readStudioSchemaReady } from "./studio-schema";

// Request-scoped only: applying the migration takes effect on the next request.
export const isStudioSchemaReady = cache(() => readStudioSchemaReady(
  <T>(strings: TemplateStringsArray, ...values: unknown[]) => prisma.$queryRaw<T>(strings, ...values),
));

export async function requireStudioSchema() {
  if (!await isStudioSchemaReady()) throw new ApiError(503,
    "Report Studio setup is pending. Apply the Report Studio database migration, then refresh. For local development, run npm run db:migrate:local in the project terminal.",
  );
}
