import type { DatabaseSync } from 'node:sqlite';

export type Click = {
  id: number;
  short_url_id: number;
  clicked_at: string;
  user_agent: string | null;
  referer: string | null;
  remote_ip: string | null;
};

export function createClicksRepo(db: DatabaseSync) {
  return {
    recordClick(opts: {
      shortUrlId: number;
      userAgent?: string;
      referer?: string;
      remoteIp?: string;
    }): void {
      db.prepare(
        `INSERT INTO click_events
          (short_url_id, user_agent, referer, remote_ip)
         VALUES (?, ?, ?, ?)`
      ).run(
        opts.shortUrlId,
        opts.userAgent ?? null,
        opts.referer ?? null,
        opts.remoteIp ?? null
      );
    },

    countByShortUrlId(shortUrlId: number): number {
      const row = db
        .prepare(`SELECT COUNT(*) as n FROM click_events WHERE short_url_id = ?`)
        .get(shortUrlId) as { n: number };
      return row?.n ?? 0;
    },
  };
}