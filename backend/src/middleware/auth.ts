import { createMiddleware } from "hono/factory";
import { createAuth } from "../lib/auth";
import type { HonoEnv } from "../types";

export const requireAuth = createMiddleware<HonoEnv>(async (c, next) => {
  const auth = createAuth(c.env);
  const session = await auth.api.getSession({ headers: c.req.raw.headers });
  if (!session) {
    return c.json({ error: "Unauthorized" }, 401);
  }
  c.set("user", session.user as HonoEnv["Variables"]["user"]);
  c.set("session", session.session as HonoEnv["Variables"]["session"]);
  await next();
});
