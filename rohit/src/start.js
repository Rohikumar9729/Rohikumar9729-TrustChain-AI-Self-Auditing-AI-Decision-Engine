import { createCsrfMiddleware, createStart } from "@tanstack/react-start";
import { authMiddleware } from "@/lib/auth-middleware";

const csrfMiddleware = createCsrfMiddleware({ filter: (context) => context.handlerType === "serverFn" });

export const startInstance = createStart(() => ({
  functionMiddleware: [authMiddleware],
  requestMiddleware: [csrfMiddleware],
}));
