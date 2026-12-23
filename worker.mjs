import { httpServerHandler } from "cloudflare:node";
import backendModule from "./server.js";

const { app, initializeBackend } = backendModule;
const port = 8787;
app.listen(port);

const handleRequest = httpServerHandler({ port });

// Workers cannot share sockets between requests, but requests handled by the
// same Durable Object can. All MongoDB access therefore happens in here.
export class MongoDatabase {
  constructor(state, env) {
    this.state = state;
    this.env = env;
    this.ready = null;
  }

  async fetch(request) {
    // Concurrent requests share one attempt; a failed attempt is retried by the
    // next request.
    this.ready ??= initializeBackend(this.env).catch((error) => {
      this.ready = null;
      throw error;
    });

    try {
      await this.ready;
    } catch (error) {
      console.error(
        "Backend initialization failed:",
        error instanceof Error ? error.message : String(error)
      );
      return Response.json(
        { success: false, message: "Backend initialization failed." },
        { status: 503 }
      );
    }

    return handleRequest.fetch(request, this.env, this.state);
  }
}

export default {
  async fetch(request, env, context) {
    if (new URL(request.url).pathname === "/") {
      return handleRequest.fetch(request, env, context);
    }

    const id = env.MONGO_DATABASE.idFromName("primary");
    const databaseObject = env.MONGO_DATABASE.get(id, { locationHint: "apac" });
    return databaseObject.fetch(request);
  },
};
