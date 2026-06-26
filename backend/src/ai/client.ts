import { createOpenAI } from "@ai-sdk/openai";
import type { Env } from "../types";

export function getAI(env: Env) {
  return createOpenAI({
    baseURL: "https://openrouter.ai/api/v1",
    apiKey: env.OPENROUTER_API_KEY,
    headers: {
      "HTTP-Referer": "https://codetopost.app",
      "X-Title": "Code to Post",
    },
  });
}
