import { createHash } from "node:crypto";

const BASE62_CHARS = "0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ";

function bufferToBase62(bytes: Buffer): string {
  let value = 0n;
  let digits = "";

  // Turn raw bytes into single non-negative integer. For each byte, shift the current value
  // left by 8 bits and set new low 8 bits to the current byte.
  for (let i = 0; i < bytes.length; i++) {
    value = (value << 8n) | BigInt(bytes[i]);
  }

  // Write the number in base62. Do this by repeatedly dividing by 62 and taking the remainder.
  for (; value > 0n; value = value / 62n) {
    digits = BASE62_CHARS[Number(value % 62n)] + digits;
  }

  // If the buffer is all zeros, return a single "0" instead of an empty string.
  return digits || BASE62_CHARS[0];
}

/**
 * Encodes a short URL to Base62 using a hash of the host, path, query, and fragment.
 *
 * Base62 was chosed because the character set is URL-safe and relatively compact.
 *
 * This is a four-step process:
 *
 * 1. Construct a string from the input parts, delimited by the ASCII unit separator (U+001E). The
 *    delimiter is deliberately chosen because it's a character that is invalid in URLs.
 * 2. Hash the string using SHA-256. Note that Node's `createHash` is synchronous, i.e. it'll block,
 *    but it should be fine for this use case. Possibly prefer `crypto.subtle` if want async?
 * 3. Take the first 5 bytes of the hash.
 * 4. Convert the bytes to a Base62 string.
 *
 * It is assumed that validation has already occurred at the point input is passed into
 * this function, so no further validation is performed.
 */
export function encodeShortUrl(
  hostId: number,
  path: string,
  query: string,
  fragment: string,
): string {
  const delimitedString = `${hostId}\x1E${path}\x1E${query}\x1E${fragment}`;
  const hashedString = createHash("sha256").update(delimitedString).digest();
  const bytes = hashedString.subarray(0, 5);
  const base62String = bufferToBase62(bytes);

  return base62String;
}

if (import.meta.vitest) {
  const { describe, it, expect } = import.meta.vitest;

  describe("encodeShortUrl", () => {
    it("should produce a nonempty string", () => {
      const shortUrl = encodeShortUrl(1, "path", "query", "fragment");
      expect(shortUrl).toBeTypeOf("string");
      expect(shortUrl.length).toBeGreaterThan(0);
    });

    it("returns only Base62 characters (URL-safe, no reserved chars)", () => {
      const shortUrl = encodeShortUrl(1, "path", "query", "fragment");
      const base62Regex = /^[0-9a-zA-Z]+$/;
      expect(shortUrl).toMatch(base62Regex);
    });

    it("returns a string of bounded length (5 bytes in base62 => 1–10 chars)", () => {
      const shortUrl = encodeShortUrl(1, "path", "query", "fragment");
      expect(shortUrl.length).toBeGreaterThanOrEqual(1);
      expect(shortUrl.length).toBeLessThanOrEqual(10);
    });

    it("is deterministic: same inputs produce the same output", () => {
      const a = encodeShortUrl(1, "path", "query", "fragment");
      const b = encodeShortUrl(1, "path", "query", "fragment");
      expect(a).toBe(b);
    });

    it("produces different outputs for different inputs", () => {
      const a = encodeShortUrl(1, "path", "query", "fragment");
      const b = encodeShortUrl(2, "path", "query", "fragment");
      const c = encodeShortUrl(1, "other", "query", "fragment");
      const d = encodeShortUrl(1, "path", "other", "fragment");
      const e = encodeShortUrl(1, "path", "query", "other");
      expect(new Set([a, b, c, d, e]).size).toBe(5);
    });
  });
}
