/*
 * Client-side security utilities: input sanitisation, protocol enforcement,
 * safe storage guards, and simple anti-spam throttling.
 */

// Strips ASCII control characters (except optional newlines) and Unicode bidi-override characters
// that can be abused for visual spoofing or header/CRLF injection.
const CTRL_SINGLE = /[\u0000-\u001F\u007F-\u009F\u200E\u200F\u202A-\u202E\u2066-\u2069]/g;
const CTRL_MULTI = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F-\u009F\u200E\u200F\u202A-\u202E\u2066-\u2069]/g;

export function sanitizeSingleLine(raw: string, maxLength: number): string {
  return raw
    .replace(/[\r\n]+/g, " ")
    .replace(CTRL_SINGLE, "")
    .replace(/\s{2,}/g, " ")
    .trim()
    .slice(0, maxLength);
}

export function sanitizeMultiline(raw: string, maxLength: number): string {
  return raw
    .replace(/\r\n?/g, "\n")
    .replace(CTRL_MULTI, "")
    .trim()
    .slice(0, maxLength);
}

const SAFE_EMAIL = /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9-]+(?:\.[a-zA-Z0-9-]+)+$/;

/** Strict email validation that rejects header-injection characters, spaces, and multiple addresses. */
export function isSafeEmail(raw: string): boolean {
  const email = sanitizeSingleLine(raw, 254);
  if (email.length < 5 || email.length > 254) return false;
  if (/[\s,;<>()[\]\\]/.test(email)) return false;
  return SAFE_EMAIL.test(email);
}

/** Validates that a URL uses an explicitly allowed protocol before navigation. */
export function isAllowedUrl(href: string, allowed: readonly string[] = ["https:"]): boolean {
  try {
    const parsed = new URL(href, window.location.origin);
    return allowed.includes(parsed.protocol);
  } catch {
    return false;
  }
}

/** Safely opens an external HTTPS link with noopener/noreferrer to prevent reverse tabnabbing. */
export function openSafeExternal(href: string): boolean {
  if (!isAllowedUrl(href, ["https:"])) return false;
  window.open(href, "_blank", "noopener,noreferrer");
  return true;
}

/** Lightweight sliding-window rate limiter for interactive inputs. */
export function createRateLimiter(minIntervalMs: number, maxInWindow: number, windowMs: number) {
  const hits: number[] = [];

  return {
    allow(now = Date.now()): boolean {
      while (hits.length > 0 && now - hits[0] > windowMs) {
        hits.shift();
      }
      if (hits.length > 0 && now - hits[hits.length - 1] < minIntervalMs) {
        return false;
      }
      if (hits.length >= maxInWindow) {
        return false;
      }
      hits.push(now);
      return true;
    },
  };
}

/** Safely parses JSON without allowing __proto__ / constructor keys to leak. */
export function safeJsonParse(raw: string): unknown {
  return JSON.parse(raw, (key, value) => {
    if (key === "__proto__" || key === "constructor" || key === "prototype") return undefined;
    return value;
  });
}
