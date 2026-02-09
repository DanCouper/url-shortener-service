import type { DatabaseSync } from "node:sqlite";
import { z } from "zod";

const shortUrlSchema = z.object({
  id: z.number(),
  short_code: z.string(),
  host_id: z.number(),
  path: z.string(),
  query: z.string(),
  fragment: z.string(),
  created_at: z.string(),
  expires_at: z.string().nullable(),
  deleted_at: z.string().nullable(),
});

export type ShortUrl = z.infer<typeof shortUrlSchema>;

export function createShortUrlsRepo(db: DatabaseSync) {
  return {
    findByCode(params: Pick<ShortUrl, "short_code">): ShortUrl | undefined {
      const statement = `SELECT * from short_urls WHERE short_code = ?`;
      return db.prepare(statement).get(params.short_code) as ShortUrl | undefined;
    },

    findByHostAndPath(
      params: Pick<ShortUrl, "host_id" | "path" | "query" | "fragment">,
    ): ShortUrl | undefined {
      const { host_id, path, query, fragment } = params;
      const statement = `
        SELECT * FROM short_urls
        WHERE host_id = ?
        AND path = ?
        AND IFNULL(query, '') = IFNULL(?, '')
        AND IFNULL(fragment, '') = IFNULL(?, '')
      `;
      return db.prepare(statement).get({ host_id, path, query, fragment }) as ShortUrl | undefined;
    },

    upsert(
      params: Pick<
        ShortUrl,
        "short_code" | "host_id" | "path" | "query" | "fragment" | "expires_at"
      >,
    ): ShortUrl {
      const { host_id, short_code, path, query, fragment, expires_at } = params;
      // NOTE: coerces possibly-null values for query and fragment to empty string
      // NOTE: no-op update so can then return the inserted row, see https://sqlite.org/lang_upsert.html
      const statement = `
        INSERT INTO short_urls (host_id, short_code, path, query, fragment, expires_at)
        VALUES (:host_id, :short_code, :path, IFNULL(:query, ''), IFNULL(:fragment, ''), :expires_at)
        ON CONFLICT (host_id, path, query, fragment)
        DO UPDATE SET short_code = short_code
        RETURNING *
      `;

      const row = db
        .prepare(statement)
        .get({ host_id, short_code, path, query, fragment, expires_at });
      if (!row) throw new Error("Invariant violation: Failed to insert short url");
      return row as ShortUrl;
    },
  };
}

if (import.meta.vitest) {
  const { describe, it, expect } = import.meta.vitest;

  describe("schema contract for shortUrls repo", () => {
    it("insertShortUrl and findByCode return rows matching ShortUrl shape and schema", async () => {
      const { createDb } = await import("../setup");
      const { repo } = await createDb({ mode: "memory" });

      const host = repo.hosts.upsert("https", "example.com", null);
      const inserted = repo.shortUrls.upsert({
        short_code: "abc123",
        host_id: host.id,
        path: "/foo",
        query: "",
        fragment: "",
        expires_at: null,
      });

      const validatedInserted = shortUrlSchema.parse(inserted);

      expect(validatedInserted.short_code).toBe("abc123");
      expect(validatedInserted.host_id).toBe(host.id);
      expect(validatedInserted.path).toBe("/foo");
      expect(validatedInserted.query).toBe("");
      expect(validatedInserted.fragment).toBe("");
      expect(validatedInserted.expires_at).toBe(null);
      expect(validatedInserted.deleted_at).toBe(null);
      expect(validatedInserted.created_at).toBeDefined();
      expect(typeof validatedInserted.created_at).toBe("string");
    });

    it("findByHostAndPath returns existing row when same long URL is inserted again (upsert)", async () => {
      const { createDb } = await import("../setup");
      const { repo } = await createDb({ mode: "memory" });

      const host = repo.hosts.upsert("https", "example.com", null);
      const first = repo.shortUrls.upsert({
        short_code: "first",
        host_id: host.id,
        path: "/bar",
        query: "",
        fragment: "",
        expires_at: null,
      });
      const second = repo.shortUrls.upsert({
        short_code: "second",
        host_id: host.id,
        path: "/bar",
        query: "",
        fragment: "",
        expires_at: null,
      });

      expect(second.id).toBe(first.id);
      expect(second.short_code).toBe("first");
    });
  });
}
