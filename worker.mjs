import { httpServerHandler } from "cloudflare:node";
import backendModule from "./server.js";

const { app, initialize } = backendModule;
const port = 8787;
app.listen(port);

const handleRequest = httpServerHandler({ port });

export default {
  async fetch(request, env, context) {
    if (new URL(request.url).pathname === "/") {
      return handleRequest.fetch(request, env, context);
    }

    const initialization = initialize(env).catch((error) => {
      console.error("Backend initialization failed:", error.message);
      throw error;
    });

    try {
      await initialization;
      return handleRequest.fetch(request, env, context);
    } catch (error) {
      return Response.json(
        { success: false, message: "Backend initialization failed." },
        { status: 503 }
      );
    }
  },
};
