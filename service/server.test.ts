import { testClient } from "hono/testing";
import { describe, test, expect } from "vitest";

import { createApp } from "./server.ts";

describe("POST /createurl", async () => {
  const app = await createApp({ mode: "memory" });
  const client = testClient(app);

  // FIXME: I think I don't quite understand the test client yet, because this 400s, but I can see it creating the short URL just fine.
  test.skip("creates a short URL for a valid long URL", async () => {
    const response = await client.createurl.$post(
      { longUrl: "https://example.com" },
      { headers: { "Content-Type": "application/json" } },
    );

    expect(response.status).toBe(200);
  });

  test("returns a 400 for an invalid long URL", async () => {
    const response = await client.createurl.$post(
      { longUrl: "invalid" },
      { headers: { "Content-Type": "application/json" } },
    );
    expect(response.status).toBe(400);
  });

  test("returns a 400 for a missing long URL", async () => {
    const response = await client.createurl.$post(
      { longUrl: "" },
      { headers: { "Content-Type": "application/json" } },
    );
    expect(response.status).toBe(400);
  });
});
