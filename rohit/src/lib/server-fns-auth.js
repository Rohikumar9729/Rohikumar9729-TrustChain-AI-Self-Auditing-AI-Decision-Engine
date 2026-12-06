import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

export const getSession = createServerFn({ method: "GET" }).handler(async () => {
  const { currentUser } = await import("@/lib/auth.server");
  return { user: await currentUser() };
});

export const signInWithPassword = createServerFn({ method: "POST" })
  .validator(z.object({ password: z.string().min(1).max(200) }))
  .handler(async ({ data }) => {
    const { signIn } = await import("@/lib/auth.server");
    return { user: await signIn(data.password) };
  });

export const signOutSession = createServerFn({ method: "POST" }).handler(async () => {
  const { signOut } = await import("@/lib/auth.server");
  signOut();
  return { user: null };
});
