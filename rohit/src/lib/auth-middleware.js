import { createMiddleware } from "@tanstack/react-start";

export const authMiddleware = createMiddleware({ type: "function" }).server(async ({ next }) => {
  const { currentUser } = await import("@/lib/auth.server");
  return next({ context: { user: await currentUser() } });
});

export const requireUser = createMiddleware({ type: "function" }).server(async ({ next, context }) => {
  const { currentUser, setUnauthorizedStatus } = await import("@/lib/auth.server");
  const user = context.user || (await currentUser());
  if (!user) {
    setUnauthorizedStatus();
    throw Object.assign(new Error("Sign in is required."), { status: 401, code: "UNAUTHORIZED" });
  }
  return next({ context: { user } });
});
