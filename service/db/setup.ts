import { DatabaseSync } from "node:sqlite";
import { readFile } from "node:fs/promises";
import { createHostsRepo } from "./repo/hosts.ts";
import { createBlockedHostsRepo } from "./repo/blockedHosts.ts";
import { createShortUrlsRepo } from "./repo/shortUrls.ts";

export type Db = DatabaseSync;

export type Repo = {
  hosts: ReturnType<typeof createHostsRepo>;
  blockedHosts: ReturnType<typeof createBlockedHostsRepo>;
  shortUrls: ReturnType<typeof createShortUrlsRepo>;
};

/**
 * 1. Creates a database and initializes it with the schema.
 * 2. Creates a repository for each table in the database, based on this initialised Db.
 *
 * @param opts.mode - "file" for a file-based database, "memory" for an in-memory database.
 */
export async function createDb(opts: { mode: "file" | "memory" }): Promise<{ db: Db; repo: Repo }> {
  const db =
    opts.mode === "file"
      ? new DatabaseSync("./url_shortener.sqlite")
      : new DatabaseSync(":memory:");
  const schemaPath = new URL("./schema.sql", import.meta.url);
  const schemaSql = await readFile(schemaPath, "utf8");
  db.exec(schemaSql);

  return {
    db,
    repo: {
      hosts: createHostsRepo(db),
      blockedHosts: createBlockedHostsRepo(db),
      shortUrls: createShortUrlsRepo(db),
    },
  };
}
