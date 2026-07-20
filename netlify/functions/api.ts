/**
 * Netlify Functions API Handler
 * Thin adapter that reuses the modular Express server (single source of truth).
 */

import type { Handler, HandlerEvent, HandlerContext, HandlerResponse } from "@netlify/functions";
import serverless from "serverless-http";
import { createServer } from "../../server/index";

const app = createServer();
const serverlessHandler = serverless(app);

export const handler: Handler = async (
  event: HandlerEvent,
  context: HandlerContext
): Promise<HandlerResponse> => {
  // Rewrite path from /.netlify/functions/api/* to /api/*
  if (event.path.startsWith("/.netlify/functions/api")) {
    event.path = event.path.replace("/.netlify/functions/api", "/api");
  }

  if (event.path === "/api" || event.path === "/.netlify/functions/api") {
    event.path = "/api/ping";
  }

  try {
    const result = await serverlessHandler(event, context);
    return result as HandlerResponse;
  } catch (error) {
    console.error("[Netlify Handler Error]", error);
    return {
      statusCode: 500,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        success: false,
        error: "Internal server error",
        details: error instanceof Error ? error.message : "Unknown error",
      }),
    };
  }
};
