import { Prisma } from "@/generated/prisma/client";
import { protectContactArgs, revealContactResult } from "./server-contact-transform";

export const serverContactExtension = Prisma.defineExtension({
  name: "schooldb-server-managed-contact-storage",
  query: { $allModels: { async $allOperations({ model, operation, args, query }) {
    const protectedArgs = protectContactArgs(model, operation, args);
    // Prisma owns the transaction connection. Never dispatch through a second
    // client here: nested operations and interactive transactions stay atomic.
    const result = await query(protectedArgs as typeof args);
    return revealContactResult(model, result);
  } } },
});
