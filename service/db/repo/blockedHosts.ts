import { type DatabaseSync } from "node:sqlite";
import { z } from "zod";

const blockedHostSchema = z.object({
  id: z.number(),
  host_id: z.number(),
  reason: z.string().nullable(),
  created_at: z.string(),
});

export type BlockedHost = z.infer<typeof blockedHostSchema>;

export function createBlockedHostsRepo(db: DatabaseSync) {
  return {
    blockHost(host_id: number, reason?: string): BlockedHost {
      const statement = `
        INSERT INTO blocked_hosts (host_id, reason)
        VALUES (?, ?)
        ON CONFLICT (host_id)
        DO UPDATE SET reason = reason
        RETURNING *
      `;
      const row = db.prepare(statement).get(host_id, reason ?? null);
      return row as BlockedHost;
    },

    unblockHost(host_id: number): void {
      const statement = `
        DELETE FROM blocked_hosts WHERE host_id = ?
      `;
      db.prepare(statement).run(host_id);
    },

    hostBlocked(host_id: number): boolean {
      const statement = `
    SELECT EXISTS(SELECT 1 FROM blocked_hosts WHERE host_id = ?) AS is_blocked
  `;
      const row = db.prepare(statement).get(host_id);
      return row?.is_blocked === 1;
    },

    getBlockedHosts(): BlockedHost[] {
      const statement = `
        SELECT * FROM blocked_hosts
      `;
      return db.prepare(statement).all() as BlockedHost[];
    },
  };
}

if (import.meta.vitest) {
  const { describe, it, expect } = import.meta.vitest;
  const { createDb } = await import("../setup");

  describe("blocked_hosts repo (schema contract)", () => {
    it("returns a row matching BlockedHost shape and schema", async () => {
      const { repo } = await createDb({ mode: "memory" });
      const host = repo.hosts.upsert("https", "example.com", null);
      const blockedHost = repo.blockedHosts.blockHost(host.id, "test reason");

      const validatedBlockedHost = blockedHostSchema.parse(blockedHost);
      expect(validatedBlockedHost.host_id).toBe(host.id);
      expect(validatedBlockedHost.reason).toBe("test reason");
      expect(validatedBlockedHost.created_at).toBeDefined();
      expect(typeof validatedBlockedHost.created_at).toBe("string");
    });

    it("returns a row matching BlockedHost shape and schema when no reason is provided", async () => {
      const { repo } = await createDb({ mode: "memory" });
      const host = repo.hosts.upsert("https", "example.com", null);
      const blockedHost = repo.blockedHosts.blockHost(host.id);

      const validatedBlockedHost = blockedHostSchema.parse(blockedHost);
      expect(validatedBlockedHost.host_id).toBe(host.id);
      expect(validatedBlockedHost.reason).toBe(null);
      expect(validatedBlockedHost.created_at).toBeDefined();
      expect(typeof validatedBlockedHost.created_at).toBe("string");
    });

    it("blocks a host", async () => {
      const { repo } = await createDb({ mode: "memory" });
      const host = repo.hosts.upsert("https", "example.com", null);
      const blockedHost = repo.blockedHosts.blockHost(host.id);
      expect(blockedHost).toBeDefined();
      expect(blockedHost.host_id).toBe(host.id);
    });

    it("unblocks a host", async () => {
      const { repo } = await createDb({ mode: "memory" });
      const host = repo.hosts.upsert("https", "example.com", null);
      repo.blockedHosts.blockHost(host.id);
      expect(repo.blockedHosts.getBlockedHosts()).toHaveLength(1);
      repo.blockedHosts.unblockHost(host.id);
      const found = repo.blockedHosts.getBlockedHosts();
      expect(found).toHaveLength(0);
    });

    it("returns true if a host is blocked", async () => {
      const { repo } = await createDb({ mode: "memory" });
      const host = repo.hosts.upsert("https", "example.com", null);
      repo.blockedHosts.blockHost(host.id);
      expect(repo.blockedHosts.hostBlocked(host.id)).toBe(true);
    });

    it("returns false if a host is not blocked", async () => {
      const { repo } = await createDb({ mode: "memory" });
      const host = repo.hosts.upsert("https", "example.com", null);
      expect(repo.blockedHosts.hostBlocked(host.id)).toBe(false);
    });
  });
}
