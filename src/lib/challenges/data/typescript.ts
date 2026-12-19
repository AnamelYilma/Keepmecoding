import { SampleChallengeOption } from '../types';

export const TYPESCRIPT_CHALLENGES: SampleChallengeOption[] = [
  // ==========================================
  // LEVEL 1 (2 Challenges) - Foundations
  // ==========================================
  {
    id: 'ts-l1-expiry-guard',
    label: 'Track 1 (Level 1) - Check Login Ticket Expiry Time (TypeScript)',
    track: 1,
    level: 1,
    type: 'Build Logic',
    language: 'TypeScript',
    raw: `---METADATA---
track: 1
level: 1
type: Build Logic
topic: Authentication
title: Check Login Ticket Expiry Time
summary: Check if a clinic portal login ticket is still valid using its expiry time, the current time, and a small clock grace period.
editableLanguage: typescript
editableFiles: src/solution.ts

---TASK---
ACTION:
BUILD

REAL-LIFE STORY:
- A clinic patient portal lets patients sign in to view lab results. After signing in, the browser holds a login ticket with an expiry time.
- If an old or broken ticket still works, another person on a shared clinic computer could open private results.
- If a valid ticket fails because a phone clock is a few seconds behind, honest patients get locked out.
- login ticket = a short-lived pass the server gives your browser after you sign in.
- timestamp = a number that marks a point in time, here written as Unix time (whole seconds since January 1, 1970).
- clock skew = a small time difference between two computers whose clocks do not match.

GOAL:
- Write isTokenExpired. It answers one question: is this login ticket too old or broken to use?

CURRENT VS EXPECTED BEHAVIOR:
- Current: isTokenExpired always returns false, so expired or broken tickets are accepted.
- Expected: it returns true when the expiry time is zero, negative, not a real number (like NaN), or at or before the adjusted current time. It returns false only when the ticket is still in the future.

LEARN FIRST:
- Number.isFinite = checks that a value is a real number, not NaN or Infinity.
    function safePrice(p: number): number {
      if (!Number.isFinite(p) || p <= 0) return 0;
      return p;
    }
    console.log(safePrice(NaN), safePrice(15)); // prints: 0 15
- Default parameter = a fallback value used when the caller leaves an argument out.
    function addTip(bill: number, tip: number = 2): number {
      return bill + tip;
    }
    console.log(addTip(10), addTip(10, 5)); // prints: 12 15

BUSINESS LOGIC:
- An expiry of 0, a negative number, or a non-finite number like NaN is broken. Treat it as expired so a broken ticket never opens an account.
- A ticket that expires at the exact current second is already expired. Access must end on the boundary, not one second late.
- clockSkewSec gives a small grace window when clocks disagree. Ignore negative clockSkewSec values by treating them as 0, so a bad argument never shortens a valid ticket.

WHERE TO WORK:
- Edit: src/solution.ts, function isTokenExpired.
- Reference: None. Everything is in this single file.

HOW TO APPROACH THIS:
1. First ask: is tokenExpSec a real, positive number? Reject broken input before doing any math.
2. Next decide what the latest allowed cutoff time is, taking clockSkewSec into account.
3. Make sure a negative clockSkewSec cannot make the cutoff stricter.
4. Compare tokenExpSec against that cutoff and return true if it has expired.

EDGE CASES TO WATCH:
- tokenExpSec is 0, negative, or NaN -> returns true.
- tokenExpSec equals currentTimestampSec with no clock skew -> returns true.
- tokenExpSec is 20 seconds in the past, clockSkewSec is 30 -> returns false.
- clockSkewSec is negative (-30) -> treated as 0, so a future ticket stays valid.
- tokenExpSec is strictly greater than currentTimestampSec -> returns false.

FINISH CHECKLIST:
- isTokenExpired(tokenExpSec, currentTimestampSec, clockSkewSec) returns true for past, boundary, and invalid expiries (tests 1 and 3).
- It returns false for future tokens or tokens saved by clock skew (tests 2 and 3).

HINTS:
- Hint 1: Check Number.isFinite and the zero-or-less rule at the very top of the function.
- Hint 2: A grace period moves the cutoff earlier in time, giving a recently expired ticket a few extra seconds.
- Hint 3: Guard bad tokenExpSec first, clamp clockSkewSec to at least 0, compute the cutoff, and return the comparison.

---FILE: src/solution.ts---
export function isTokenExpired(
  tokenExpSec: number,
  currentTimestampSec: number,
  clockSkewSec: number = 0
): boolean {
  // TODO: Reject invalid or non-positive expiries, apply clockSkewSec, and check if expired.
  return false;
}

---TESTS---
Input: isTokenExpired(1700000000, 1700000100)
Expected: true
Description: Expired token with timestamp in the past returns true

Input: isTokenExpired(1700000500, 1700000100)
Expected: false
Description: Valid token with expiry in the future returns false

Input: [isTokenExpired(1700000100, 1700000100), isTokenExpired(1700000080, 1700000100, 30), isTokenExpired(1700000120, 1700000100, -30), isTokenExpired(0, -100), isTokenExpired(-5, -100), isTokenExpired(NaN, 1700000100)]
Expected: [true, false, false, true, true, true]
Description: Exact boundary, clock skew grace period, negative skew ignored, non-positive expiry, and NaN expiry are all handled

---REFERENCE---
export function isTokenExpired(
  tokenExpSec: number,
  currentTimestampSec: number,
  clockSkewSec: number = 0
): boolean {
  if (!Number.isFinite(tokenExpSec) || tokenExpSec <= 0) {
    return true;
  }
  const effectiveCutoff = currentTimestampSec - Math.max(0, clockSkewSec);
  return tokenExpSec <= effectiveCutoff;
}
`,
  },
  {
    id: 'ts-l1-input-sanitizer',
    label: 'Track 7 (Level 1) - Clean Product Titles into URL Slugs (TypeScript)',
    track: 7,
    level: 1,
    type: 'Build Logic',
    language: 'TypeScript',
    raw: `---METADATA---
track: 7
level: 1
type: Build Logic
topic: Security
title: Clean Product Titles into URL Slugs
summary: Turn messy product titles into clean, safe web addresses by removing punctuation, lowercasing letters, and joining words with single hyphens.
editableLanguage: typescript
editableFiles: src/solution.ts

---TASK---
ACTION:
BUILD

REAL-LIFE STORY:
- An online shop turns each product title into a web address, like /items/blue-cotton-shirt.
- Sellers type titles with uppercase letters, quotes, question marks, and extra spaces. If those stay in the link, the web address breaks or looks messy when shared.
- URL slug = the short, lowercase part at the end of a web address that names the page.
- sanitize = remove unsafe or unwanted characters from user input before using it.

GOAL:
- Write slugify. It turns any raw product title into a clean, lowercase, hyphen-joined URL slug.

CURRENT VS EXPECTED BEHAVIOR:
- Current: slugify returns the raw text unchanged, leaving uppercase letters, spaces, and punctuation in place.
- Expected: it returns a lowercase string with punctuation removed, spaces and underscores turned into single hyphens, and no leading or trailing hyphens.

LEARN FIRST:
- Regex replace = find every match of a pattern in a string and swap it for new text.
    const raw = "  Order #42!!  ";
    const clean = raw.trim().toLowerCase().replace(/[^a-z0-9\\s]/g, "");
    console.log(clean); // prints: order 42
- Boundary trim with regex = remove unwanted characters only from the start (^) or end ($) of a string.
    const code = "--vip-pass--";
    console.log(code.replace(/^-+|-+$/g, "")); // prints: vip-pass

BUSINESS LOGIC:
- Keep only lowercase letters, digits, and single hyphens between words. Web addresses break or behave poorly when they contain spaces, quotes, or punctuation.
- Collapse multiple spaces or underscores into one hyphen, so "clean   code" becomes "clean-code" instead of "clean---code".
- Strip hyphens from the very start and end. A link like "/items/-shirt-" looks broken to shoppers.
- If nothing is left after cleaning (like "!!!" or ""), return an empty string so the caller knows no valid slug could be built.

WHERE TO WORK:
- Edit: src/solution.ts, function slugify.
- Reference: None. Everything is in this single file.

HOW TO APPROACH THIS:
1. Normalize case and outer whitespace first so every later check only deals with lowercase text.
2. Decide which characters are safe to keep, and drop everything else.
3. Turn word separators (spaces and underscores) into single hyphens.
4. Check the start and end of the result for leftover hyphens.

EDGE CASES TO WATCH:
- Multiple spaces: "   Clean   Code   " -> "clean-code".
- Leading or trailing symbols: "---Keep_Coding---" -> "keep-coding".
- Punctuation inside words: "What's New in 2026!?" -> "whats-new-in-2026".
- Only punctuation: "!!!" -> "".
- Empty input: "" -> "".

FINISH CHECKLIST:
- slugify(text) returns a lowercase hyphenated slug for normal titles (test 1).
- It strips punctuation, collapses spaces and underscores, and removes boundary hyphens (tests 2 and 3).

HINTS:
- Hint 1: Start by calling toLowerCase() and trim() on text before cleaning characters.
- Hint 2: In a regex character class like [^a-z0-9\\s_-], the leading ^ means "anything NOT in this list".
- Hint 3: Work in four small steps: normalize case and outer spaces, strip unsafe characters, collapse separators into "-", then strip edge hyphens.

---FILE: src/solution.ts---
export function slugify(text: string): string {
  // TODO: Lowercase, remove unsafe characters, collapse spaces/underscores to hyphens, and trim edge hyphens.
  return text;
}

---TESTS---
Input: slugify("Hello World")
Expected: "hello-world"
Description: Simple two-word title becomes a lowercase hyphenated slug

Input: slugify("What's New in 2026!?")
Expected: "whats-new-in-2026"
Description: Punctuation and question or exclamation marks are removed

Input: [slugify("   Clean   Code   "), slugify("---Keep_Coding---"), slugify("!!!"), slugify("")]
Expected: ["clean-code", "keep-coding", "", ""]
Description: Extra spaces, underscores, boundary hyphens, punctuation-only, and empty input are cleaned

---REFERENCE---
export function slugify(text: string): string {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\\s_-]/g, '')
    .replace(/[\\s_]+/g, '-')
    .replace(/^-+|-+$/g, '');
}
`,
  },

  // ==========================================
  // LEVEL 3 (3 Challenges) - Handlers & State
  // ==========================================
  {
    id: 'ts-l3-bearer-auth',
    label: 'Track 1 (Level 3) - Parse Bearer Auth Header (TypeScript)',
    track: 1,
    level: 3,
    type: 'Build Logic',
    language: 'TypeScript',
    raw: `---METADATA---
track: 1
level: 3
type: Build Logic
topic: Auth & Access
title: Parse Bearer Auth Header
summary: Read the Authorization header from an HTTP request, check the Bearer prefix, and return either the clean token or a clear error code.
editableLanguage: typescript
editableFiles: src/solution.ts

---TASK---
ACTION:
BUILD

REAL-LIFE STORY:
- A food delivery app sends a login ticket in every API request so the server knows which customer is ordering.
- If the server accepts a broken header or reads the wrong part, either honest customers get locked out or bad requests slip past.
- Authorization header = the HTTP request field that carries who is calling, usually written as "Bearer <token>".
- Bearer = a standard word meaning "whoever holds this token is allowed in".
- scheme = the word at the start of the header that names the login method, such as "Bearer" or "Basic".

GOAL:
- Write parseBearerToken.
- It answers one question: does this header hold a valid Bearer token, or which exact error happened?

CURRENT VS EXPECTED BEHAVIOR:
- Current: parseBearerToken always returns { valid: false, error: "missing_header" }, even for valid tokens.
- Expected: a valid "Bearer <token>" header returns { valid: true, token }. Missing headers, wrong schemes, and empty tokens each return their own error code.

LEARN FIRST:
- Discriminated union = one type with a few shapes. Checking the shared boolean field tells TypeScript which other fields exist.
    type Check = { ok: true; value: string } | { ok: false; reason: string };
    function show(c: Check): string {
      if (c.ok) return "got:" + c.value;
      return "err:" + c.reason;
    }
    console.log(show({ ok: true, value: "abc" })); // prints: got:abc
- Case-insensitive prefix check = turn the text lowercase with toLowerCase() before checking startsWith(), so "bearer" and "Bearer" both match.
    const raw = "  TAG:urgent  ".trim();
    console.log(raw.toLowerCase().startsWith("tag:"), raw.slice(4)); // prints: true urgent

BUSINESS LOGIC:
- Missing, null, undefined, or blank headers return "missing_header". The client never sent a login ticket, so the app should prompt the user to sign in.
- The scheme must be "Bearer" (any letter case, like "bearer" or "BEARER") followed by a space or end of text. Other schemes like "Basic" return "invalid_scheme" because this endpoint only takes Bearer tokens.
- A header like "Bearer" or "Bearer   " has the right scheme but no token after it. Return "missing_token" so logs show an empty ticket rather than a wrong scheme.
- Trim extra spaces around the token before returning it. Copy-pasted tokens often carry trailing spaces that would fail signature checks.

WHERE TO WORK:
- Edit: src/solution.ts, function parseBearerToken.
- Reference: src/types.ts defines AuthHeaderResult. Do not change it.

HOW TO APPROACH THIS:
1. First ask: did any text arrive at all? Handle null, undefined, and all-whitespace strings before checking the scheme.
2. Next check the scheme name at the start, ignoring upper or lower case.
3. Watch out for "Bearer" with only spaces after it. Trimming the whole header removes those spaces, so handle bare "Bearer" as a missing token, not a wrong scheme.
4. Slice off the scheme prefix, trim the rest, and return the token if anything remains.

EDGE CASES TO WATCH:
- null, undefined, "", or "   " -> { valid: false, error: "missing_header" }.
- "Basic dXNlcjpwYXNz", "BearerToken", or "token123" -> { valid: false, error: "invalid_scheme" }.
- "Bearer    " or "Bearer" -> { valid: false, error: "missing_token" }.
- "  bearer   tok_abc123  " -> { valid: true, token: "tok_abc123" }.

FINISH CHECKLIST:
- parseBearerToken returns { valid: true, token } for valid Bearer headers with trimmed token (tests 1 and 2).
- parseBearerToken returns "missing_header" for empty or missing values (test 4).
- parseBearerToken returns "invalid_scheme" for non-Bearer headers (test 3).
- parseBearerToken returns "missing_token" when the scheme is Bearer with no token (test 5).

HINTS:
- Hint 1: Start by checking whether headerValue is a non-empty string after trim().
- Hint 2: After trimming, "Bearer    " becomes "Bearer" with no trailing space. Check for that exact case before checking for "bearer ".
- Hint 3: The shape is: guard missing header, check bare "bearer" for missing_token, check "bearer " prefix for invalid_scheme, slice and trim the token, then return.

---FILE: src/types.ts (readonly)---
export type AuthHeaderResult =
  | { valid: true; token: string }
  | { valid: false; error: 'missing_header' | 'invalid_scheme' | 'missing_token' };

---FILE: src/solution.ts---
import { AuthHeaderResult } from './types';

export function parseBearerToken(headerValue: string | null | undefined): AuthHeaderResult {
  // TODO: Parse and validate Bearer scheme
  return { valid: false, error: 'missing_header' };
}

---TESTS---
Input: parseBearerToken("Bearer eyJhbGciOiJIUzI1NiJ9")
Expected: { "valid": true, "token": "eyJhbGciOiJIUzI1NiJ9" }
Description: Valid Bearer header returns the parsed token

Input: parseBearerToken("  bearer   tok_test_99  ")
Expected: { "valid": true, "token": "tok_test_99" }
Description: Case-insensitive scheme and extra spaces around the token are accepted and trimmed

Input: [parseBearerToken("Basic dXNlcjpwYXNz"), parseBearerToken("BearerToken"), parseBearerToken("tok_only")]
Expected: [{ "valid": false, "error": "invalid_scheme" }, { "valid": false, "error": "invalid_scheme" }, { "valid": false, "error": "invalid_scheme" }]
Description: Non-Bearer scheme, missing space after Bearer, or missing scheme returns invalid_scheme

Input: [parseBearerToken(""), parseBearerToken("   "), parseBearerToken(null), parseBearerToken(undefined)]
Expected: [{ "valid": false, "error": "missing_header" }, { "valid": false, "error": "missing_header" }, { "valid": false, "error": "missing_header" }, { "valid": false, "error": "missing_header" }]
Description: Empty, blank, null, or undefined header returns missing_header

Input: [parseBearerToken("Bearer    "), parseBearerToken("Bearer")]
Expected: [{ "valid": false, "error": "missing_token" }, { "valid": false, "error": "missing_token" }]
Description: Bearer header with no token after the scheme returns missing_token

---REFERENCE---
import { AuthHeaderResult } from './types';

export function parseBearerToken(headerValue: string | null | undefined): AuthHeaderResult {
  if (!headerValue || typeof headerValue !== 'string') {
    return { valid: false, error: 'missing_header' };
  }

  const trimmed = headerValue.trim();
  if (!trimmed) {
    return { valid: false, error: 'missing_header' };
  }

  const lower = trimmed.toLowerCase();
  if (lower === 'bearer') {
    return { valid: false, error: 'missing_token' };
  }

  if (!lower.startsWith('bearer ')) {
    return { valid: false, error: 'invalid_scheme' };
  }

  const token = trimmed.slice(7).trim();
  if (!token) {
    return { valid: false, error: 'missing_token' };
  }

  return { valid: true, token };
}
`,
  },
  {
    id: 'ts-l3-ttl-cache',
    label: 'Track 6 (Level 3) - Build an In-Memory TTL Cache (TypeScript)',
    track: 6,
    level: 3,
    type: 'Build Logic',
    language: 'TypeScript',
    raw: `---METADATA---
track: 6
level: 3
type: Build Logic
topic: Caching
title: Build an In-Memory TTL Cache
summary: Store key-value entries in a TypeScript Map with an expiry timestamp, drop expired items on read, and count only active entries.
editableLanguage: typescript
editableFiles: src/solution.ts

---TASK---
ACTION:
BUILD

REAL-LIFE STORY:
- A shop app caches product prices in memory so it does not hit the database on every page load.
- When a flash sale ends, old prices must expire on time. Serving a stale price loses money or angers shoppers at checkout.
- TTL (time-to-live) = how many milliseconds an entry is allowed to stay valid before it expires.
- lazy eviction = deleting an expired entry only when someone tries to read it or count the cache, instead of running a background timer.

GOAL:
- Write set, get, and size on MemoryCache.
- Together they answer: what value is still fresh at nowMs, and how many fresh entries are in the cache?

CURRENT VS EXPECTED BEHAVIOR:
- Current: set stores nothing, get always returns null, and size always returns 0.
- Expected: set saves a value with its expiry time. get returns the value while fresh, or deletes it and returns null once expired. size cleans expired items and returns the active count.

LEARN FIRST:
- Map = a built-in key-value collection with set, get, delete, and entries() for looping.
    const ages = new Map<string, number>();
    ages.set("amy", 12);
    console.log(ages.get("amy"), ages.has("bob")); // prints: 12 false
- Injected clock = passing nowMs as a parameter instead of calling Date.now() inside the class. Tests can jump time forward without waiting.

BUSINESS LOGIC:
- An entry set at nowMs with ttlMs expires at nowMs + ttlMs. If ttlMs is 0 or less, the entry is already expired and must not be served (delete any old value for that key).
- At the exact expiry moment (nowMs >= expiresAt), the entry is expired. Serving at the exact boundary creates off-by-one stale reads.
- When get or size sees an expired entry, delete it from the Map. Leaving dead keys around leaks memory over time.
- Setting an existing key replaces both its value and its expiry time. Renewing a cached item must give it a fresh TTL.

WHERE TO WORK:
- Edit: src/solution.ts, methods set, get, and size on MemoryCache.
- Reference: CacheEntry<T> is in the same file. Keep all method names and signatures unchanged.

HOW TO APPROACH THIS:
1. In set, decide what happens for non-positive ttlMs first, then store value and expiresAt in the Map.
2. In get, look up the key. If missing, return null. If expired at nowMs, delete it and return null.
3. In size, loop over the Map entries, delete any that have expired at nowMs, and count the rest.

EDGE CASES TO WATCH:
- Key read before expiry (nowMs < expiresAt) -> returns stored value.
- Key read at exact boundary (nowMs === expiresAt) -> returns null and is removed.
- Non-existent key -> returns null without error.
- Overwriting a key -> updates both value and expiresAt.
- ttlMs <= 0 -> removes any prior key and get returns null.

FINISH CHECKLIST:
- set and get return fresh values and drop expired ones, including at the exact boundary (tests 1 and 2).
- Missing keys return null and overwrites refresh the TTL (test 3).
- size returns the count of unexpired entries and cleans up expired ones (test 4).
- Non-positive ttlMs never serves stale data (test 5).

HINTS:
- Hint 1: In set, compute the expiry timestamp from nowMs and ttlMs, and store both the value and that timestamp in the Map.
- Hint 2: In get, compare nowMs against the stored expiry time. If expired, remove the key from the Map before returning null.
- Hint 3: In size, loop over all Map entries, remove any that are expired at nowMs, and count only the ones still fresh.

---FILE: src/solution.ts---
interface CacheEntry<T> {
  value: T;
  expiresAt: number;
}

export class MemoryCache<T> {
  private store = new Map<string, CacheEntry<T>>();

  set(key: string, value: T, ttlMs: number, nowMs: number): void {
    // TODO: store value with expiration
  }

  get(key: string, nowMs: number): T | null {
    // TODO: return value if unexpired, or null if expired
    return null;
  }

  size(nowMs: number): number {
    // TODO: return count of currently valid entries
    return 0;
  }
}

---TESTS---
Input: const c = new MemoryCache<string>(); c.set("item:1", "$9", 1000, 100); c.get("item:1", 500)
Expected: "$9"
Description: Retrieving a key before TTL expiration returns the stored value

Input: const c = new MemoryCache<string>(); c.set("item:1", "$9", 1000, 100); [c.get("item:1", 1100), c.get("item:1", 1200)]
Expected: [null, null]
Description: Key is expired at the exact boundary (nowMs === expiresAt) and after expiry

Input: const c = new MemoryCache<string>(); c.set("a", "old", 500, 0); c.set("a", "new", 500, 400); [c.get("missing", 450), c.get("a", 600)]
Expected: [null, "new"]
Description: Missing keys return null and overwriting a key refreshes its TTL

Input: const c = new MemoryCache<number>(); c.set("a", 1, 500, 0); c.set("b", 2, 2000, 0); [c.size(1000), c.get("a", 500), c.get("b", 1000)]
Expected: [1, null, 2]
Description: Size counts only non-expired entries and cleans up expired ones

Input: const c = new MemoryCache<string>(); c.set("a", "v1", 500, 0); c.set("a", "v2", 0, 100); c.set("b", "v3", -50, 100); [c.get("a", 100), c.get("b", 100), c.size(100)]
Expected: [null, null, 0]
Description: Setting a key with zero or negative TTL expires it immediately

---REFERENCE---
interface CacheEntry<T> {
  value: T;
  expiresAt: number;
}

export class MemoryCache<T> {
  private store = new Map<string, CacheEntry<T>>();

  set(key: string, value: T, ttlMs: number, nowMs: number): void {
    if (ttlMs <= 0) {
      this.store.delete(key);
      return;
    }
    this.store.set(key, {
      value,
      expiresAt: nowMs + ttlMs,
    });
  }

  get(key: string, nowMs: number): T | null {
    const entry = this.store.get(key);
    if (!entry) return null;

    if (nowMs >= entry.expiresAt) {
      this.store.delete(key);
      return null;
    }

    return entry.value;
  }

  size(nowMs: number): number {
    let count = 0;
    for (const [key, entry] of this.store.entries()) {
      if (nowMs < entry.expiresAt) {
        count++;
      } else {
        this.store.delete(key);
      }
    }
    return count;
  }
}
`,
  },
  {
    id: 'ts-l3-pagination-bounds',
    label: 'Track 6 (Level 3) - Clamp School Library Pagination Bounds (TypeScript)',
    track: 6,
    level: 3,
    type: 'Build Logic',
    language: 'TypeScript',
    raw: `---METADATA---
track: 6
level: 3
type: Build Logic
topic: CRUD & Querying
title: Clamp School Library Pagination Bounds
summary: Parse and clamp page and limit inputs for a school library search API so bad or huge numbers never overload the database.
editableLanguage: typescript
editableFiles: src/solution.ts

---TASK---
ACTION:
BUILD

REAL-LIFE STORY:
- A school library portal lets students search for books ten or twenty at a time.
- If a broken link or bad script asks for page -5 or limit 50000, the database scans or returns too many rows at once. That slows the whole portal down.
- pagination = splitting a long list of results into small pages.
- offset = how many rows to skip before starting the current page.

GOAL:
- Write parsePagination. It turns unknown page and limit inputs into safe whole numbers and computes the database offset.

CURRENT VS EXPECTED BEHAVIOR:
- Current: parsePagination ignores its inputs and always returns page 1, limit 20, offset 0.
- Expected: Valid numbers are rounded down and clamped to safe bounds, bad inputs fall back to defaults, and offset matches the safe page and limit.

LEARN FIRST:
- Safe integer parsing = Number.parseInt reads a string into a whole number, and Number.isFinite checks that a number is not NaN or Infinity.
    function parseSeat(raw: unknown): number {
      const n = typeof raw === "number" ? raw : Number.parseInt(String(raw), 10);
      return Number.isFinite(n) ? Math.floor(n) : 1;
    }
    console.log(parseSeat("14"), parseSeat("abc")); // prints: 14 1
- Clamping = Math.max and Math.min keep a number inside an allowed range [low, high].
    function clampVolume(v: number): number {
      return Math.max(0, Math.min(100, v));
    }
    console.log(clampVolume(-10), clampVolume(150)); // prints: 0 100

BUSINESS LOGIC:
- Missing or non-numeric page values default to 1, and numbers below 1 clamp up to 1. There is no page zero or negative page in a book list.
- Decimal page numbers round down to a whole number. A student cannot view half a page.
- Missing or non-numeric limit values default to 20. That keeps a normal screen fast without forcing every caller to pass a limit.
- Numeric limit values clamp to the range 1 to 100. Asking for 0 books is useless, and asking for 50000 books can stall the database.
- Offset is the number of rows before the current page. Page 1 skips 0 rows, and each later page skips one full page per prior page.

WHERE TO WORK:
- Edit: src/solution.ts, function parsePagination.
- Keep the exported PaginationParams interface and parsePagination signature unchanged.

HOW TO APPROACH THIS:
1. Convert both unknown inputs into numbers first, without throwing on strings or undefined.
2. Check whether each parsed value is a finite number before applying bounds.
3. Apply the minimum bound for page, and both minimum and maximum bounds for limit.
4. Compute offset from the final safe page and safe limit, not from the raw inputs.

EDGE CASES TO WATCH:
- parsePagination(2, 25) -> { page: 2, limit: 25, offset: 25 }.
- parsePagination(-1, 500) -> { page: 1, limit: 100, offset: 0 }.
- parsePagination("invalid", undefined) -> { page: 1, limit: 20, offset: 0 }.
- parsePagination("3", 0) -> { page: 3, limit: 1, offset: 2 }.
- parsePagination(2.9, 100) -> { page: 2, limit: 100, offset: 100 }.
- parsePagination("2.5", NaN) -> { page: 2, limit: 20, offset: 20 }.

FINISH CHECKLIST:
- parsePagination(rawPage, rawLimit) returns { page, limit, offset } with safe integers (tests 1 to 5).
- Invalid inputs use defaults, and out-of-range numbers clamp cleanly (tests 2 to 5).

HINTS:
- Hint 1: Handle number inputs and string or undefined inputs in one helper or expression before checking bounds.
- Hint 2: Notice that limit 0 is a valid finite number, so it clamps to 1, while "invalid" is not finite and falls back to 20.
- Hint 3: The order is: parse rawPage and rawLimit, round down and apply defaults or bounds to each, then compute offset and return the object.

---FILE: src/solution.ts---
export interface PaginationParams {
  page: number;
  limit: number;
  offset: number;
}

export function parsePagination(rawPage?: unknown, rawLimit?: unknown): PaginationParams {
  // TODO: Clamp page and limit, and compute SQL offset
  return { page: 1, limit: 20, offset: 0 };
}

---TESTS---
Input: parsePagination(2, 25)
Expected: { "page": 2, "limit": 25, "offset": 25 }
Description: Page 2 with limit 25 produces offset 25

Input: parsePagination(-1, 500)
Expected: { "page": 1, "limit": 100, "offset": 0 }
Description: Negative page clamps to 1 and limit over 100 clamps to 100

Input: parsePagination("invalid", undefined)
Expected: { "page": 1, "limit": 20, "offset": 0 }
Description: Invalid inputs fall back to default page 1 and limit 20

Input: parsePagination("3", 0)
Expected: { "page": 3, "limit": 1, "offset": 2 }
Description: String page parses to 3 and zero limit clamps to 1

Input: parsePagination(2.9, NaN)
Expected: { "page": 2, "limit": 20, "offset": 20 }
Description: Decimal page rounds down and NaN limit falls back to default 20

---REFERENCE---
export interface PaginationParams {
  page: number;
  limit: number;
  offset: number;
}

export function parsePagination(rawPage?: unknown, rawLimit?: unknown): PaginationParams {
  const parsedPage = typeof rawPage === "number" ? rawPage : Number.parseInt(String(rawPage), 10);
  const parsedLimit = typeof rawLimit === "number" ? rawLimit : Number.parseInt(String(rawLimit), 10);

  const safePage = Number.isFinite(parsedPage) && parsedPage >= 1 ? Math.floor(parsedPage) : 1;
  const safeLimit = Number.isFinite(parsedLimit)
    ? Math.max(1, Math.min(100, Math.floor(parsedLimit)))
    : 20;

  const offset = (safePage - 1) * safeLimit;

  return {
    page: safePage,
    limit: safeLimit,
    offset,
  };
}
`,
  },

  // ==========================================
  // LEVEL 4 (3 Challenges) - State & Security
  // ==========================================
  {
    id: 'ts-l4-timing-safe-compare',
    label: 'Track 7 (Level 4) - Compare Webhook Secrets in Constant Time (TypeScript)',
    track: 7,
    level: 4,
    type: 'Build Logic',
    language: 'TypeScript',
    raw: `---METADATA---
track: 7
level: 4
type: Build Logic
topic: Security
title: Compare Webhook Secrets in Constant Time
summary: Compare two webhook secret strings without stopping early on the first mismatch so attackers cannot guess a secret by timing requests.
editableLanguage: typescript
editableFiles: src/solution.ts

---TASK---
ACTION:
BUILD

REAL-LIFE STORY:
- A food delivery app sends order updates to a restaurant kitchen server using a secret token in the header.
- Normal "===" stops as soon as it sees the first wrong character. By sending thousands of guesses and measuring tiny reply delays, an attacker can figure out the secret one letter at a time.
- timing attack = guessing a secret by measuring how long a server takes to say no.
- constant-time comparison = checking every character in the same way so a mismatch at the start takes the same work as a mismatch at the end.

GOAL:
- Write timingSafeEqual. It checks whether two secret strings match while doing the same comparison work across all characters.

CURRENT VS EXPECTED BEHAVIOR:
- Current: timingSafeEqual always returns false, so valid kitchen webhook requests are rejected.
- Expected: timingSafeEqual returns true only when both strings have the same length and exact same characters, and verifyToken rejects non-string inputs. Unit tests only check boolean results and edge cases, because JavaScript tests cannot reliably measure nanosecond timing. The constant-time loop is required by the rules and checked by review.

LEARN FIRST:
- Bitwise XOR ("^") and OR ("|") = a ^ b is 0 only when a and b are equal. Using diff |= a ^ b records any mismatch without an early return.
    const a = [10, 20, 30];
    const b = [10, 99, 30];
    let diff = 0;
    for (let i = 0; i < a.length; i++) {
      diff |= a[i] ^ b[i];
    }
    console.log(diff === 0); // prints: false
- charCodeAt(i) = returns the numeric code of character i in a string so you can combine it with XOR.
    console.log("A".charCodeAt(0), "B".charCodeAt(0) ^ "B".charCodeAt(0)); // prints: 65 0

BUSINESS LOGIC:
- Even when lengths differ, do not return early right away. Record the length mismatch in your tracker and still loop over the full max length so length differences do not leak as fast exits.
- Compare character codes with XOR and accumulate with OR. That avoids branching on each character inside the loop.
- Two empty strings "" and "" are equal and return true.
- charCodeAt reads 16-bit UTF-16 code units, so exact matching works for Unicode strings as well as ASCII.
- verifyToken must guard against non-string runtime inputs and return false safely instead of crashing.

WHERE TO WORK:
- Edit: src/solution.ts, function timingSafeEqual (and keep verifyToken working).
- Keep both exported function names and signatures unchanged.

HOW TO APPROACH THIS:
1. Track length equality in a numeric mismatch flag (0 when equal, non-zero when different).
2. Find the larger of the two string lengths so the loop runs across every position.
3. In the loop, read each character code (using 0 if past the end of the shorter string) and fold their XOR into the mismatch flag.
4. Return true only if the final mismatch flag is still 0.

EDGE CASES TO WATCH:
- Identical tokens -> true.
- Same length, differ only at the last character -> false.
- Different lengths, such as "whsec_test" vs "whsec_test_longer" -> false.
- Empty strings "" and "" -> true.

FINISH CHECKLIST:
- timingSafeEqual(a, b) returns true for identical or empty strings and false for any mismatch (tests 1 to 5).
- verifyToken(expectedToken, providedToken) rejects wrong or non-string tokens and accepts matching ones (tests 4 and 5).

HINTS:
- Hint 1: Start your mismatch number at 0 if a.length === b.length, or 1 if they differ.
- Hint 2: Loop up to Math.max(a.length, b.length) and use 0 as the fallback code when an index is past a string's length.
- Hint 3: Inside the loop, combine the two codes with XOR and fold into mismatch with bitwise OR, then check mismatch === 0 at the end.

---FILE: src/solution.ts---
export function timingSafeEqual(a: string, b: string): boolean {
  // TODO: Compare every character without returning early
  return false;
}

export function verifyToken(expectedToken: string, providedToken: string): boolean {
  if (typeof expectedToken !== "string" || typeof providedToken !== "string") {
    return false;
  }
  return timingSafeEqual(expectedToken, providedToken);
}

---TESTS---
Input: timingSafeEqual("whsec_test_fake_123", "whsec_test_fake_123")
Expected: true
Description: Identical tokens return true

Input: timingSafeEqual("whsec_test_fake_123", "whsec_test_fake_999")
Expected: false
Description: Tokens differing at the end return false

Input: timingSafeEqual("whsec_test", "whsec_test_longer")
Expected: false
Description: Tokens of different lengths return false

Input: [timingSafeEqual("", ""), verifyToken("whsec_test_fake", "whsec_test_fake"), verifyToken("whsec_test_fake", "wrong")]
Expected: [true, true, false]
Description: Empty strings match and verifyToken accepts matching tokens while rejecting wrong ones

Input: [timingSafeEqual("cafe\\u0301", "cafe\\u0301"), timingSafeEqual("cafe\\u0301", "caf\\u00e9"), verifyToken("whsec_test_fake", null as unknown as string)]
Expected: [true, false, false]
Description: Matching Unicode strings return true, different UTF-16 sequences return false, and non-string tokens fail safely

---REFERENCE---
export function timingSafeEqual(a: string, b: string): boolean {
  const lenA = a.length;
  const lenB = b.length;

  let mismatch = lenA === lenB ? 0 : 1;
  const compareLen = Math.max(lenA, lenB);

  for (let i = 0; i < compareLen; i++) {
    const codeA = i < lenA ? a.charCodeAt(i) : 0;
    const codeB = i < lenB ? b.charCodeAt(i) : 0;
    mismatch |= codeA ^ codeB;
  }

  return mismatch === 0;
}

export function verifyToken(expectedToken: string, providedToken: string): boolean {
  if (typeof expectedToken !== "string" || typeof providedToken !== "string") {
    return false;
  }
  return timingSafeEqual(expectedToken, providedToken);
}
`,
  },
  {
    id: 'ts-l4-token-bucket',
    label: 'Track 7 (Level 4) - Token Bucket Rate Limiter for SMS (TypeScript)',
    track: 7,
    level: 4,
    type: 'Build Logic',
    language: 'TypeScript',
    raw: `---METADATA---
track: 7
level: 4
type: Build Logic
topic: Operations
title: Token Bucket Rate Limiter for SMS
summary: Build a token bucket rate limiter for a clinic SMS service that allows short bursts up to a cap and refills tokens steadily over elapsed time.
editableLanguage: typescript
editableFiles: src/solution.ts

---TASK---
ACTION:
BUILD

REAL-LIFE STORY:
- A dental clinic app sends SMS appointment reminders to patients. The SMS provider allows short bursts of messages, then blocks the clinic if too many go out at once.
- Without a rate limiter, a morning batch of 500 reminders hits the provider in one second and fails for every patient.
- token bucket = a counter of available send permits that refills at a steady rate up to a maximum cap.
- burst = many requests arriving at the same moment.
- refill rate = how many new tokens are added each second.

GOAL:
- Write TokenBucket.consume. It answers one question: does the clinic have enough tokens right now to send this batch of messages?

CURRENT VS EXPECTED BEHAVIOR:
- Current: consume always returns allowed: true and never refills or deducts tokens, so bursts are never blocked.
- Expected: consume adds tokens for the elapsed seconds up to maxCapacity, deducts tokensRequested when enough tokens exist, and returns whether the request is allowed plus the floored remaining tokens.

LEARN FIRST:
- Clamping with Math.min = keeping a growing number at or below a ceiling so a counter never overflows.
    const cap = 10;
    const current = 7;
    const added = 6;
    const next = Math.min(cap, current + added);
    console.log(next); // prints: 10
- Fractional state vs floored display = keep exact decimals internally when refilling, and only round down with Math.floor when reporting whole tokens.
    let stamps = 1.5;
    stamps += 0.5;
    console.log(Math.floor(1.5), Math.floor(stamps)); // prints: 1 2

BUSINESS LOGIC:
- Start with the bucket full at maxCapacity so a quiet clinic can send an immediate morning burst.
- On each consume call, check how many seconds passed since lastRefillSec and add tokens at refillRatePerSec per second.
- Never let tokens exceed maxCapacity. Idle time overnight must not build up an unlimited burst.
- Keep fractional tokens internally, and round down to whole tokens in remainingTokens. Slow refill rates like 0.5 tokens per second would otherwise lose progress between calls.
- If nowSec is less than or equal to lastRefillSec, do not refill and do not move lastRefillSec backward. Clock skew (two servers disagreeing on the time) must not subtract tokens.
- If tokensRequested is 0 or negative, reject it and return allowed: false without changing tokens.
- Only deduct tokens when tokens >= tokensRequested. Rejected requests must not drain the bucket.

WHERE TO WORK:
- Edit: src/solution.ts, method consume on class TokenBucket (and any private helper you add).
- Reference: src/types.ts defines RateLimitResult. Do not change it.

HOW TO APPROACH THIS:
1. First handle time: only refill when nowSec moves forward past lastRefillSec.
2. Add the earned tokens and clamp the total to maxCapacity, then update lastRefillSec.
3. Guard against non-positive tokensRequested before checking capacity.
4. Check if enough tokens are available; deduct only when allowed, and floor remainingTokens in the result.

EDGE CASES TO WATCH:
- Burst within capacity -> allowed: true, remainingTokens decreases.
- Request larger than remaining tokens -> allowed: false, remainingTokens unchanged.
- Elapsed time refills tokens -> 0 left, 2 seconds at 2/sec -> 4 tokens available.
- Long idle time -> tokens cap at maxCapacity, never higher.
- Time moving backward (nowSec < lastRefillSec) -> no refill, no negative tokens.

FINISH CHECKLIST:
- TokenBucket.consume(tokensRequested, nowSec) refills, caps, and deducts tokens accurately (tests 1 to 5).
- Clock skew and non-positive requests are handled safely (test 5).

HINTS:
- Hint 1: Keep a private refill helper so consume stays short and easy to read.
- Hint 2: Check whether time actually moved forward before adding tokens or updating lastRefillSec, so an out-of-order timestamp cannot rewind the clock.
- Hint 3: The order in consume is: refill for nowSec, reject non-positive requests, then compare tokens against the request and return the floored count.

---FILE: src/types.ts (readonly)---
export interface RateLimitResult {
  allowed: boolean;
  remainingTokens: number;
}

---FILE: src/solution.ts---
import { RateLimitResult } from './types';

export class TokenBucket {
  private tokens: number;
  private lastRefillSec: number;

  constructor(
    public readonly maxCapacity: number,
    public readonly refillRatePerSec: number,
    initialTimeSec: number
  ) {
    this.tokens = maxCapacity;
    this.lastRefillSec = initialTimeSec;
  }

  consume(tokensRequested: number, nowSec: number): RateLimitResult {
    // TODO: Refill based on elapsed time, check capacity, and deduct tokens
    return { allowed: true, remainingTokens: this.tokens };
  }
}

---TESTS---
Input: const b = new TokenBucket(10, 2, 0); b.consume(5, 0)
Expected: { "allowed": true, "remainingTokens": 5 }
Description: Consuming tokens within capacity succeeds and decrements count

Input: const b = new TokenBucket(10, 2, 0); b.consume(8, 0); b.consume(5, 0)
Expected: { "allowed": false, "remainingTokens": 2 }
Description: Consuming more tokens than remaining capacity is rejected without draining tokens

Input: const b = new TokenBucket(10, 2, 0); b.consume(10, 0); b.consume(3, 2)
Expected: { "allowed": true, "remainingTokens": 1 }
Description: Tokens refill over elapsed time (4 refilled after 2 seconds)

Input: const b = new TokenBucket(10, 2, 0); b.consume(10, 0); b.consume(1, 100)
Expected: { "allowed": true, "remainingTokens": 9 }
Description: Idle refill is capped at maxCapacity rather than growing without bound

Input: const b = new TokenBucket(10, 0.5, 10); [b.consume(10, 10), b.consume(1, 11), b.consume(1, 12), b.consume(1, 5), b.consume(0, 12)]
Expected: [{ "allowed": true, "remainingTokens": 0 }, { "allowed": false, "remainingTokens": 0 }, { "allowed": true, "remainingTokens": 0 }, { "allowed": false, "remainingTokens": 0 }, { "allowed": false, "remainingTokens": 0 }]
Description: Fractional refill progress is kept across calls, backward timestamps do not refill or drain, and zero requests are rejected

---REFERENCE---
import { RateLimitResult } from './types';

export class TokenBucket {
  private tokens: number;
  private lastRefillSec: number;

  constructor(
    public readonly maxCapacity: number,
    public readonly refillRatePerSec: number,
    initialTimeSec: number
  ) {
    this.tokens = maxCapacity;
    this.lastRefillSec = initialTimeSec;
  }

  private refill(nowSec: number): void {
    if (nowSec <= this.lastRefillSec) return;
    const elapsed = nowSec - this.lastRefillSec;
    const added = elapsed * this.refillRatePerSec;
    this.tokens = Math.min(this.maxCapacity, this.tokens + added);
    this.lastRefillSec = nowSec;
  }

  consume(tokensRequested: number, nowSec: number): RateLimitResult {
    this.refill(nowSec);

    if (tokensRequested <= 0) {
      return {
        allowed: false,
        remainingTokens: Math.floor(this.tokens),
      };
    }

    if (this.tokens >= tokensRequested) {
      this.tokens -= tokensRequested;
      return {
        allowed: true,
        remainingTokens: Math.floor(this.tokens),
      };
    }

    return {
      allowed: false,
      remainingTokens: Math.floor(this.tokens),
    };
  }
}
`,
  },
  {
    id: 'ts-l4-field-validator-touched',
    label: 'Track 3 (Level 4) - Show Form Errors Only After Touch (TypeScript)',
    track: 3,
    level: 4,
    type: 'Build Logic',
    language: 'TypeScript',
    raw: `---METADATA---
track: 3
level: 4
type: Build Logic
topic: Business logic
title: Show Form Errors Only After Touch
summary: Manage immutable form field state in TypeScript so validation runs on every change while error messages stay hidden until the field is touched.
editableLanguage: typescript
editableFiles: src/solution.ts

---TASK---
ACTION:
BUILD

REAL-LIFE STORY:
- A clinic patient portal has a booking form with required fields like phone number and email.
- Showing "Phone number is required" in red the instant the page opens feels broken and annoys patients before they even start typing.
- touched = whether the user has already focused or left the input box.
- validator = a function that checks a string and returns an error message or null when valid.
- immutable update = returning a new state object instead of modifying the old one in place.

GOAL:
- Write createField, updateField, touchField, and getVisibleError. Together they track a field's value, validation error, and whether the error should be shown on screen.

CURRENT VS EXPECTED BEHAVIOR:
- Current: createField ignores the validator, updateField and touchField return the old object unchanged, and getVisibleError always returns null.
- Expected: validation runs when the field is created and updated, state updates never mutate the input object, and getVisibleError returns the error only when touched is true.

LEARN FIRST:
- Immutable object update = using the spread operator "..." to copy properties into a new object and override only what changed.
    const draft = { text: "hi", saved: false };
    const next = { ...draft, saved: true };
    console.log(draft.saved, next.saved); // prints: false true
- Derived visibility = keeping the real error in state at all times, while a reader function decides whether the UI should show it.
    function visibleNote(note: string | null, open: boolean): string | null {
      return open ? note : null;
    }
    console.log(visibleNote("Check zip", false), visibleNote("Check zip", true)); // prints: null Check zip

BUSINESS LOGIC:
- createField starts with touched set to false, and still runs validator(initialValue) right away. Form submit logic needs to know if an untouched required field is invalid, even before showing an error.
- updateField must return a new FieldState with newValue, re-run validator(newValue), and keep the existing touched status. Typing a valid value into a touched field clears the error right away.
- touchField must return a new FieldState with touched set to true while keeping value and error unchanged.
- Never mutate the input FieldState object. UI frameworks rely on new object references to know when to re-render.
- getVisibleError returns field.error only when field.touched is true, otherwise null.

WHERE TO WORK:
- Edit: src/solution.ts, functions createField, updateField, touchField, and getVisibleError.
- Reference: src/types.ts defines FieldState and ValidatorFn. Do not change it.

HOW TO APPROACH THIS:
1. Build createField first so every test has a valid starting FieldState.
2. In updateField and touchField, use object spread to return a fresh FieldState without touching the input.
3. Keep error calculation inside createField and updateField, and keep visibility logic solely in getVisibleError.

EDGE CASES TO WATCH:
- Untouched field with invalid initial value -> field.error is set, getVisibleError returns null.
- Touched field with invalid value -> getVisibleError returns the error string.
- Touched field updated to valid value -> getVisibleError becomes null right away.
- Updating or touching a field -> original FieldState object is unchanged.

FINISH CHECKLIST:
- createField(initialValue, validator) initializes value, touched: false, and error (tests 1 and 2).
- updateField(field, newValue, validator) returns a new FieldState with updated value and error (tests 3 and 4).
- touchField(field) returns a new FieldState with touched: true (tests 2 and 4).
- getVisibleError(field) returns field.error only when touched is true (tests 1 to 4).

HINTS:
- Hint 1: Store the validator result in field.error even when touched is false; hiding it is getVisibleError's job.
- Hint 2: Copy the existing properties of field into a new object with the spread syntax in updateField and touchField so the original stays unchanged.
- Hint 3: getVisibleError is a single ternary or if check on field.touched.

---FILE: src/types.ts (readonly)---
export interface FieldState {
  value: string;
  touched: boolean;
  error: string | null;
}

export type ValidatorFn = (value: string) => string | null;

---FILE: src/solution.ts---
import { FieldState, ValidatorFn } from './types';

export function createField(initialValue: string, validator: ValidatorFn): FieldState {
  // TODO: initialize field state
  return { value: initialValue, touched: false, error: null };
}

export function updateField(field: FieldState, newValue: string, validator: ValidatorFn): FieldState {
  // TODO: return new state with updated value and re-validated error
  return field;
}

export function touchField(field: FieldState): FieldState {
  // TODO: mark field as touched
  return field;
}

export function getVisibleError(field: FieldState): string | null {
  // TODO: return error only when touched is true
  return null;
}

---TESTS---
Input: const f = createField("", v => v ? null : "Required"); [f.error, getVisibleError(f)]
Expected: ["Required", null]
Description: Untouched invalid field stores error internally but hides it from the user

Input: const f = createField("", v => v ? null : "Required"); getVisibleError(touchField(f))
Expected: "Required"
Description: Touched invalid field reveals error message

Input: const v = (s: string) => s.length >= 3 ? null : "Too short"; const f = touchField(createField("", v)); getVisibleError(updateField(f, "Valid", v))
Expected: null
Description: Updating a touched field with valid input clears the visible error

Input: const v = (s: string) => s.length >= 3 ? null : "Too short"; const f1 = createField("ab", v); const f2 = touchField(f1); const f3 = updateField(f2, "a", v); [f1.touched, f1.value, f2.touched, f3 !== f2, getVisibleError(f3)]
Expected: [false, "ab", true, true, "Too short"]
Description: Updates are immutable and preserve touched status across value changes

Input: const v = (s: string) => s.length >= 3 ? null : "Too short"; const f1 = createField("", v); const f2 = updateField(f1, "ab", v); [f2.touched, f2.error, getVisibleError(f2)]
Expected: [false, "Too short", null]
Description: Updating an untouched field re-validates the value while keeping touched false and the error hidden

---REFERENCE---
import { FieldState, ValidatorFn } from './types';

export function createField(initialValue: string, validator: ValidatorFn): FieldState {
  return {
    value: initialValue,
    touched: false,
    error: validator(initialValue),
  };
}

export function updateField(field: FieldState, newValue: string, validator: ValidatorFn): FieldState {
  return {
    ...field,
    value: newValue,
    error: validator(newValue),
  };
}

export function touchField(field: FieldState): FieldState {
  return {
    ...field,
    touched: true,
  };
}

export function getVisibleError(field: FieldState): string | null {
  return field.touched ? field.error : null;
}
`,
  },

  // ==========================================
  // LEVEL 6 (2 Challenges) - Multi-Task & Multi-File
  // ==========================================
  {
    id: 'ts-l6-rbac-route-guard',
    label: 'Track 1 (Level 6) - Role Hierarchy and Route Access Guard (TypeScript)',
    track: 1,
    level: 6,
    type: 'Build Logic',
    language: 'TypeScript',
    raw: `---METADATA---
track: 1
level: 6
type: Build Logic
topic: Authorization
title: Role Hierarchy and Route Access Guard
summary: Build a role-based access guard for a school newspaper app so admins inherit lower permissions, unknown roles are denied, and writers can edit only their own drafts.
editableLanguage: typescript
editableFiles: src/route-guard.ts

---TASK---
ACTION:
BUILD

REAL-LIFE STORY:
- A school newspaper app has three staff levels: viewers (students), editors (section leads), and admins (faculty advisors).
- Today the route check is empty, so anyone can publish or delete articles, or nobody can get in at all.
- A student should also be allowed to edit their own draft article, but only on routes that turn on the owner rule.
- RBAC = role-based access control. What a user may do depends on the roles on their account.
- permission = one action a user can do, like \`read\`, \`write\`, \`delete\`, or \`publish\`.
- route = one page or action in the app, like "edit draft" or "publish front page".
- role hierarchy = higher roles inherit every permission from lower roles (admin inherits editor, editor inherits viewer).
- owner rule = a route setting (\`allowOwner\`) that lets the creator of a record access it even without the role permission.

OBJECTIVE & ARCHITECTURAL CONTEXT:
- Build \`resolveUserPermissions\`, \`hasPermission\`, and \`evaluateRouteAccess\` in \`src/route-guard.ts\`.
- The question \`evaluateRouteAccess\` answers: should this request be allowed into this route, and if not, why was it blocked?

CURRENT VS EXPECTED BEHAVIOR:
- Current: \`resolveUserPermissions\` returns an empty set, \`hasPermission\` returns \`false\`, and \`evaluateRouteAccess\` always returns \`unauthenticated\`.
- Expected: logged-out users get \`unauthenticated\`. Logged-in users get all direct and inherited permissions from their roles.
- Expected: unknown roles grant zero permissions. The owner rule only applies when \`policy.allowOwner\` is \`true\`.

LEARN FIRST:
- Visited set = a \`Set\` that remembers which roles you already walked. It stops infinite loops if two roles ever point to each other.
    const graph: Record<string, string[]> = { a: ["b"], b: ["a", "c"], c: [] };
    function collectNodes(start: string): string[] {
      const visited = new Set<string>();
      const out: string[] = [];
      function walk(node: string) {
        if (visited.has(node)) return;
        visited.add(node);
        out.push(node);
        for (const next of graph[node] ?? []) walk(next);
      }
      walk(start);
      return out;
    }
    console.log(collectNodes("a").join(",")); // prints: a,b,c

BUSINESS LOGIC:
- Deny by default for logged-out users. A visitor with no identity must never reach any protected route. If \`user\` is \`null\` or \`undefined\`, return \`{ allowed: false, reason: "unauthenticated" }\` right away, even when \`allowOwner\` is \`true\` or no permission is required.
- Admin inherits editor, and editor inherits viewer. So an \`admin\` has \`delete\`, \`publish\`, \`write\`, and \`read\`.
- Unknown roles must never crash or grant access. If a role string is not in \`ROLE_HIERARCHY\`, skip it safely.
- Apply the owner rule only when allowed. If \`policy.allowOwner\` is \`true\`, \`resource\` is present, and \`resource.ownerId === user.id\`, allow access.
- When \`policy.allowOwner\` is \`false\` or omitted, owning the record does not bypass \`requiredPermission\`. A route like "publish front page" must still require the \`publish\` permission.
- If \`policy.requiredPermission\` is set and the user lacks it, return \`{ allowed: false, reason: "insufficient_permissions" }\`.

TARGET BOUNDARY:
- Edit: \`src/route-guard.ts\`, functions \`resolveUserPermissions\`, \`hasPermission\`, and \`evaluateRouteAccess\` (keep \`ROLE_HIERARCHY\`).
- Reference: \`src/types.ts\` has \`Role\`, \`Permission\`, \`UserContext\`, \`ResourceContext\`, \`RoutePolicy\`, and \`AccessDecision\`. Do not change it.

FAILURE MODES & SYSTEM INVARIANTS:
- An unauthenticated request is never allowed, under any policy.
- An unknown or empty role list resolves to an empty permission set and never throws.
- Role inheritance stops cleanly even if a future config introduces a cycle.
- Owner bypass never runs when \`policy.allowOwner\` is false or missing.

HOW TO APPROACH THIS:
1. Start with \`resolveUserPermissions\`: create one set for permissions and one set for visited roles, then walk each role and its \`inherits\` list.
2. Write \`hasPermission\` as a direct lookup in the resolved set.
3. In \`evaluateRouteAccess\`, check authentication first, then the owner rule, then the required permission.
4. Return \`{ allowed: true }\` only after all checks pass.

EDGE CASES & CONSTRAINTS:
- \`user\` is \`null\` or \`undefined\` -> \`{ allowed: false, reason: "unauthenticated" }\`.
- \`roles: ["admin"]\`, \`requiredPermission: "read"\` -> \`{ allowed: true }\`.
- \`roles: ["viewer"]\`, \`requiredPermission: "write"\`, \`ownerId === user.id\`, \`allowOwner: true\` -> \`{ allowed: true }\`.
- \`roles: ["viewer"]\`, \`requiredPermission: "write"\`, \`ownerId === user.id\`, \`allowOwner: false\` -> \`{ allowed: false, reason: "insufficient_permissions" }\`.
- \`roles: ["guest" as Role]\` or \`roles: []\` -> empty permission set, denied for any \`requiredPermission\`.
- \`roles: ["viewer", "editor"]\` -> collects permissions from every role in the list.
- \`allowOwner: true\` with \`resource: null\` -> owner bypass does not apply, falls back to \`requiredPermission\`.

FINISH CHECKLIST:
- \`resolveUserPermissions(roles)\` gathers direct and inherited permissions and skips unknown roles (tests 1, 5, 6, 7).
- \`hasPermission(userPermissions, required)\` checks membership in the resolved set (test 6).
- \`evaluateRouteAccess(user, resource, policy)\` enforces auth, owner rule, and permission checks (tests 1 to 7).

HINTS:
- Hint 1: Handle a missing user before anything else, so a logged-out request can never reach the owner or permission checks.
- Hint 2: Inside \`resolveUserPermissions\`, skip a role if you already visited it or if it is missing from \`ROLE_HIERARCHY\`.
- Hint 3: In \`evaluateRouteAccess\`, the order of checks is: user present -> owner bypass (only if \`policy.allowOwner\` and \`resource\`) -> \`requiredPermission\` check -> allow.

---FILE: src/types.ts (readonly)---
export type Role = 'admin' | 'editor' | 'viewer';
export type Permission = 'read' | 'write' | 'delete' | 'publish';

export interface UserContext {
  id: string;
  roles: Role[];
}

export interface ResourceContext {
  ownerId: string;
}

export interface RoutePolicy {
  requiredPermission?: Permission;
  allowOwner?: boolean;
}

export type AccessDecision =
  | { allowed: true }
  | { allowed: false; reason: 'unauthenticated' | 'insufficient_permissions' };

---FILE: src/route-guard.ts---
import { Role, Permission, UserContext, ResourceContext, RoutePolicy, AccessDecision } from './types';

export const ROLE_HIERARCHY: Record<Role, { permissions: Permission[]; inherits?: Role[] }> = {
  viewer: { permissions: ['read'] },
  editor: { permissions: ['write'], inherits: ['viewer'] },
  admin: { permissions: ['delete', 'publish'], inherits: ['editor'] },
};

export function resolveUserPermissions(roles: Role[]): Set<Permission> {
  // TODO: Walk each role and its inherited roles without revisiting roles.
  return new Set();
}

export function hasPermission(userPermissions: Set<Permission>, required: Permission): boolean {
  // TODO: Return true when required is in userPermissions.
  return false;
}

export function evaluateRouteAccess(
  user: UserContext | null | undefined,
  resource: ResourceContext | null | undefined,
  policy: RoutePolicy
): AccessDecision {
  // TODO: Enforce authentication, optional owner rule, and required permission.
  return { allowed: false, reason: 'unauthenticated' };
}

---TESTS---
Input: [evaluateRouteAccess({ id: "u1", roles: ["admin"] }, null, { requiredPermission: "read" }), evaluateRouteAccess({ id: "u1", roles: ["admin"] }, null, { requiredPermission: "publish" })]
Expected: [{ "allowed": true }, { "allowed": true }]
Description: Admin inherits viewer read permission and also holds publish permission

Input: evaluateRouteAccess({ id: "u2", roles: ["viewer"] }, null, { requiredPermission: "write" })
Expected: { "allowed": false, "reason": "insufficient_permissions" }
Description: Viewer lacks write permission and is denied by default

Input: [evaluateRouteAccess({ id: "u3", roles: ["viewer"] }, { ownerId: "u3" }, { requiredPermission: "write", allowOwner: true }), evaluateRouteAccess({ id: "u3", roles: ["viewer"] }, { ownerId: "u3" }, { requiredPermission: "write", allowOwner: false })]
Expected: [{ "allowed": true }, { "allowed": false, "reason": "insufficient_permissions" }]
Description: Owner rule allows the resource owner only when allowOwner is enabled

Input: [evaluateRouteAccess(null, null, { requiredPermission: "read" }), evaluateRouteAccess(undefined, { ownerId: "u1" }, { allowOwner: true })]
Expected: [{ "allowed": false, "reason": "unauthenticated" }, { "allowed": false, "reason": "unauthenticated" }]
Description: Unauthenticated users are always denied with unauthenticated

Input: [resolveUserPermissions(["unknown" as Role]).size, evaluateRouteAccess({ id: "u4", roles: ["unknown" as Role] }, null, { requiredPermission: "read" })]
Expected: [0, { "allowed": false, "reason": "insufficient_permissions" }]
Description: Unknown role grants no permissions and is denied without crashing

Input: const perms = resolveUserPermissions(["editor"]); [hasPermission(perms, "read"), hasPermission(perms, "write"), hasPermission(perms, "delete"), hasPermission(perms, "publish")]
Expected: [true, true, false, false]
Description: Editor inherits read from viewer and has write, but not delete or publish

Input: [resolveUserPermissions([]).size, evaluateRouteAccess({ id: "u5", roles: ["viewer", "editor"] }, null, { requiredPermission: "write" }), evaluateRouteAccess({ id: "u5", roles: ["viewer"] }, null, { requiredPermission: "write", allowOwner: true })]
Expected: [0, { "allowed": true }, { "allowed": false, "reason": "insufficient_permissions" }]
Description: Empty roles grant nothing, multiple roles combine permissions, and allowOwner with null resource falls back to permission check

---REFERENCE---
import { Role, Permission, UserContext, ResourceContext, RoutePolicy, AccessDecision } from './types';

export const ROLE_HIERARCHY: Record<Role, { permissions: Permission[]; inherits?: Role[] }> = {
  viewer: { permissions: ['read'] },
  editor: { permissions: ['write'], inherits: ['viewer'] },
  admin: { permissions: ['delete', 'publish'], inherits: ['editor'] },
};

export function resolveUserPermissions(roles: Role[]): Set<Permission> {
  const permissions = new Set<Permission>();
  const visitedRoles = new Set<Role>();

  function collect(role: Role): void {
    if (visitedRoles.has(role)) return;
    visitedRoles.add(role);

    const config = ROLE_HIERARCHY[role];
    if (!config) return;

    for (const p of config.permissions) {
      permissions.add(p);
    }
    if (config.inherits) {
      for (const parent of config.inherits) {
        collect(parent);
      }
    }
  }

  for (const r of roles) {
    collect(r);
  }

  return permissions;
}

export function hasPermission(userPermissions: Set<Permission>, required: Permission): boolean {
  return userPermissions.has(required);
}

export function evaluateRouteAccess(
  user: UserContext | null | undefined,
  resource: ResourceContext | null | undefined,
  policy: RoutePolicy
): AccessDecision {
  if (!user) {
    return { allowed: false, reason: 'unauthenticated' };
  }

  if (policy.allowOwner && resource && resource.ownerId === user.id) {
    return { allowed: true };
  }

  if (policy.requiredPermission) {
    const permissions = resolveUserPermissions(user.roles);
    if (!hasPermission(permissions, policy.requiredPermission)) {
      return { allowed: false, reason: 'insufficient_permissions' };
    }
  }

  return { allowed: true };
}
`,
  },
  {
    id: 'ts-l6-optimistic-lock-store',
    label: 'Track 6 (Level 6) - Versioned Store with Optimistic Locking (TypeScript)',
    track: 6,
    level: 6,
    type: 'Build Logic',
    language: 'TypeScript',
    raw: `---METADATA---
track: 6
level: 6
type: Build Logic
topic: CRUD & Querying
title: Versioned Store with Optimistic Locking
summary: Two shop managers edit the same product at once and one silently overwrites the other. Build version checks so stale updates are rejected cleanly.
editableLanguage: typescript
editableFiles: src/versioned-store.ts

---TASK---
ACTION:
BUILD

REAL-LIFE STORY:
- Two shop managers open the same product page. Manager A changes the price, and Manager B changes the title a second later.
- Without a version check, Manager B's save overwrites Manager A's price with the old price Manager B saw earlier.
- version = a number on each record that goes up by 1 on every save.
- optimistic locking = each record carries a \`version\` number. An update must send the version it read; if the stored version changed meanwhile, the server rejects the save instead of overwriting the newer data.
- conflict = two updates tried to change the same version of a record.
- stale update = an edit built on an old version of the record.

OBJECTIVE & ARCHITECTURAL CONTEXT:
- Build \`updateWithVersion\` on \`VersionedStore\` and \`executeOptimisticMutation\` in \`src/versioned-store.ts\`.
- The question \`updateWithVersion\` answers: is the caller's version still current, and if so, what is the new saved document?

CURRENT VS EXPECTED BEHAVIOR:
- Current: \`updateWithVersion\` always returns \`not_found\`, and \`executeOptimisticMutation\` does not notify \`onConflict\`.
- Expected: matching \`expectedVersion\` merges \`newData\`, bumps \`version\` by 1, saves, and returns \`{ success: true, doc }\`.
- Expected: a version mismatch rejects the update with \`conflict\` and \`currentVersion\`, leaving the stored record untouched.

LEARN FIRST:
- Discriminated union = a result type where a boolean or string field tells TypeScript which other fields exist on the object.
    type SaveResult =
      | { ok: true; version: number }
      | { ok: false; reason: "stale"; current: number };

    function describe(res: SaveResult): string {
      if (res.ok) return "saved v" + res.version;
      return "rejected, current v" + res.current;
    }
    console.log(describe({ ok: false, reason: "stale", current: 3 })); // prints: rejected, current v3

BUSINESS LOGIC:
- Missing records must return \`{ success: false, reason: "not_found" }\`. Never create a new record during an update.
- Check \`existing.version === expectedVersion\` before changing anything. If they differ, return \`{ success: false, reason: "conflict", currentVersion: existing.version }\`.
- A rejected update must leave the stored record completely unchanged. Both \`version\` and \`data\` stay as they were.
- On a matching version, merge \`newData\` over \`existing.data\` so untouched fields are kept, and set \`version\` to \`existing.version + 1\`.
- Return a copy of the saved document (\`{ ...updated, data: { ...updated.data } }\`) so outside code cannot mutate the store's copy.
- In \`executeOptimisticMutation\`, if the update fails with \`reason === "conflict"\` and \`onConflict\` was provided, fetch the latest document and pass it to \`onConflict\`.

TARGET BOUNDARY:
- Edit: \`src/versioned-store.ts\`, method \`updateWithVersion\` and function \`executeOptimisticMutation\`.
- Reference: \`src/models.ts\` defines \`VersionedDoc\` and \`MutationOutcome\`. Do not change it.

FAILURE MODES & SYSTEM INVARIANTS:
- Every successful update increments \`version\` by exactly 1.
- A rejected update never changes the stored document's \`version\` or \`data\`.
- \`onConflict\` is called only on \`"conflict"\`, never on success or \`"not_found"\`.
- Mutating the \`doc\` returned to a caller does not alter what is stored inside \`VersionedStore\`.

HOW TO APPROACH THIS:
1. In \`updateWithVersion\`, check for missing record first, then check \`expectedVersion\` against \`existing.version\`.
2. Build a new \`VersionedDoc\` with merged \`data\` and \`version: existing.version + 1\`, store it, and return a copy.
3. In \`executeOptimisticMutation\`, run \`store.updateWithVersion\` first, then inspect \`result.success\` and \`result.reason\` before calling \`onConflict\`.

EDGE CASES & CONSTRAINTS:
- Missing document id -> \`{ success: false, reason: "not_found" }\`.
- Stored version 2, \`expectedVersion\` 1 or 0 -> \`{ success: false, reason: "conflict", currentVersion: 2 }\`, stored doc unchanged.
- Stored version 1 with \`{ name: "A", stock: 5 }\`, update with \`{ name: "B" }\` -> version 2 with \`{ name: "B", stock: 5 }\`.
- Mutating the returned \`doc.data\` -> stored document in \`VersionedStore\` stays unchanged.
- Conflict with \`onConflict\` callback -> \`onConflict\` receives the latest stored doc; success or \`not_found\` -> \`onConflict\` is not called.

FINISH CHECKLIST:
- \`VersionedStore.updateWithVersion\` checks missing record, checks version, increments by 1, isolates returned data, and leaves rejected records unchanged (tests 1 to 5, 7).
- \`executeOptimisticMutation\` invokes \`onConflict\` only on \`"conflict"\` (test 6).

HINTS:
- Hint 1: Check for a missing record and a version mismatch as early returns at the top of \`updateWithVersion\`.
- Hint 2: Merge \`existing.data\` before \`newData\` into a new object so untouched fields are kept.
- Hint 3: In \`executeOptimisticMutation\`, run the update first, then fetch the latest doc and call \`onConflict\` only when the reason is \`"conflict"\`.

---FILE: src/models.ts (readonly)---
export interface VersionedDoc {
  id: string;
  version: number;
  data: Record<string, unknown>;
}

export type MutationOutcome =
  | { success: true; doc: VersionedDoc }
  | { success: false; reason: 'conflict' | 'not_found'; currentVersion?: number };

---FILE: src/versioned-store.ts---
import { VersionedDoc, MutationOutcome } from './models';

export class VersionedStore {
  private docs = new Map<string, VersionedDoc>();

  insert(doc: VersionedDoc): void {
    this.docs.set(doc.id, { ...doc, data: { ...doc.data } });
  }

  get(id: string): VersionedDoc | null {
    const doc = this.docs.get(id);
    return doc ? { ...doc, data: { ...doc.data } } : null;
  }

  updateWithVersion(id: string, expectedVersion: number, newData: Record<string, unknown>): MutationOutcome {
    // TODO: Check existence and expectedVersion, merge data, bump version by 1, and save.
    return { success: false, reason: 'not_found' };
  }
}

export function executeOptimisticMutation(
  store: VersionedStore,
  id: string,
  expectedVersion: number,
  newData: Record<string, unknown>,
  onConflict?: (currentDoc: VersionedDoc) => void
): MutationOutcome {
  // TODO: Run updateWithVersion and invoke onConflict with the latest doc on conflict.
  return store.updateWithVersion(id, expectedVersion, newData);
}

---TESTS---
Input: const s = new VersionedStore(); s.insert({ id: "doc1", version: 1, data: { name: "A" } }); s.updateWithVersion("doc1", 1, { name: "B" })
Expected: { "success": true, "doc": { "id": "doc1", "version": 2, "data": { "name": "B" } } }
Description: Matching version updates the document and increments version by 1

Input: const s = new VersionedStore(); s.insert({ id: "doc1", version: 2, data: { name: "A" } }); s.updateWithVersion("doc1", 1, { name: "C" })
Expected: { "success": false, "reason": "conflict", "currentVersion": 2 }
Description: Version mismatch rejects the stale update with conflict and currentVersion

Input: const s = new VersionedStore(); s.insert({ id: "doc1", version: 2, data: { name: "A" } }); const out = s.updateWithVersion("doc1", 1, { name: "C" }); [out.success, s.get("doc1")]
Expected: [false, { "id": "doc1", "version": 2, "data": { "name": "A" } }]
Description: A rejected update leaves the stored version and data completely unchanged

Input: const s = new VersionedStore(); s.updateWithVersion("missing", 1, { name: "X" })
Expected: { "success": false, "reason": "not_found" }
Description: Missing document ID returns not_found

Input: const s = new VersionedStore(); s.insert({ id: "doc1", version: 1, data: { name: "A", stock: 5 } }); const r1 = s.updateWithVersion("doc1", 1, { name: "B" }); const r2 = s.updateWithVersion("doc1", 2, { stock: 4 }); [r1.success ? r1.doc.version : 0, r2]
Expected: [2, { "success": true, "doc": { "id": "doc1", "version": 3, "data": { "name": "B", "stock": 4 } } }]
Description: Sequential updates increment version by 1 each time and preserve untouched fields

Input: const s = new VersionedStore(); s.insert({ id: "doc1", version: 2, data: { name: "A" } }); const seen: number[] = []; executeOptimisticMutation(s, "doc1", 1, { name: "B" }, (d) => seen.push(d.version)); executeOptimisticMutation(s, "doc1", 2, { name: "B" }, (d) => seen.push(d.version)); executeOptimisticMutation(s, "missing", 1, { name: "X" }, (d) => seen.push(d.version)); seen
Expected: [2]
Description: executeOptimisticMutation calls onConflict only on conflict, not on success or not_found

Input: const s = new VersionedStore(); s.insert({ id: "doc1", version: 1, data: { name: "A" } }); const r = s.updateWithVersion("doc1", 1, { name: "B" }); if (r.success) { r.doc.data.name = "HACK"; } [s.updateWithVersion("doc1", 0, { name: "C" }), s.get("doc1")?.data.name]
Expected: [{ "success": false, "reason": "conflict", "currentVersion": 2 }, "B"]
Description: Zero expectedVersion triggers conflict and mutating returned doc data does not alter the store

---REFERENCE---
import { VersionedDoc, MutationOutcome } from './models';

export class VersionedStore {
  private docs = new Map<string, VersionedDoc>();

  insert(doc: VersionedDoc): void {
    this.docs.set(doc.id, { ...doc, data: { ...doc.data } });
  }

  get(id: string): VersionedDoc | null {
    const doc = this.docs.get(id);
    return doc ? { ...doc, data: { ...doc.data } } : null;
  }

  updateWithVersion(id: string, expectedVersion: number, newData: Record<string, unknown>): MutationOutcome {
    const existing = this.docs.get(id);
    if (!existing) {
      return { success: false, reason: 'not_found' };
    }

    if (existing.version !== expectedVersion) {
      return {
        success: false,
        reason: 'conflict',
        currentVersion: existing.version,
      };
    }

    const updated: VersionedDoc = {
      id,
      version: existing.version + 1,
      data: { ...existing.data, ...newData },
    };

    this.docs.set(id, updated);
    return { success: true, doc: { ...updated, data: { ...updated.data } } };
  }
}

export function executeOptimisticMutation(
  store: VersionedStore,
  id: string,
  expectedVersion: number,
  newData: Record<string, unknown>,
  onConflict?: (currentDoc: VersionedDoc) => void
): MutationOutcome {
  const result = store.updateWithVersion(id, expectedVersion, newData);

  if (!result.success && result.reason === 'conflict' && onConflict) {
    const latest = store.get(id);
    if (latest) {
      onConflict(latest);
    }
  }

  return result;
}
`,
  },

  // ==========================================
  // LEVEL 10 (2 Challenges) - Scale & Concurrency
  // ==========================================
  {
    id: 'ts-l10-idempotent-webhook-dispatcher',
    label: 'Track 8 (Level 10) - Idempotent Webhook Dispatcher with Leases (TypeScript)',
    track: 8,
    level: 10,
    type: 'Build Logic',
    language: 'TypeScript',
    raw: `---METADATA---
track: 8
level: 10
type: Build Logic
topic: Distributed Systems
title: Idempotent Webhook Dispatcher with Leases
summary: Build a webhook dispatcher with an idempotency registry and timed leases so duplicate deliveries replay the saved result, active workers block rivals, and crashed workers can be replaced.
editableLanguage: typescript
editableFiles: src/event-pipeline.ts

---TASK---
ACTION:
BUILD

REAL-LIFE STORY:
- An online clothing shop receives delivery webhooks from a shipping carrier. When a parcel arrives, the shop emails the receipt and adds loyalty points.
- The carrier often sends the same webhook twice, or two worker servers pick up retries at the same time. Without a shared guard, the shopper gets two emails and double points.
- If a worker crashes mid-job, its lock must expire so another worker can finish the delivery later.
- webhook = an automatic HTTP message one server sends to another when an event happens.
- idempotency = running the same event more than once produces the same outcome as running it once.
- lease = a timed lock (\`expiresAtMs\`) that one worker holds while processing an event.
- replay = sending back the saved response from the first run instead of running the handler again.

OBJECTIVE & ARCHITECTURAL CONTEXT:
- Build \`IdempotencyRegistry\` and \`processWebhookEvent\` in \`src/event-pipeline.ts\`.
- The question \`processWebhookEvent\` answers: should this worker run the handler now, return a saved response, or back off because another worker holds an active lease?

CURRENT VS EXPECTED BEHAVIOR:
- Current: \`IdempotencyRegistry\` methods are stubs and \`processWebhookEvent\` always returns \`LOCKED\` without running the handler.
- Expected: the first delivery acquires a lease, runs the handler once, marks the event \`COMPLETED\`, and returns \`PROCESSED\` with the response.
- Expected: a repeat delivery after completion returns \`DUPLICATE\` with the saved response without running the handler again.
- Expected: a concurrent delivery while an active lease is held returns \`LOCKED\`. Once \`nowMs >= expiresAtMs\`, a new worker can take over the expired lease.

LEARN FIRST:
- Lease expiry with injected time = store \`expiresAtMs\` (\`nowMs + leaseDurationMs\`) instead of a permanent boolean flag, so a crashed worker does not block an event forever.
    function canTakeLease(expiresAtMs: number | null, nowMs: number): boolean {
      if (expiresAtMs === null) return true;
      return nowMs >= expiresAtMs;
    }
    console.log(canTakeLease(5000, 4999), canTakeLease(5000, 5000)); // prints: false true

BUSINESS LOGIC:
- If an event is already \`COMPLETED\`, return \`{ status: "DUPLICATE", eventId: event.id, response: existing.result }\` right away. Replaying the saved response prevents double emails and double points.
- \`acquireLease(eventId, leaseDurationMs, nowMs)\` returns \`false\` if \`eventId\` is blank or \`leaseDurationMs <= 0\` or not finite. Broken inputs must never create stuck locks.
- \`acquireLease\` returns \`false\` if the event is already \`COMPLETED\`, or if it is \`PROCESSING\` and \`nowMs < expiresAtMs\`. An active worker must finish without a rival running beside it.
- When no record exists, or the record is \`PROCESSING\` with \`nowMs >= expiresAtMs\`, \`acquireLease\` stores \`{ status: "PROCESSING", expiresAtMs: nowMs + leaseDurationMs }\` and returns \`true\`. At the exact expiry millisecond, the old worker is treated as timed out.
- \`processWebhookEvent\` uses a 5000 ms lease (\`DEFAULT_LEASE_MS = 5000\`) when calling \`acquireLease\`.
- \`markCompleted(eventId, result)\` saves \`{ status: "COMPLETED", expiresAtMs: Infinity, result }\`. Any result value (including \`0\`, \`false\`, or \`null\`) must be preserved on replay.
- If \`handler(event)\` throws or rejects, \`processWebhookEvent\` must call \`releaseLease(event.id)\` and rethrow the error. Releasing on failure lets the next retry run immediately instead of waiting 5000 ms.
- \`releaseLease(eventId)\` removes the record only if its status is not \`COMPLETED\`. A late release must never erase a finished result.

TARGET BOUNDARY:
- Edit: \`src/event-pipeline.ts\`, class \`IdempotencyRegistry\` and function \`processWebhookEvent\`.
- Reference: \`src/types.ts\` has \`EventStatus\`, \`WebhookEvent\`, \`DispatchResult\`, \`LeaseRecord\`, and \`DEFAULT_LEASE_MS\`. Do not change it.

FAILURE MODES & SYSTEM INVARIANTS:
- A \`COMPLETED\` event never runs its handler a second time, even if \`acquireLease\` or \`releaseLease\` is called later.
- At most one worker holds an active lease (\`nowMs < expiresAtMs\`) for a given \`eventId\`.
- A failed handler never leaves a permanent lock behind.
- \`nowMs\` is always passed in; never call \`Date.now()\`.

HOW TO APPROACH THIS:
1. Build \`IdempotencyRegistry\` first: validate \`eventId\` and \`leaseDurationMs\`, then handle the three states (missing, \`COMPLETED\`, \`PROCESSING\` active vs expired).
2. Protect \`COMPLETED\` records in both \`acquireLease\` and \`releaseLease\`.
3. In \`processWebhookEvent\`, check for an existing \`COMPLETED\` record before trying to acquire a lease.
4. Wrap \`await handler(event)\` in \`try/catch\` so errors release the lease before rethrowing.

EDGE CASES & CONSTRAINTS:
- First delivery of \`evt_1\` -> \`{ status: "PROCESSED", eventId: "evt_1", response }\`.
- Repeat delivery of \`evt_1\` -> \`{ status: "DUPLICATE", eventId: "evt_1", response }\` and handler is not called again.
- Delivery while lease is active (\`nowMs < expiresAtMs\`) -> \`{ status: "LOCKED", eventId }\`.
- Delivery at exact expiry (\`nowMs === expiresAtMs\`) -> lease is expired, new worker acquires and returns \`PROCESSED\`.
- Handler throws on first attempt -> lease is released, second attempt acquires and returns \`PROCESSED\`.
- \`releaseLease\` called on a \`COMPLETED\` event -> record stays \`COMPLETED\`.
- \`acquireLease("", 5000, 1000)\` or \`acquireLease("e1", 0, 1000)\` -> returns \`false\`.

FINISH CHECKLIST:
- \`IdempotencyRegistry.acquireLease\`, \`markCompleted\`, \`releaseLease\`, and \`getRecord\` manage lease state and expiry (tests 1 to 8).
- \`processWebhookEvent\` returns \`PROCESSED\`, \`DUPLICATE\`, or \`LOCKED\` and releases the lease on handler failure (tests 1 to 6).

HINTS:
- Hint 1: Trace test 4 at the exact expiry millisecond. Ask whether a worker arriving at that moment is still blocked or can take over.
- Hint 2: In \`releaseLease\`, check the stored record's status before deleting it so a finished event keeps its saved response.
- Hint 3: In \`processWebhookEvent\`, check \`getRecord\` for \`COMPLETED\`, then call \`acquireLease\`, then run \`handler\` inside \`try/catch\` to either \`markCompleted\` or \`releaseLease\`.

---FILE: src/types.ts (readonly)---
export type EventStatus = 'PENDING' | 'PROCESSING' | 'COMPLETED' | 'FAILED';

export interface WebhookEvent {
  id: string;
  eventType: string;
  payload: Record<string, unknown>;
}

export interface DispatchResult {
  status: 'PROCESSED' | 'DUPLICATE' | 'LOCKED';
  eventId: string;
  response?: unknown;
}

export interface LeaseRecord {
  status: EventStatus;
  expiresAtMs: number;
  result?: unknown;
}

export const DEFAULT_LEASE_MS = 5000;

---FILE: src/event-pipeline.ts---
import {
  DEFAULT_LEASE_MS,
  type DispatchResult,
  type LeaseRecord,
  type WebhookEvent,
} from './types';

export class IdempotencyRegistry {
  private records = new Map<string, LeaseRecord>();

  acquireLease(eventId: string, leaseDurationMs: number, nowMs: number): boolean {
    // TODO: validate inputs, reject COMPLETED or active PROCESSING, otherwise set PROCESSING lease
    return false;
  }

  markCompleted(eventId: string, result: unknown): void {
    // TODO: set status to COMPLETED and store result
  }

  releaseLease(eventId: string): void {
    // TODO: delete lease only if not COMPLETED
  }

  getRecord(eventId: string): LeaseRecord | null {
    return this.records.get(eventId) ?? null;
  }
}

export async function processWebhookEvent(
  registry: IdempotencyRegistry,
  event: WebhookEvent,
  nowMs: number,
  handler: (e: WebhookEvent) => Promise<unknown>
): Promise<DispatchResult> {
  // TODO: 1. Return DUPLICATE if already COMPLETED
  // 2. Try acquireLease with DEFAULT_LEASE_MS; return LOCKED if false
  // 3. Run handler inside try/catch, markCompleted on success, releaseLease on error
  return { status: 'LOCKED', eventId: event.id };
}

---TESTS---
Input: const reg = new IdempotencyRegistry(); await processWebhookEvent(reg, { id: "evt_1", eventType: "parcel.delivered", payload: { orderId: "o1" } }, 1000, async () => ({ emailed: true, points: 50 }))
Expected: { "status": "PROCESSED", "eventId": "evt_1", "response": { "emailed": true, "points": 50 } }
Description: First webhook delivery runs the handler and returns PROCESSED with the response

Input: (async () => { const reg = new IdempotencyRegistry(); let calls = 0; const e = { id: "evt_1", eventType: "parcel.delivered", payload: {} }; await processWebhookEvent(reg, e, 1000, async () => { calls++; return { points: 50 }; }); const second = await processWebhookEvent(reg, e, 1200, async () => { calls++; return { points: 99 }; }); return [second, calls]; })()
Expected: [{ "status": "DUPLICATE", "eventId": "evt_1", "response": { "points": 50 } }, 1]
Description: Duplicate delivery returns DUPLICATE with the stored response without calling the handler again

Input: (async () => { const reg = new IdempotencyRegistry(); reg.acquireLease("evt_2", 5000, 1000); let calls = 0; const res = await processWebhookEvent(reg, { id: "evt_2", eventType: "parcel.delivered", payload: {} }, 5999, async () => { calls++; return { ok: true }; }); return [res, calls]; })()
Expected: [{ "status": "LOCKED", "eventId": "evt_2" }, 0]
Description: Active lease blocks a second worker at nowMs 5999 and returns LOCKED

Input: (async () => { const reg = new IdempotencyRegistry(); reg.acquireLease("evt_2", 5000, 1000); const res = await processWebhookEvent(reg, { id: "evt_2", eventType: "parcel.delivered", payload: {} }, 6000, async () => ({ takenOver: true })); return res; })()
Expected: { "status": "PROCESSED", "eventId": "evt_2", "response": { "takenOver": true } }
Description: Exact boundary nowMs === expiresAtMs (6000) lets a new worker take over the expired lease

Input: (async () => { const reg = new IdempotencyRegistry(); reg.acquireLease("evt_3", 5000, 1000); const res = await processWebhookEvent(reg, { id: "evt_3", eventType: "parcel.delivered", payload: {} }, 9000, async () => ({ recovered: true })); return res; })()
Expected: { "status": "PROCESSED", "eventId": "evt_3", "response": { "recovered": true } }
Description: Past-expiry lease at nowMs 9000 is taken over and processed

Input: (async () => { const reg = new IdempotencyRegistry(); const e = { id: "evt_4", eventType: "parcel.delivered", payload: {} }; let threw = false; try { await processWebhookEvent(reg, e, 1000, async () => { throw new Error("smtp down"); }); } catch { threw = true; } const retry = await processWebhookEvent(reg, e, 1050, async () => ({ retried: true })); return [threw, retry]; })()
Expected: [true, { "status": "PROCESSED", "eventId": "evt_4", "response": { "retried": true } }]
Description: Handler failure releases the lease immediately so the next retry can process

Input: (async () => { const reg = new IdempotencyRegistry(); const e = { id: "evt_5", eventType: "parcel.delivered", payload: {} }; await processWebhookEvent(reg, e, 1000, async () => 0); reg.releaseLease("evt_5"); const canAcquire = reg.acquireLease("evt_5", 5000, 2000); const dup = await processWebhookEvent(reg, e, 2100, async () => 99); return [canAcquire, dup]; })()
Expected: [false, { "status": "DUPLICATE", "eventId": "evt_5", "response": 0 }]
Description: releaseLease and acquireLease cannot overwrite a COMPLETED record, and falsy response 0 is preserved

Input: const reg = new IdempotencyRegistry(); [reg.acquireLease("", 5000, 1000), reg.acquireLease("  ", 5000, 1000), reg.acquireLease("evt_6", 0, 1000), reg.acquireLease("evt_6", -10, 1000), reg.getRecord("missing")]
Expected: [false, false, false, false, null]
Description: Invalid eventId or non-positive leaseDurationMs is rejected and unknown records return null

---REFERENCE---
import {
  DEFAULT_LEASE_MS,
  type DispatchResult,
  type LeaseRecord,
  type WebhookEvent,
} from './types';

export class IdempotencyRegistry {
  private records = new Map<string, LeaseRecord>();

  acquireLease(eventId: string, leaseDurationMs: number, nowMs: number): boolean {
    if (
      !eventId.trim() ||
      !Number.isFinite(leaseDurationMs) ||
      leaseDurationMs <= 0 ||
      !Number.isFinite(nowMs)
    ) {
      return false;
    }

    const existing = this.records.get(eventId);
    if (existing) {
      if (existing.status === 'COMPLETED') {
        return false;
      }
      if (existing.status === 'PROCESSING' && nowMs < existing.expiresAtMs) {
        return false;
      }
    }

    this.records.set(eventId, {
      status: 'PROCESSING',
      expiresAtMs: nowMs + leaseDurationMs,
    });
    return true;
  }

  markCompleted(eventId: string, result: unknown): void {
    this.records.set(eventId, {
      status: 'COMPLETED',
      expiresAtMs: Infinity,
      result,
    });
  }

  releaseLease(eventId: string): void {
    const existing = this.records.get(eventId);
    if (existing && existing.status !== 'COMPLETED') {
      this.records.delete(eventId);
    }
  }

  getRecord(eventId: string): LeaseRecord | null {
    return this.records.get(eventId) ?? null;
  }
}

export async function processWebhookEvent(
  registry: IdempotencyRegistry,
  event: WebhookEvent,
  nowMs: number,
  handler: (e: WebhookEvent) => Promise<unknown>
): Promise<DispatchResult> {
  const existing = registry.getRecord(event.id);
  if (existing && existing.status === 'COMPLETED') {
    return {
      status: 'DUPLICATE',
      eventId: event.id,
      response: existing.result,
    };
  }

  const acquired = registry.acquireLease(event.id, DEFAULT_LEASE_MS, nowMs);
  if (!acquired) {
    return { status: 'LOCKED', eventId: event.id };
  }

  try {
    const res = await handler(event);
    registry.markCompleted(event.id, res);
    return {
      status: 'PROCESSED',
      eventId: event.id,
      response: res,
    };
  } catch (err) {
    registry.releaseLease(event.id);
    throw err;
  }
}
`,
  },
  {
    id: 'ts-l10-distributed-sliding-window-limiter',
    label: 'Track 7 (Level 10) - Sliding Window Rate Limiter Across Nodes (TypeScript)',
    track: 7,
    level: 10,
    type: 'Build Logic',
    language: 'TypeScript',
    raw: `---METADATA---
track: 7
level: 10
type: Build Logic
topic: Rate Limiting
title: Sliding Window Rate Limiter Across Nodes
summary: Build a shared sliding-window rate limiter with sub-second buckets and per-key limits so several API servers block traffic bursts without punishing separate users.
editableLanguage: typescript
editableFiles: src/traffic-gate.ts

---TASK---
ACTION:
BUILD

REAL-LIFE STORY:
- A concert ticket site runs three API gateway servers behind a load balancer. Each server checks a shared rate-limit store before letting a buyer join the checkout queue.
- With an old fixed-minute counter, bots sent 100 requests at 12:00:59 and 100 more at 12:01:01, hitting the database with 200 requests in two seconds.
- Now the team uses a sliding window split into sub-windows, keyed per user, so bursts across minute boundaries are blocked and one noisy bot never blocks other buyers.
- rate limiter = a guard that counts recent requests and blocks callers that go over their allowed limit.
- sub-window = a smaller time slice inside the full window (for example, ten 1-second buckets inside a 10-second window).
- shared store = one central counter object that all gateway servers read and update together.
- key = a caller id (such as a user or IP) so each caller gets its own separate counter.

OBJECTIVE & ARCHITECTURAL CONTEXT:
- Build \`SubWindowCounter\` and \`checkTrafficLimit\` in \`src/traffic-gate.ts\`.
- The question \`checkTrafficLimit\` answers: across all gateway servers, how many requests has this key made in the current sliding window, and should this request pass?

CURRENT VS EXPECTED BEHAVIOR:
- Current: \`SubWindowCounter\` methods are stubs and \`checkTrafficLimit\` always allows every request with \`currentCount: 0\`.
- Expected: hits are recorded in per-key sub-window buckets, expired buckets are pruned, counts are summed from \`minKey\` to \`maxKey\`, and requests at or above \`maxRequests\` are rejected without recording a hit.

LEARN FIRST:
- Bucket key with \`Math.floor\` = divide a timestamp by \`subWindowMs\` and round down so all hits in the same slice share one integer key.
    function bucketKey(tsMs: number, sliceMs: number): number {
      return Math.floor(tsMs / sliceMs);
    }
    console.log(bucketKey(1999, 1000), bucketKey(2000, 1000)); // prints: 1 2

BUSINESS LOGIC:
- Each key (\`key = "default"\` when omitted) has its own map of \`bucketKey -> count\`. One noisy user hitting the limit must never block other users.
- If \`config.windowMs <= 0\`, \`config.subWindowMs <= 0\`, or \`config.maxRequests <= 0\`, return \`{ allowed: false, currentCount: 0, resetMs: 0 }\`. Also return that for non-finite numbers or a blank \`key\`. Bad config must never cause division by zero.
- \`recordHit(timestampMs, subWindowMs, key)\` adds 1 to the bucket \`Math.floor(timestampMs / subWindowMs)\` for that key.
- \`pruneExpired(nowMs, windowMs, subWindowMs, key)\` computes \`minKey = Math.floor((nowMs - windowMs) / subWindowMs)\` and deletes every bucket with \`bucketKey < minKey\`. Deleting old slices stops memory from growing forever.
- \`getWindowCount(nowMs, windowMs, subWindowMs, key)\` prunes expired buckets first, then sums counts for buckets from \`minKey\` to \`maxKey = Math.floor(nowMs / subWindowMs)\` inclusive.
- \`checkTrafficLimit(counter, config, nowMs, key)\` prunes and reads \`currentCount\`. If \`currentCount >= config.maxRequests\`, it returns \`{ allowed: false, currentCount, resetMs: config.windowMs }\` without recording a hit. Otherwise it calls \`recordHit\` and returns \`{ allowed: true, currentCount: currentCount + 1, resetMs: config.windowMs }\`.
- Rejected requests must not be counted. Counting blocked retries would lock an honest user out forever.

TARGET BOUNDARY:
- Edit: \`src/traffic-gate.ts\`, class \`SubWindowCounter\` and function \`checkTrafficLimit\`.
- Reference: \`src/clock.ts\` has \`GateConfig\` and \`GateDecision\`. Do not change it.

FAILURE MODES & SYSTEM INVARIANTS:
- Total allowed hits in any sliding window never exceed \`config.maxRequests\`, even across sub-window boundaries or multiple gateway servers sharing one \`SubWindowCounter\`.
- Keys are isolated: exhausting \`"bot_1"\` leaves \`"buyer_2"\` at 0.
- Rejected calls never increment \`currentCount\`.
- \`nowMs\` is always injected; never call \`Date.now()\`.

HOW TO APPROACH THIS:
1. Store a \`Map<string, Map<number, number>>\` inside \`SubWindowCounter\` so each key has its own buckets.
2. Implement \`recordHit\`, \`pruneExpired\`, and \`getWindowCount\` using \`Math.floor(ts / subWindowMs)\` and \`minKey = Math.floor((nowMs - windowMs) / subWindowMs)\`.
3. In \`checkTrafficLimit\`, validate \`config\` and \`key\` before touching the counter.
4. Check \`currentCount >= config.maxRequests\` before calling \`recordHit\`, so blocked requests are never counted.

EDGE CASES & CONSTRAINTS:
- First hit for a key -> \`{ allowed: true, currentCount: 1, resetMs: 10000 }\`.
- 5 hits allowed, 6th hit in same window -> \`{ allowed: false, currentCount: 5, resetMs: 10000 }\`, and a 7th hit still sees \`currentCount: 5\`.
- Smooth sliding edge: 3 hits at \`5000\` and 2 at \`9000\` (window 10000, max 5) -> blocked at \`12000\`, allowed at \`16000\` with \`currentCount: 3\`.
- Exact boundary: hit at \`1000\` (bucket 1), \`nowMs = 11000\` -> \`minKey = 1\`, bucket 1 is still active. At \`nowMs = 12000\` -> \`minKey = 2\`, bucket 1 is pruned.
- Per-key isolation: \`"bot"\` hits max 5, \`"alice"\` still gets \`{ allowed: true, currentCount: 1 }\`.
- Invalid config (\`subWindowMs: 0\` or \`maxRequests: 0\`) or blank key \`"  "\` -> \`{ allowed: false, currentCount: 0, resetMs: 0 }\`.

FINISH CHECKLIST:
- \`SubWindowCounter.recordHit\`, \`getWindowCount\`, and \`pruneExpired\` track and evict per-key buckets (tests 1 to 8).
- \`checkTrafficLimit\` enforces \`maxRequests\` across shared servers, exact edges, and per-key limits (tests 1 to 8).

HINTS:
- Hint 1: Keep a helper method like \`getBuckets(key)\` that normalizes \`key = "default"\` and returns the inner \`Map<number, number>\`.
- Hint 2: In \`getWindowCount\`, call \`pruneExpired\` first, then loop \`k\` from \`minKey\` to \`maxKey\` inclusive.
- Hint 3: In \`checkTrafficLimit\`, validate \`config\` and \`key\`, read \`getWindowCount\`, return \`allowed: false\` if the count has reached \`config.maxRequests\`, and only then call \`recordHit\`.

---FILE: src/clock.ts (readonly)---
export interface GateConfig {
  windowMs: number;
  subWindowMs: number;
  maxRequests: number;
}

export interface GateDecision {
  allowed: boolean;
  currentCount: number;
  resetMs: number;
}

---FILE: src/traffic-gate.ts---
import type { GateConfig, GateDecision } from './clock';

export class SubWindowCounter {
  private keyBuckets = new Map<string, Map<number, number>>();

  recordHit(timestampMs: number, subWindowMs: number, key = 'default'): void {
    // TODO: increment bucket Math.floor(timestampMs / subWindowMs) for key
  }

  getWindowCount(nowMs: number, windowMs: number, subWindowMs: number, key = 'default'): number {
    // TODO: prune expired buckets and sum [minKey, maxKey] for key
    return 0;
  }

  pruneExpired(nowMs: number, windowMs: number, subWindowMs: number, key = 'default'): void {
    // TODO: delete buckets with key < Math.floor((nowMs - windowMs) / subWindowMs)
  }
}

export function checkTrafficLimit(
  counter: SubWindowCounter,
  config: GateConfig,
  nowMs: number,
  key = 'default'
): GateDecision {
  // TODO: validate config/key, check window count, reject if >= maxRequests, else recordHit
  return { allowed: true, currentCount: 0, resetMs: 0 };
}

---TESTS---
Input: const c = new SubWindowCounter(); checkTrafficLimit(c, { windowMs: 10000, subWindowMs: 1000, maxRequests: 5 }, 1000)
Expected: { "allowed": true, "currentCount": 1, "resetMs": 10000 }
Description: First request within the window is allowed and sets currentCount to 1

Input: const c = new SubWindowCounter(); const cfg = { windowMs: 10000, subWindowMs: 1000, maxRequests: 5 }; Array.from({ length: 5 }, () => checkTrafficLimit(c, cfg, 1000)); [checkTrafficLimit(c, cfg, 1000), checkTrafficLimit(c, cfg, 1000)]
Expected: [{ "allowed": false, "currentCount": 5, "resetMs": 10000 }, { "allowed": false, "currentCount": 5, "resetMs": 10000 }]
Description: Requests above maxRequests are rejected without incrementing currentCount

Input: const c = new SubWindowCounter(); const cfg = { windowMs: 10000, subWindowMs: 1000, maxRequests: 5 }; Array.from({ length: 5 }, () => checkTrafficLimit(c, cfg, 1000)); [checkTrafficLimit(c, cfg, 11000).allowed, checkTrafficLimit(c, cfg, 12000)]
Expected: [false, { "allowed": true, "currentCount": 1, "resetMs": 10000 }]
Description: Boundary bucket at 1000 is still active at 11000 and expires at 12000

Input: const c = new SubWindowCounter(); const cfg = { windowMs: 10000, subWindowMs: 1000, maxRequests: 5 }; Array.from({ length: 3 }, () => checkTrafficLimit(c, cfg, 5000)); Array.from({ length: 2 }, () => checkTrafficLimit(c, cfg, 9000)); [checkTrafficLimit(c, cfg, 12000), checkTrafficLimit(c, cfg, 16000)]
Expected: [{ "allowed": false, "currentCount": 5, "resetMs": 10000 }, { "allowed": true, "currentCount": 3, "resetMs": 10000 }]
Description: Sliding window carries recent sub-windows across boundaries and drops older ones as time moves

Input: const shared = new SubWindowCounter(); const cfg = { windowMs: 10000, subWindowMs: 1000, maxRequests: 3 }; const nodeA = () => checkTrafficLimit(shared, cfg, 2000, "ip_1"); const nodeB = () => checkTrafficLimit(shared, cfg, 2500, "ip_1"); [nodeA().currentCount, nodeB().currentCount, nodeA().currentCount, nodeB()]
Expected: [1, 2, 3, { "allowed": false, "currentCount": 3, "resetMs": 10000 }]
Description: Multiple servers sharing one SubWindowCounter enforce the combined limit for a key

Input: const shared = new SubWindowCounter(); const cfg = { windowMs: 10000, subWindowMs: 1000, maxRequests: 2 }; checkTrafficLimit(shared, cfg, 1000, "bot"); checkTrafficLimit(shared, cfg, 1000, "bot"); [checkTrafficLimit(shared, cfg, 1000, "bot").allowed, checkTrafficLimit(shared, cfg, 1000, "alice")]
Expected: [false, { "allowed": true, "currentCount": 1, "resetMs": 10000 }]
Description: Exhausting one key does not affect another key in the same shared store

Input: const c = new SubWindowCounter(); c.recordHit(1000, 1000, "u1"); c.recordHit(5000, 1000, "u1"); c.pruneExpired(12000, 10000, 1000, "u1"); c.getWindowCount(12000, 10000, 1000, "u1")
Expected: 1
Description: pruneExpired removes buckets older than minKey while keeping active buckets

Input: const c = new SubWindowCounter(); [checkTrafficLimit(c, { windowMs: 10000, subWindowMs: 0, maxRequests: 5 }, 1000), checkTrafficLimit(c, { windowMs: 0, subWindowMs: 1000, maxRequests: 5 }, 1000), checkTrafficLimit(c, { windowMs: 10000, subWindowMs: 1000, maxRequests: 0 }, 1000), checkTrafficLimit(c, { windowMs: 10000, subWindowMs: 1000, maxRequests: 5 }, 1000, "   ")]
Expected: [{ "allowed": false, "currentCount": 0, "resetMs": 0 }, { "allowed": false, "currentCount": 0, "resetMs": 0 }, { "allowed": false, "currentCount": 0, "resetMs": 0 }, { "allowed": false, "currentCount": 0, "resetMs": 0 }]
Description: Invalid config values or blank key return allowed false without mutating state

---REFERENCE---
import type { GateConfig, GateDecision } from './clock';

export class SubWindowCounter {
  private keyBuckets = new Map<string, Map<number, number>>();

  private getBuckets(key: string): Map<number, number> {
    let map = this.keyBuckets.get(key);
    if (!map) {
      map = new Map<number, number>();
      this.keyBuckets.set(key, map);
    }
    return map;
  }

  recordHit(timestampMs: number, subWindowMs: number, key = 'default'): void {
    if (!Number.isFinite(subWindowMs) || subWindowMs <= 0 || !Number.isFinite(timestampMs)) {
      return;
    }
    const buckets = this.getBuckets(key);
    const bucket = Math.floor(timestampMs / subWindowMs);
    buckets.set(bucket, (buckets.get(bucket) ?? 0) + 1);
  }

  getWindowCount(nowMs: number, windowMs: number, subWindowMs: number, key = 'default'): number {
    this.pruneExpired(nowMs, windowMs, subWindowMs, key);
    const buckets = this.keyBuckets.get(key);
    if (
      !buckets ||
      !Number.isFinite(nowMs) ||
      !Number.isFinite(windowMs) ||
      !Number.isFinite(subWindowMs) ||
      windowMs <= 0 ||
      subWindowMs <= 0
    ) {
      return 0;
    }
    const minKey = Math.floor((nowMs - windowMs) / subWindowMs);
    const maxKey = Math.floor(nowMs / subWindowMs);
    let total = 0;
    for (let k = minKey; k <= maxKey; k++) {
      total += buckets.get(k) ?? 0;
    }
    return total;
  }

  pruneExpired(nowMs: number, windowMs: number, subWindowMs: number, key = 'default'): void {
    const buckets = this.keyBuckets.get(key);
    if (
      !buckets ||
      !Number.isFinite(nowMs) ||
      !Number.isFinite(windowMs) ||
      !Number.isFinite(subWindowMs) ||
      windowMs <= 0 ||
      subWindowMs <= 0
    ) {
      return;
    }
    const minKey = Math.floor((nowMs - windowMs) / subWindowMs);
    for (const bucket of buckets.keys()) {
      if (bucket < minKey) {
        buckets.delete(bucket);
      }
    }
  }
}

export function checkTrafficLimit(
  counter: SubWindowCounter,
  config: GateConfig,
  nowMs: number,
  key = 'default'
): GateDecision {
  if (
    !key.trim() ||
    !Number.isFinite(nowMs) ||
    !Number.isFinite(config.windowMs) ||
    !Number.isFinite(config.subWindowMs) ||
    !Number.isFinite(config.maxRequests) ||
    config.windowMs <= 0 ||
    config.subWindowMs <= 0 ||
    config.maxRequests <= 0
  ) {
    return { allowed: false, currentCount: 0, resetMs: 0 };
  }

  const currentCount = counter.getWindowCount(nowMs, config.windowMs, config.subWindowMs, key);
  if (currentCount >= config.maxRequests) {
    return {
      allowed: false,
      currentCount,
      resetMs: config.windowMs,
    };
  }

  counter.recordHit(nowMs, config.subWindowMs, key);
  return {
    allowed: true,
    currentCount: currentCount + 1,
    resetMs: config.windowMs,
  };
}
`,
  },
];
