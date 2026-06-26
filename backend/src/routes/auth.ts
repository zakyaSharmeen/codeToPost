import { Hono } from "hono";
import { createAuth } from "../lib/auth";
import type { HonoEnv } from "../types";

export const authRoute = new Hono<HonoEnv>();

authRoute.on(["GET", "POST"], "/auth/**", async (c) => {
  try {
    const auth = createAuth(c.env);
    return await auth.handler(c.req.raw);
  } catch (err) {
    console.error("[auth handler error]", err);
    return c.json({ error: String(err) }, 500);
  }
});
