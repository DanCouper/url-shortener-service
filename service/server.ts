import { serve } from "@hono/node-server";
import { serveStatic } from "@hono/node-server/serve-static";
import { sValidator } from "@hono/standard-validator";
import { Hono } from "hono";
import { logger } from "hono/logger";
import { z } from "zod";

import { createDb } from "./db/setup.ts";
import { encodeShortUrl } from "./lib.ts";

const app = new Hono();

const createUrlSchema = z.object({
  longUrl: z
    .string()
    .trim()
    .min(1, "longUrl must be nonempty")
    .url("invalid URL")
    .transform((urlString) => new URL(urlString)),
});

export async function createApp(opts: { mode: "file" | "memory" }) {
  const { repo } = await createDb({ mode: opts.mode });

  app.post("/createurl", sValidator("json", createUrlSchema), async (c) => {
    const {
      longUrl: { protocol, hostname, port, pathname, search, hash },
    } = c.req.valid("json");

    // FIXME: Normalise input better, do this in the validator
    const scheme = protocol.replace(/:$/, "");
    const portNumber = port && port !== "" ? parseInt(port, 10) : null;

    const { id: hostId } = repo.hosts.upsert(scheme, hostname, portNumber);

    if (repo.blockedHosts.hostBlocked(hostId)) {
      return c.json({ error: "Host is blocked" }, 403);
    }

    // FIXME: Normalise input better, do this in the validator
    const path = pathname || "/";
    const query = search ? search.slice(1) : "";
    const fragment = hash ? hash.slice(1) : "";

    const shortCode = encodeShortUrl(hostId, path, query, fragment);

    repo.shortUrls.upsert({
      host_id: hostId,
      short_code: shortCode,
      path: path,
      query: query,
      fragment: fragment,
      expires_at: null,
    });

    return c.json({ shortUrl: shortCode });
  });

  app.get("/:shorturl", async (c) => {
    const shortUrl = repo.shortUrls.findByCode({ short_code: c.req.param("shorturl") });
    if (!shortUrl) {
      return c.text("Short URL not found", 404);
    }

    const host = repo.hosts.findById(shortUrl.host_id);
    if (!host) {
      return c.text("Host not found", 404);
    } else if (repo.blockedHosts.hostBlocked(host.id)) {
      return c.text("Host is blocked", 403);
    }

    // FIXME: horrible
    const origin = host.port
      ? `${host.scheme}://${host.host}:${host.port}`
      : `${host.scheme}://${host.host}`;
    const path = shortUrl.path || "/";
    const query = shortUrl.query ? `?${shortUrl.query}` : "";
    const fragment = shortUrl.fragment ? `#${shortUrl.fragment}` : "";
    const target = `${origin}${path}${query}${fragment}`;

    return c.redirect(target, 302);
  });

  // TODO: add stats and check endpoints
  // app.get("/:shorturl/stats", async (c) => {
  //   return c.text("Showing stats for the short URL");
  // });
  // app.get("/:shorturl/check", async (c) => {
  //   return c.text("Checking if the short URL is valid");
  // });

  return app;
}

async function main() {
  const app = await createApp({ mode: "file" });
  app.use(logger());
  // FIXME: this is just dumped in so I've got a browser client to play with
  app.use("/client/*", serveStatic({ root: "./" }));
  app.get("/", serveStatic({ path: "./client/index.html" }));

  serve(
    {
      fetch: app.fetch,
      port: 3000,
    },
    (info) => {
      console.log(`Server is running on http://localhost:${info.port}`);
    },
  );
}

try {
  await main();
} catch (error) {
  console.error("Error starting server:", error);
  process.exit(1);
}
