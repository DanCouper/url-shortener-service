import { type DatabaseSync } from "node:sqlite";
import { z } from "zod";

const hostSchema = z.object({
  id: z.number(),
  scheme: z.string(),
  host: z.string(),
  port: z.number().nullable(),
  created_at: z.string(),
});

export type Host = z.infer<typeof hostSchema>;

export function createHostsRepo(db: DatabaseSync) {
  return {
    upsert(scheme: string, host: string, port: number | null): Host {
      // NOTE: no-op update so can then return the inserted row, see https://sqlite.org/lang_upsert.html
      const statement = `
        INSERT INTO hosts (scheme, host, port)
        VALUES (?, ?, ?)
        ON CONFLICT (scheme, host, port)
        DO UPDATE SET scheme = scheme
        RETURNING *
      `;

      const row = db.prepare(statement).get(scheme, host, port);
      if (!row) throw new Error("Invariant violation: Failed to upsert host");
      return row as Host;
    },

    findById(id: number): Host | undefined {
      const statement = `SELECT * FROM hosts WHERE id = ?`;
      return db.prepare(statement).get(id) as Host | undefined;
    },
  };
}

if (import.meta.vitest) {
  const { describe, it, expect } = import.meta.vitest;
  const { createDb } = await import("../setup");

  describe("hosts repo (schema contract)", () => {
    it(" returns a row matching Host shape and schema", async () => {
      const { repo } = await createDb({ mode: "memory" });
      const host = repo.hosts.upsert("https", "example.com", null);

      const validatedHost = hostSchema.parse(host);

      expect(validatedHost.scheme).toBe("https");
      expect(validatedHost.host).toBe("example.com");
      expect(validatedHost.port).toBe(null);
    });
  });
}
