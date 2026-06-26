export type Env = {
  project3_buildpost: D1Database;
  AI_QUEUE: Queue;
  BETTER_AUTH_SECRET: string;
  BETTER_AUTH_URL: string;
  OPENROUTER_API_KEY: string;
  GITHUB_APP_CLIENT_ID: string;
  GITHUB_APP_CLIENT_SECRET: string;
  GITHUB_APP_PRIVATE_KEY: string;
  GITHUB_APP_ID: string;
  TAVILY_API_KEY: string;
  LINKEDIN_CLIENT_ID: string;
  LINKEDIN_CLIENT_SECRET: string;
};

export type HonoEnv = {
  Bindings: Env;
  Variables: {
    user: { id: string; email: string; name: string };
    session: { id: string; userId: string };
  };
};
