import { SampleChallengeOption } from '../types';

export const GOLANG_CHALLENGES: SampleChallengeOption[] = [
  // ==========================================
  // LEVEL 1 (2 Challenges) - Foundations
  // ==========================================
  {
    id: 'go-l1-input-sanitizer',
    label: 'Track 7 (Level 1) - Build Course Slug Cleaner in Go (Go)',
    track: 7,
    level: 1,
    type: 'Build Logic',
    language: 'Go',
    raw: `---METADATA---
track: 7
level: 1
type: Build Logic
topic: Security
title: Build Course Slug Cleaner in Go
summary: Turn messy course names into clean web slugs in Go using strings helpers and compiled regular expressions.
editableLanguage: go
editableFiles: solution.go

---TASK---
ACTION:
BUILD

REAL-LIFE STORY:
- A school portal builds page links from teacher-typed course names, like /courses/intro-to-math.
- Teachers paste extra spaces, underscores, and punctuation. Without cleaning, those characters create broken or unsafe web links.
- URL slug = the clean lowercase text at the end of a web link that names the page.
- sanitize = remove unsafe or unwanted characters from user input before using it.
- compiled regex = a text pattern built once at startup so the server does not rebuild it on every request.

GOAL:
- Write Slugify. It turns a raw course name into a clean, lowercase, hyphen-separated URL slug.

CURRENT VS EXPECTED BEHAVIOR:
- Current: Slugify returns the input string unchanged, leaving uppercase letters, spaces, and punctuation in place.
- Expected: it returns a lowercase string with punctuation removed, spaces and underscores turned into single hyphens, and no leading or trailing hyphens.

LEARN FIRST:
- strings.ToLower and strings.TrimSpace = Go standard helpers to lowercase text and strip spaces at both ends.
    s := strings.ToLower(strings.TrimSpace("  Room 101  "))
    fmt.Println(s) // prints: room 101
- regexp.MustCompile = compiles a regex pattern once at package level so functions can reuse it fast.
    var spaces = regexp.MustCompile(\`\\s+\`)
    fmt.Println(spaces.ReplaceAllString("a   b", "-")) // prints: a-b

BUSINESS LOGIC:
- Keep only lowercase letters, digits, and single hyphens between words. Punctuation and spaces break web links and can cause routing bugs.
- Collapse repeated spaces or underscores into one hyphen. Multiple hyphens make links hard to read and inconsistent.
- Strip leading and trailing hyphens from the final slug. A link ending or starting with "-" looks broken to students.
- If no letters or digits remain after cleaning (like "!!!" or ""), return an empty string.

WHERE TO WORK:
- Edit: solution.go, function Slugify.
- Reference: None. Everything is in this single file.

HOW TO APPROACH THIS:
1. Lowercase the input and trim outer whitespace using the strings package.
2. Compile your regex patterns once at package level so Slugify does not rebuild them on every call.
3. Decide which characters are safe to keep, drop everything else, and turn separators into single hyphens.
4. Check the start and end of the result for leftover hyphens.

EDGE CASES TO WATCH:
- Multiple spaces: "   Clean   Code   " -> "clean-code".
- Underscores and edge hyphens: "---Keep_Coding---" -> "keep-coding".
- Punctuation inside words: "What's New in 2026!?" -> "whats-new-in-2026".
- Only punctuation: "!!!" -> "".
- Empty input: "" -> "".

FINISH CHECKLIST:
- Slugify(text) returns a lowercase hyphenated slug for normal course names (test 1).
- It strips punctuation, collapses spaces and underscores, and trims boundary hyphens (tests 2 and 3).

HINTS:
- Hint 1: Import "regexp" and "strings", and start by lowercasing and trimming outer spaces.
- Hint 2: Compile your regex patterns once at package level with regexp.MustCompile, then call ReplaceAllString inside Slugify.
- Hint 3: Apply the cleanup in stages: normalize case and outer spaces, drop unsafe characters, collapse spaces and underscores to "-", then trim edge hyphens.

---FILE: solution.go---
package main

// Slugify normalizes an input string into a lowercase URL-safe slug.
func Slugify(text string) string {
	// TODO: Lowercase, sanitize, collapse spaces/underscores to hyphens, and strip boundary hyphens.
	return text
}

---TESTS---
Input: Slugify("Hello World")
Expected: "hello-world"
Description: Simple two-word course name becomes a lowercase hyphenated slug

Input: Slugify("What's New in 2026!?")
Expected: "whats-new-in-2026"
Description: Punctuation and question or exclamation marks are removed

Input: []string{Slugify("   Clean   Code   "), Slugify("---Keep_Coding---"), Slugify("!!!"), Slugify("")}
Expected: ["clean-code", "keep-coding", "", ""]
Description: Extra spaces, underscores, boundary hyphens, punctuation-only, and empty input are cleaned

---REFERENCE---
package main

import (
	"regexp"
	"strings"
)

var (
	slugNonAlphanumeric = regexp.MustCompile(\`[^a-z0-9\\s_-]\`)
	slugWhitespace      = regexp.MustCompile(\`[\\s_]+\`)
	slugBoundaryHyphens = regexp.MustCompile(\`^-+|-+$\`)
)

// Slugify normalizes an input string into a lowercase URL-safe slug.
func Slugify(text string) string {
	s := strings.ToLower(strings.TrimSpace(text))
	s = slugNonAlphanumeric.ReplaceAllString(s, "")
	s = slugWhitespace.ReplaceAllString(s, "-")
	s = slugBoundaryHyphens.ReplaceAllString(s, "")
	return s
}
`,
  },
  {
    id: 'go-l1-expiry-guard',
    label: 'Track 1 (Level 1) - Build Bus Pass Expiry Check in Go (Go)',
    track: 1,
    level: 1,
    type: 'Build Logic',
    language: 'Go',
    raw: `---METADATA---
track: 1
level: 1
type: Build Logic
topic: Authentication
title: Build Bus Pass Expiry Check in Go
summary: Check if a bus rider's digital pass has expired using Go int64 timestamps, and reject zero or negative expiry values.
editableLanguage: go
editableFiles: solution.go

---TASK---
ACTION:
BUILD

REAL-LIFE STORY:
- A city bus app checks a rider's digital pass when they scan onto a bus.
- If an old or broken pass still scans as valid, riders can ride with expired tickets or fake screenshots.
- digital pass = a temporary ticket stored on the rider's phone after they pay.
- timestamp = a number that marks a point in time, stored here as Unix time (whole seconds since January 1, 1970).

GOAL:
- Write IsTokenExpired. It answers one question: has this bus pass expired or arrived with a broken timestamp?

CURRENT VS EXPECTED BEHAVIOR:
- Current: IsTokenExpired always returns false, so expired or broken passes are treated as valid.
- Expected: it returns true when tokenExpSec is zero or negative, or when the current time has reached or passed tokenExpSec. It returns false only when tokenExpSec is strictly in the future.

LEARN FIRST:
- Guard clause = an early return at the top of a function that rejects bad input before doing other work.
    func isDiscountValid(percent int64) bool {
        if percent <= 0 {
            return false
        }
        return percent <= 50
    }
    fmt.Println(isDiscountValid(0), isDiscountValid(20)) // prints: false true
- int64 = a 64-bit whole number type in Go, used for Unix timestamps so dates past 2038 still fit.
    var openAt int64 = 1700000000
    var now int64 = 1700000100
    fmt.Println(now >= openAt) // prints: true

BUSINESS LOGIC:
- An expiry of 0 or less means the pass data is missing or corrupt. Treat it as expired so a broken pass never lets someone board.
- A pass that expires at the exact current second is already expired. The scanner should cut off access right on the boundary.
- Only a pass with an expiry strictly after the current second is valid.

WHERE TO WORK:
- Edit: solution.go, function IsTokenExpired.
- Reference: None. Everything is in this single file.

HOW TO APPROACH THIS:
1. First ask: is tokenExpSec a valid positive number? Handle broken input before comparing times.
2. Next compare tokenExpSec against currentTimestampSec, keeping the exact-equal boundary in mind.
3. Return true for expired or invalid passes, and false otherwise.

EDGE CASES TO WATCH:
- tokenExpSec is 0 or negative -> returns true.
- tokenExpSec equals currentTimestampSec -> returns true.
- tokenExpSec is in the past -> returns true.
- tokenExpSec is strictly greater than currentTimestampSec -> returns false.

FINISH CHECKLIST:
- IsTokenExpired(tokenExpSec, currentTimestampSec) returns true for past, boundary, and non-positive timestamps (tests 1 and 3).
- It returns false when tokenExpSec is strictly in the future (test 2).

HINTS:
- Hint 1: Start with a guard clause at the top of IsTokenExpired to reject zero or negative timestamps.
- Hint 2: Think about the boundary when tokenExpSec equals currentTimestampSec. Should that pass be valid or expired?
- Hint 3: Check non-positive expiry first and return true, then return the comparison between tokenExpSec and currentTimestampSec.

---FILE: solution.go---
package main

// IsTokenExpired checks whether a pass expiry timestamp has passed, arrived, or is invalid.
func IsTokenExpired(tokenExpSec, currentTimestampSec int64) bool {
	// TODO: Reject non-positive timestamps and check if tokenExpSec is at or before currentTimestampSec.
	return false
}

---TESTS---
Input: IsTokenExpired(1700000000, 1700000100)
Expected: true
Description: Expired pass with timestamp in the past returns true

Input: IsTokenExpired(1700000500, 1700000100)
Expected: false
Description: Valid pass with expiry in the future returns false

Input: []bool{IsTokenExpired(1700000100, 1700000100), IsTokenExpired(0, -100), IsTokenExpired(-50, -100)}
Expected: [true, true, true]
Description: Exact boundary, zero expiry, and negative expiry all return true

---REFERENCE---
package main

// IsTokenExpired checks whether a pass expiry timestamp has passed, arrived, or is invalid.
func IsTokenExpired(tokenExpSec, currentTimestampSec int64) bool {
	if tokenExpSec <= 0 {
		return true
	}
	return tokenExpSec <= currentTimestampSec
}
`,
  },

  // ==========================================
  // LEVEL 3 (3 Challenges) - Handlers & State
  // ==========================================
  {
    id: 'go-l3-bearer-auth',
    label: 'Track 1 (Level 3) - Parse Bearer Auth Header in Go (Go)',
    track: 1,
    level: 3,
    type: 'Build Logic',
    language: 'Go',
    raw: `---METADATA---
track: 1
level: 3
type: Build Logic
topic: Auth & Access
title: Parse Bearer Auth Header in Go
summary: Read an HTTP Authorization header in Go, verify the Bearer scheme without case sensitivity, and return the trimmed token or a clear error reason.
editableLanguage: go
editableFiles: solution.go

---TASK---
ACTION:
BUILD

REAL-LIFE STORY:
- A school portal API checks every incoming request for a student login ticket in the Authorization header.
- If the parser mixes up a missing header with a wrong scheme, support logs show the wrong error and debugging takes twice as long.
- Authorization header = the HTTP request text that carries who is calling, usually written as "Bearer <token>".
- Bearer = a standard word meaning "whoever holds this token is allowed in".
- scheme = the word at the start of the header that names the login method, such as "Bearer" or "Basic".

GOAL:
- Write ParseBearerToken.
- It answers one question: does this header hold a valid Bearer token, or which exact error happened?

CURRENT VS EXPECTED BEHAVIOR:
- Current: ParseBearerToken always returns AuthHeaderResult{Valid: false, Error: "missing_header"}.
- Expected: a valid "Bearer <token>" header returns AuthHeaderResult{Valid: true, Token: token}. Missing headers, wrong schemes, and empty tokens each return their own Error string.

LEARN FIRST:
- strings.TrimSpace and strings.EqualFold = TrimSpace removes leading and trailing spaces. EqualFold compares two strings while ignoring upper and lower case.
    package main

    import (
        "fmt"
        "strings"
    )

    func main() {
        s := strings.TrimSpace("  key:123  ")
        fmt.Println(strings.EqualFold(s[:3], "KEY"), s[4:]) // prints: true 123
    }
- panic = a crash that stops the program when Go hits an invalid operation, such as slicing past the end of a string. Check string length before slicing with s[:n].

BUSINESS LOGIC:
- An empty or all-whitespace header returns Error "missing_header". The client sent no credentials, so the API should ask for a login.
- The scheme must be "Bearer" in any letter case, followed by whitespace or end of string. Other schemes like "Basic" or "BearerToken" return Error "invalid_scheme".
- A header with "Bearer" and nothing after it (or only spaces) returns Error "missing_token". Logs need to distinguish an empty token from a wrong scheme.
- Trim extra spaces around the token before returning it. Copy-pasted tokens often have trailing spaces that break token lookup.

WHERE TO WORK:
- Edit: solution.go, function ParseBearerToken.
- Reference: types.go defines AuthHeaderResult. Do not change it.

HOW TO APPROACH THIS:
1. Trim whitespace from headerValue first. If nothing is left, return missing_header.
2. Check whether the trimmed text is long enough to start with "bearer", and compare the prefix with EqualFold.
3. Separate bare "bearer" (no token) from "bearer" followed by a non-space character (wrong scheme).
4. Trim the remaining slice after the prefix and return missing_token if empty, or the valid token if present.

EDGE CASES TO WATCH:
- "" or "   " -> Valid: false, Error: "missing_header".
- "Basic dXNlcjpwYXNz" or "BearerToken" -> Valid: false, Error: "invalid_scheme".
- "Bearer    " or "Bearer" -> Valid: false, Error: "missing_token".
- "  bearer   tok_abc123  " -> Valid: true, Token: "tok_abc123".

FINISH CHECKLIST:
- ParseBearerToken returns Valid true and the trimmed Token for valid headers (tests 1 and 2).
- ParseBearerToken returns "invalid_scheme" for non-Bearer headers (test 3).
- ParseBearerToken returns "missing_header" for blank headers (test 4).
- ParseBearerToken returns "missing_token" when Bearer has no token after it (test 4).

HINTS:
- Hint 1: Call strings.TrimSpace first and handle an empty result before slicing.
- Hint 2: Slicing a string shorter than the scheme length will panic, so check the length before comparing the prefix with EqualFold.
- Hint 3: The shape is: guard empty input, check the scheme prefix and what follows it (nothing, non-space, or space), then trim and validate the token.

---FILE: types.go (readonly)---
package main

type AuthHeaderResult struct {
	Valid bool   \`json:"valid"\`
	Token string \`json:"token"\`
	Error string \`json:"error"\`
}

---FILE: solution.go---
package main

// ParseBearerToken validates an Authorization header and extracts the bearer token.
func ParseBearerToken(headerValue string) AuthHeaderResult {
	// TODO: Parse and validate Bearer scheme
	return AuthHeaderResult{Valid: false, Error: "missing_header"}
}

---TESTS---
Input: ParseBearerToken("Bearer eyJhbGciOiJIUzI1NiJ9")
Expected: {"valid": true, "token": "eyJhbGciOiJIUzI1NiJ9", "error": ""}
Description: Valid Bearer header returns the parsed token

Input: ParseBearerToken("  bearer   tok_school_42  ")
Expected: {"valid": true, "token": "tok_school_42", "error": ""}
Description: Case-insensitive scheme and extra spaces around the token are trimmed

Input: []AuthHeaderResult{ParseBearerToken("Basic dXNlcjpwYXNz"), ParseBearerToken("BearerToken123"), ParseBearerToken("tok")}
Expected: [{"valid": false, "token": "", "error": "invalid_scheme"}, {"valid": false, "token": "", "error": "invalid_scheme"}, {"valid": false, "token": "", "error": "invalid_scheme"}]
Description: Non-Bearer scheme, missing space after Bearer, or short non-Bearer text returns invalid_scheme

Input: []AuthHeaderResult{ParseBearerToken(""), ParseBearerToken("   "), ParseBearerToken("Bearer    "), ParseBearerToken("Bearer")}
Expected: [{"valid": false, "token": "", "error": "missing_header"}, {"valid": false, "token": "", "error": "missing_header"}, {"valid": false, "token": "", "error": "missing_token"}, {"valid": false, "token": "", "error": "missing_token"}]
Description: Blank header returns missing_header and Bearer without a token returns missing_token

---REFERENCE---
package main

import (
	"strings"
	"unicode"
)

// ParseBearerToken validates an Authorization header and extracts the bearer token.
func ParseBearerToken(headerValue string) AuthHeaderResult {
	trimmed := strings.TrimSpace(headerValue)
	if trimmed == "" {
		return AuthHeaderResult{Valid: false, Error: "missing_header"}
	}

	if len(trimmed) < 6 || !strings.EqualFold(trimmed[:6], "bearer") {
		return AuthHeaderResult{Valid: false, Error: "invalid_scheme"}
	}

	if len(trimmed) == 6 {
		return AuthHeaderResult{Valid: false, Error: "missing_token"}
	}

	if !unicode.IsSpace(rune(trimmed[6])) {
		return AuthHeaderResult{Valid: false, Error: "invalid_scheme"}
	}

	token := strings.TrimSpace(trimmed[6:])
	if token == "" {
		return AuthHeaderResult{Valid: false, Error: "missing_token"}
	}

	return AuthHeaderResult{Valid: true, Token: token}
}
`,
  },
  {
    id: 'go-l3-ttl-cache',
    label: 'Track 6 (Level 3) - Build an In-Memory TTL Cache in Go (Go)',
    track: 6,
    level: 3,
    type: 'Build Logic',
    language: 'Go',
    raw: `---METADATA---
track: 6
level: 3
type: Build Logic
topic: Caching
title: Build an In-Memory TTL Cache in Go
summary: Implement Set, Get, and Size on a Go MemoryCache struct with millisecond expiry, lazy deletion on read, and an injected clock.
editableLanguage: go
editableFiles: solution.go

---TASK---
ACTION:
BUILD

REAL-LIFE STORY:
- A bus timetable service caches route arrival times in memory to keep responses fast during rush hour.
- If expired entries stay in the cache, riders see old departure times and miss their bus.
- TTL (time-to-live) = how many milliseconds an entry is allowed to stay fresh before it expires.
- lazy eviction = deleting an expired entry when Get or Size inspects it, instead of running a background goroutine.

GOAL:
- Write Set, Get, and Size on MemoryCache.
- Together they answer: is this key still fresh at nowMs, and how many fresh entries remain?

CURRENT VS EXPECTED BEHAVIOR:
- Current: Set does nothing, Get always returns "", false, and Size always returns 0.
- Expected: Set saves a value with its expiry time. Get returns (value, true) while fresh, or deletes it and returns ("", false) once expired. Size deletes expired items and counts fresh ones.

LEARN FIRST:
- Deleting from a Go map = delete(m, key) removes a key, and it is safe to call inside a for range loop over that map.
    package main

    import "fmt"

    func main() {
        scores := map[string]int{"a": 10, "b": 2}
        for k, v := range scores {
            if v < 5 {
                delete(scores, k)
            }
        }
        fmt.Println(len(scores)) // prints: 1
    }
- Comma-ok lookup = "val, ok := m[key]" tells you if the key was present, even when the stored value is an empty string.

BUSINESS LOGIC:
- An entry set at nowMs with ttlMs expires at nowMs + ttlMs. If ttlMs is 0 or less, delete any existing key and do not store it so stale values are never served.
- At the exact expiry moment (nowMs >= expiresAt), the entry is expired. Serving at the exact boundary creates off-by-one stale reads.
- Delete expired keys during Get and Size so dead keys do not waste memory.
- Overwriting an existing key replaces both its value and its expiry time.

WHERE TO WORK:
- Edit: solution.go, methods Set, Get, and Size on MemoryCache.
- Reference: cacheEntry and NewMemoryCache are in the same file. Keep all exported names and signatures unchanged.

HOW TO APPROACH THIS:
1. In Set, handle non-positive ttlMs by deleting any existing key, otherwise store the value with its expiry timestamp.
2. In Get, use comma-ok to check if the key exists, then compare nowMs against expiresAt. Delete and return "", false if expired.
3. In Size, range over c.store, delete expired keys, and count the fresh ones.

EDGE CASES TO WATCH:
- Key read before expiry (nowMs < expiresAt) -> returns (value, true).
- Key read at exact boundary (nowMs == expiresAt) -> returns ("", false) and deletes the entry.
- Non-existent key -> returns ("", false).
- Overwriting a key -> refreshes both value and expiresAt.
- ttlMs <= 0 -> deletes any prior entry and Get returns ("", false).

FINISH CHECKLIST:
- Set and Get return fresh entries and reject expired ones, including at the exact boundary (tests 1 and 2).
- Missing keys return false and overwrites refresh the TTL (test 3).
- Size counts only fresh entries and removes expired ones (test 4).
- Non-positive ttlMs never leaves stale data behind (test 4 and 5).
- Storing an empty string with a positive TTL still returns true (test 5).

HINTS:
- Hint 1: Guard against a nil map before reading or writing, and handle non-positive TTLs by removing any old entry.
- Hint 2: In Get, check whether the key exists first, then compare nowMs to its expiry time and delete it if expired.
- Hint 3: In Size, range over the map, delete any entry whose expiry time has been reached at nowMs, and count the rest.

---FILE: solution.go---
package main

type cacheEntry struct {
	value     string
	expiresAt int64
}

type MemoryCache struct {
	store map[string]cacheEntry
}

func NewMemoryCache() *MemoryCache {
	return &MemoryCache{
		store: make(map[string]cacheEntry),
	}
}

func (c *MemoryCache) Set(key, value string, ttlMs, nowMs int64) {
	// TODO: store value with expiration
}

func (c *MemoryCache) Get(key string, nowMs int64) (string, bool) {
	// TODO: return value if unexpired, or empty string and false if expired
	return "", false
}

func (c *MemoryCache) Size(nowMs int64) int {
	// TODO: return count of currently valid entries
	return 0
}

---TESTS---
Input: func() any { c := NewMemoryCache(); c.Set("route:42", "3m", 1000, 100); val, ok := c.Get("route:42", 500); return []any{val, ok} }()
Expected: ["3m", true]
Description: Retrieving a key before TTL expiration returns the stored value and true

Input: func() any { c := NewMemoryCache(); c.Set("route:42", "3m", 1000, 100); v1, ok1 := c.Get("route:42", 1100); v2, ok2 := c.Get("route:42", 1200); return []any{v1, ok1, v2, ok2} }()
Expected: ["", false, "", false]
Description: Key is expired at the exact boundary (nowMs == expiresAt) and after expiry

Input: func() any { c := NewMemoryCache(); c.Set("a", "old", 500, 0); c.Set("a", "new", 500, 400); vMiss, okMiss := c.Get("missing", 450); vHit, okHit := c.Get("a", 600); return []any{vMiss, okMiss, vHit, okHit} }()
Expected: ["", false, "new", true]
Description: Missing keys return empty string and false, and overwriting refreshes the TTL

Input: func() any { c := NewMemoryCache(); c.Set("a", "1", 500, 0); c.Set("b", "2", 2000, 0); c.Set("c", "3", 0, 100); s := c.Size(1000); _, okA := c.Get("a", 500); _, okC := c.Get("c", 100); return []any{s, okA, okC} }()
Expected: [1, false, false]
Description: Size counts only non-expired entries, removes expired ones, and zero TTL expires immediately

Input: func() any { c := NewMemoryCache(); c.Set("empty", "", 1000, 0); c.Set("neg", "old", 500, 0); c.Set("neg", "new", -50, 100); vEmpty, okEmpty := c.Get("empty", 500); vNeg, okNeg := c.Get("neg", 100); return []any{vEmpty, okEmpty, vNeg, okNeg} }()
Expected: ["", true, "", false]
Description: Empty string values still return true while fresh, and negative TTL expires immediately

---REFERENCE---
package main

type cacheEntry struct {
	value     string
	expiresAt int64
}

type MemoryCache struct {
	store map[string]cacheEntry
}

func NewMemoryCache() *MemoryCache {
	return &MemoryCache{
		store: make(map[string]cacheEntry),
	}
}

func (c *MemoryCache) Set(key, value string, ttlMs, nowMs int64) {
	if c.store == nil {
		c.store = make(map[string]cacheEntry)
	}
	if ttlMs <= 0 {
		delete(c.store, key)
		return
	}
	c.store[key] = cacheEntry{
		value:     value,
		expiresAt: nowMs + ttlMs,
	}
}

func (c *MemoryCache) Get(key string, nowMs int64) (string, bool) {
	if c.store == nil {
		return "", false
	}
	entry, exists := c.store[key]
	if !exists {
		return "", false
	}
	if nowMs >= entry.expiresAt {
		delete(c.store, key)
		return "", false
	}
	return entry.value, true
}

func (c *MemoryCache) Size(nowMs int64) int {
	if c.store == nil {
		return 0
	}
	count := 0
	for k, entry := range c.store {
		if nowMs < entry.expiresAt {
			count++
		} else {
			delete(c.store, k)
		}
	}
	return count
}
`,
  },
  {
    id: 'go-l3-pagination-bounds',
    label: 'Track 6 (Level 3) - Clamp Clinic Booking Pagination in Go (Go)',
    track: 6,
    level: 3,
    type: 'Build Logic',
    language: 'Go',
    raw: `---METADATA---
track: 6
level: 3
type: Build Logic
topic: CRUD & Querying
title: Clamp Clinic Booking Pagination in Go
summary: Clamp page and limit integers for a clinic appointment list so bad requests cannot ask the database for huge slices or negative pages.
editableLanguage: go
editableFiles: solution.go

---TASK---
ACTION:
BUILD

REAL-LIFE STORY:
- A clinic desk app pages through today's patient appointments.
- If a buggy tablet app sends page -2 or limit 5000, the database query fails on a negative offset or loads thousands of rows at once. That stalls the desk app.
- pagination = splitting a long list of rows into fixed-size pages.
- offset = how many rows to skip before the current page starts.

GOAL:
- Write ParsePagination. It clamps page and limit into safe bounds and returns a PaginationParams struct with the right offset.

CURRENT VS EXPECTED BEHAVIOR:
- Current: ParsePagination ignores its arguments and always returns page 1, limit 20, offset 0.
- Expected: Non-positive page becomes 1, non-positive limit defaults to 20, limit above 100 clamps to 100, and offset matches the safe page and limit.

LEARN FIRST:
- Struct JSON tags = tags like \`json:"page"\` tell Go's JSON encoder what field name to use when sending a struct over HTTP.
    type Ticket struct {
        Number int \`json:"number"\`
    }
    b, _ := json.Marshal(Ticket{Number: 7})
    fmt.Println(string(b)) // prints: {"number":7}
- Integer bounds check = simple if checks keep an int inside a safe range without needing extra imports.
    score := 15
    if score < 0 {
        score = 0
    } else if score > 10 {
        score = 10
    }
    fmt.Println(score) // prints: 10

BUSINESS LOGIC:
- Any page less than 1 becomes 1. A clinic schedule cannot start before the first patient.
- Any limit of 0 or less defaults to 20. Callers often pass 0 when the user did not pick a page size.
- Any limit greater than 100 clamps to 100. That protects the database from one request pulling the whole week's records.
- Offset equals the number of rows on all earlier pages. Page 1 has offset 0.
- This function assumes (page - 1) * limit fits in a Go int. Huge page numbers that overflow int are out of scope here.

WHERE TO WORK:
- Edit: solution.go, function ParsePagination.
- Keep PaginationParams and its JSON tags unchanged.

HOW TO APPROACH THIS:
1. Copy page into a working variable and enforce the lower bound of 1.
2. Copy limit into a working variable, apply the default for non-positive values, and cap it at 100.
3. Calculate offset using the safe page and safe limit.
4. Return a PaginationParams struct with all three fields set.

EDGE CASES TO WATCH:
- ParsePagination(2, 25) -> page 2, limit 25, offset 25.
- ParsePagination(-1, 500) -> page 1, limit 100, offset 0.
- ParsePagination(0, 0) -> page 1, limit 20, offset 0.
- ParsePagination(4, 100) -> page 4, limit 100, offset 300.
- Huge page numbers that overflow int offset are not capped here and are out of scope.

FINISH CHECKLIST:
- ParsePagination(page, limit) returns PaginationParams with safe Page, Limit, and Offset (tests 1 to 5).
- Non-positive inputs and oversized limits are handled without changing the struct tags (tests 2 to 5).

HINTS:
- Hint 1: Check page first: only values below 1 need to change.
- Hint 2: Check limit in two branches: 0 or below goes to 20, and above 100 goes to 100.
- Hint 3: Compute offset last from the clamped values, then return the PaginationParams struct.

---FILE: solution.go---
package main

type PaginationParams struct {
	Page   int \`json:"page"\`
	Limit  int \`json:"limit"\`
	Offset int \`json:"offset"\`
}

// ParsePagination clamps page and limit to safe boundaries and computes SQL offset.
func ParsePagination(page, limit int) PaginationParams {
	// TODO: Clamp page and limit, and compute SQL offset
	return PaginationParams{Page: 1, Limit: 20, Offset: 0}
}

---TESTS---
Input: ParsePagination(2, 25)
Expected: {"page": 2, "limit": 25, "offset": 25}
Description: Page 2 with limit 25 produces offset 25

Input: ParsePagination(-1, 500)
Expected: {"page": 1, "limit": 100, "offset": 0}
Description: Negative page clamps to 1 and limit over 100 clamps to 100

Input: ParsePagination(0, 0)
Expected: {"page": 1, "limit": 20, "offset": 0}
Description: Non-positive inputs fall back to default page 1 and limit 20

Input: ParsePagination(4, 100)
Expected: {"page": 4, "limit": 100, "offset": 300}
Description: Exact max limit 100 is allowed and computes offset 300

Input: ParsePagination(3, -10)
Expected: {"page": 3, "limit": 20, "offset": 40}
Description: Negative limit falls back to default 20 and computes offset 40

---REFERENCE---
package main

type PaginationParams struct {
	Page   int \`json:"page"\`
	Limit  int \`json:"limit"\`
	Offset int \`json:"offset"\`
}

// ParsePagination clamps page and limit to safe boundaries and computes SQL offset.
func ParsePagination(page, limit int) PaginationParams {
	safePage := page
	if safePage < 1 {
		safePage = 1
	}

	safeLimit := limit
	if safeLimit <= 0 {
		safeLimit = 20
	} else if safeLimit > 100 {
		safeLimit = 100
	}

	offset := (safePage - 1) * safeLimit

	return PaginationParams{
		Page:   safePage,
		Limit:  safeLimit,
		Offset: offset,
	}
}
`,
  },

  // ==========================================
  // LEVEL 4 (3 Challenges) - State & Security
  // ==========================================
  {
    id: 'go-l4-timing-safe-compare',
    label: 'Track 7 (Level 4) - Compare API Keys Safely in Go (Go)',
    track: 7,
    level: 4,
    type: 'Build Logic',
    language: 'Go',
    raw: `---METADATA---
track: 7
level: 4
type: Build Logic
topic: Security
title: Compare API Keys Safely in Go
summary: Check parcel locker API keys in Go using constant-time byte comparison so response times cannot leak secret prefixes.
editableLanguage: go
editableFiles: solution.go

---TASK---
ACTION:
BUILD

REAL-LIFE STORY:
- A parcel locker service lets couriers open locker banks using a secret API key.
- Standard "==" stops at the first byte that differs. Attackers can send many requests and measure tiny response-time differences to guess the key byte by byte.
- timing attack = guessing a secret by measuring how long a comparison takes to fail.
- constant-time comparison = checking every byte in the same amount of work so an early mismatch looks the same as a late one.

GOAL:
- Write TimingSafeEqual using Go's standard crypto/subtle package so two tokens are compared in constant time.

CURRENT VS EXPECTED BEHAVIOR:
- Current: TimingSafeEqual always returns false, blocking every courier request.
- Expected: TimingSafeEqual returns true only when both strings have the exact same bytes, using crypto/subtle.ConstantTimeCompare. Unit tests only check boolean results and edge cases, because tests cannot reliably measure nanosecond timing. Using crypto/subtle.ConstantTimeCompare is required by the rules and checked by review.

LEARN FIRST:
- crypto/subtle.ConstantTimeCompare = Go's standard library function that compares two byte slices in constant time and returns 1 if equal, or 0 if not.
    a := []byte("abc")
    b := []byte("abc")
    c := []byte("axc")
    fmt.Println(subtle.ConstantTimeCompare(a, b) == 1, subtle.ConstantTimeCompare(a, c) == 1) // prints: true false
- Byte slice conversion = []byte(s) turns a Go string into a slice of bytes so crypto/subtle can inspect it.
    raw := []byte("hi")
    fmt.Println(len(raw)) // prints: 2

BUSINESS LOGIC:
- Use Go's standard crypto/subtle.ConstantTimeCompare instead of writing a custom loop or using "==". Standard crypto helpers are tested against compiler tricks that might optimize away a hand-rolled loop.
- ConstantTimeCompare returns 1 for equal slices and 0 for any difference or length mismatch.
- Two empty strings "" and "" are equal and return true.
- VerifyToken delegates directly to TimingSafeEqual so all token checks use the same safe path.

WHERE TO WORK:
- Edit: solution.go, function TimingSafeEqual (and keep VerifyToken working).
- Keep both function names and signatures unchanged.

HOW TO APPROACH THIS:
1. Import crypto/subtle in solution.go.
2. Convert both input strings into byte slices.
3. Pass both byte slices to subtle.ConstantTimeCompare and check whether the result equals 1.

EDGE CASES TO WATCH:
- Identical tokens -> true.
- Same length, differ at the last character -> false.
- Different lengths, such as "test_secret" vs "test_secret_longer" -> false.
- Empty strings "" and "" -> true.

FINISH CHECKLIST:
- TimingSafeEqual(a, b) returns true for identical or empty strings and false for any mismatch (tests 1 to 5).
- VerifyToken(expectedToken, providedToken) uses TimingSafeEqual to accept valid tokens and reject wrong ones (test 4).

HINTS:
- Hint 1: Go's standard library already provides constant-time comparison in the crypto/subtle package.
- Hint 2: subtle.ConstantTimeCompare expects []byte arguments, not string arguments.
- Hint 3: The order is: convert both strings to byte slices, compare them with the standard constant-time helper, and turn its integer result into a bool.

---FILE: solution.go---
package main

// TimingSafeEqual compares two strings in constant time.
func TimingSafeEqual(a, b string) bool {
	// TODO: Compare both tokens in constant time using crypto/subtle
	return false
}

// VerifyToken checks whether providedToken matches expectedToken.
func VerifyToken(expectedToken, providedToken string) bool {
	return TimingSafeEqual(expectedToken, providedToken)
}

---TESTS---
Input: TimingSafeEqual("test_secret_123", "test_secret_123")
Expected: true
Description: Identical tokens return true

Input: TimingSafeEqual("test_secret_123", "test_secret_999")
Expected: false
Description: Tokens differing at the end return false

Input: TimingSafeEqual("test_secret", "test_secret_longer")
Expected: false
Description: Tokens of different lengths return false

Input: []any{TimingSafeEqual("", ""), VerifyToken("test_secret_123", "test_secret_123"), VerifyToken("test_secret_123", "wrong")}
Expected: [true, true, false]
Description: Empty strings match and VerifyToken accepts matching tokens while rejecting wrong ones

Input: []any{TimingSafeEqual("Xest_secret_123", "test_secret_123"), TimingSafeEqual("caf\\u00e9", "caf\\u00e9"), TimingSafeEqual("caf\\u00e9", "cafe\\u0301")}
Expected: [false, true, false]
Description: Tokens differing at the first byte or in UTF-8 byte sequence return false while matching UTF-8 strings return true

---REFERENCE---
package main

import "crypto/subtle"

// TimingSafeEqual compares two strings in constant time.
func TimingSafeEqual(a, b string) bool {
	return subtle.ConstantTimeCompare([]byte(a), []byte(b)) == 1
}

// VerifyToken checks whether providedToken matches expectedToken.
func VerifyToken(expectedToken, providedToken string) bool {
	return TimingSafeEqual(expectedToken, providedToken)
}
`,
  },
  {
    id: 'go-l4-token-bucket',
    label: 'Track 7 (Level 4) - Fix Map API Token Bucket in Go (Go)',
    track: 7,
    level: 4,
    type: 'Fix Bug',
    language: 'Go',
    raw: `---METADATA---
track: 7
level: 4
type: Fix Bug
topic: Operations
title: Fix Map API Token Bucket in Go
summary: Fix two bugs in a Go token bucket rate limiter so idle driver apps cannot exceed max capacity and backward clock skew never drains tokens.
editableLanguage: go
editableFiles: solution.go

---TASK---
ACTION:
FIX BUG

REAL-LIFE STORY:
- A ride-share dispatch server limits how many map route lookups each driver app can make per second.
- Right now, two bugs break the limiter in production. Idle drivers build up more tokens than MaxCapacity and flood the map API in one giant burst. When two servers have slightly different clocks, an older timestamp subtracts tokens instead of being ignored.
- token bucket = a counter of available request permits that refills over time up to a cap.
- clock skew = two servers disagreeing by a second or two about the current time.

GOAL:
- Fix TokenBucket.Consume so refilling respects MaxCapacity and ignores timestamps that are not newer than LastRefillSec.

CURRENT VS EXPECTED BEHAVIOR:
- Current: Consume refills even when nowSec is older than LastRefillSec (draining tokens), and never caps Tokens at MaxCapacity.
- Expected: Consume only refills when nowSec > LastRefillSec, caps Tokens at MaxCapacity, and returns Allowed: true only when Tokens >= tokensRequested.

LEARN FIRST:
- Monotonic time guard = checking "if nowSec <= lastRefillSec" before computing elapsed time so backward clocks never produce a negative duration.
    last := int64(100)
    now := int64(98)
    if now > last {
        fmt.Println("refill", now-last)
    } else {
        fmt.Println("skip")
    }
    // prints: skip
- Clamping with math.Min = keeping a float64 at or below a ceiling.
    capped := math.Min(10.0, 14.5)
    fmt.Println(capped) // prints: 10

BUSINESS LOGIC:
- Only refill when nowSec is strictly greater than LastRefillSec. If nowSec <= LastRefillSec, leave Tokens and LastRefillSec unchanged.
- Cap Tokens at MaxCapacity after adding tokens for the elapsed seconds. An idle driver must not save up an unlimited burst.
- If tokensRequested is 0 or negative, reject it with Allowed: false without changing Tokens.
- Only subtract tokensRequested when Tokens >= tokensRequested, and floor RemainingTokens in the returned RateLimitResult.

WHERE TO WORK:
- Edit: solution.go, method Consume on *TokenBucket.
- Reference: types.go has RateLimitResult. Do not change it.

HOW TO APPROACH THIS:
1. Read Consume and trace what happens when nowSec is smaller than LastRefillSec.
2. Guard the refill block so it only runs when time moved forward, and clamp Tokens to MaxCapacity.
3. Check that non-positive requests are rejected safely before deducting tokens.

EDGE CASES TO WATCH:
- Normal consume within capacity -> Allowed: true, RemainingTokens decreases.
- Over-capacity request -> Allowed: false, Tokens unchanged.
- Idle refill past MaxCapacity -> capped at MaxCapacity.
- Backward timestamp (nowSec < LastRefillSec) -> Tokens not drained, LastRefillSec not rewound.
- Zero or negative tokensRequested -> Allowed: false.

FINISH CHECKLIST:
- TokenBucket.Consume enforces MaxCapacity and monotonic refill time (tests 1 to 4).
- All structs marshal cleanly to JSON with the expected field values (tests 1 to 4).

HINTS:
- Hint 1: Look at the elapsed calculation in Consume. What happens if nowSec is 5 and LastRefillSec is 10?
- Hint 2: After adding the new tokens, which standard math function keeps the total at or below MaxCapacity?
- Hint 3: The order is: guard refill so it only runs when time moves forward, clamp Tokens to MaxCapacity, then keep the non-positive check and capacity check.

---FILE: types.go (readonly)---
package main

// RateLimitResult reports whether a request was permitted and how many whole tokens remain.
type RateLimitResult struct {
	Allowed         bool    \`json:"allowed"\`
	RemainingTokens float64 \`json:"remainingTokens"\`
}

---FILE: solution.go---
package main

import "math"

// TokenBucket tracks refillable request capacity over time.
type TokenBucket struct {
	MaxCapacity      float64
	RefillRatePerSec float64
	Tokens           float64
	LastRefillSec    int64
}

// NewTokenBucket creates a full TokenBucket starting at initialTimeSec.
func NewTokenBucket(maxCapacity, refillRatePerSec float64, initialTimeSec int64) *TokenBucket {
	return &TokenBucket{
		MaxCapacity:      maxCapacity,
		RefillRatePerSec: refillRatePerSec,
		Tokens:           maxCapacity,
		LastRefillSec:    initialTimeSec,
	}
}

// Consume refills tokens for nowSec and deducts tokensRequested if enough capacity exists.
func (tb *TokenBucket) Consume(tokensRequested float64, nowSec int64) RateLimitResult {
	elapsed := float64(nowSec - tb.LastRefillSec)
	tb.Tokens += elapsed * tb.RefillRatePerSec
	tb.LastRefillSec = nowSec

	if tokensRequested <= 0 {
		return RateLimitResult{
			Allowed:         false,
			RemainingTokens: math.Floor(tb.Tokens),
		}
	}

	if tb.Tokens >= tokensRequested {
		tb.Tokens -= tokensRequested
		return RateLimitResult{
			Allowed:         true,
			RemainingTokens: math.Floor(tb.Tokens),
		}
	}

	return RateLimitResult{
		Allowed:         false,
		RemainingTokens: math.Floor(tb.Tokens),
	}
}

---TESTS---
Input: func() any { b := NewTokenBucket(10, 2, 0); return b.Consume(5, 0) }()
Expected: {"allowed": true, "remainingTokens": 5}
Description: Consuming tokens within capacity succeeds and decrements count

Input: func() any { b := NewTokenBucket(10, 2, 0); b.Consume(8, 0); return b.Consume(5, 0) }()
Expected: {"allowed": false, "remainingTokens": 2}
Description: Consuming more tokens than remaining capacity is rejected without draining tokens

Input: func() any { b := NewTokenBucket(10, 2, 0); b.Consume(10, 0); return []any{b.Consume(3, 2), b.Consume(1, 100)} }()
Expected: [{"allowed": true, "remainingTokens": 1}, {"allowed": true, "remainingTokens": 9}]
Description: Tokens refill over elapsed time and are capped at MaxCapacity after idle time

Input: func() any { b := NewTokenBucket(10, 2, 10); b.Consume(4, 10); return []any{b.Consume(2, 5), b.Consume(0, 10)} }()
Expected: [{"allowed": true, "remainingTokens": 4}, {"allowed": false, "remainingTokens": 4}]
Description: Backward timestamp does not drain tokens and zero tokensRequested is rejected

---REFERENCE---
package main

import "math"

// TokenBucket tracks refillable request capacity over time.
type TokenBucket struct {
	MaxCapacity      float64
	RefillRatePerSec float64
	Tokens           float64
	LastRefillSec    int64
}

// NewTokenBucket creates a full TokenBucket starting at initialTimeSec.
func NewTokenBucket(maxCapacity, refillRatePerSec float64, initialTimeSec int64) *TokenBucket {
	return &TokenBucket{
		MaxCapacity:      maxCapacity,
		RefillRatePerSec: refillRatePerSec,
		Tokens:           maxCapacity,
		LastRefillSec:    initialTimeSec,
	}
}

func (tb *TokenBucket) refill(nowSec int64) {
	if nowSec <= tb.LastRefillSec {
		return
	}
	elapsed := float64(nowSec - tb.LastRefillSec)
	added := elapsed * tb.RefillRatePerSec
	tb.Tokens = math.Min(tb.MaxCapacity, tb.Tokens+added)
	tb.LastRefillSec = nowSec
}

// Consume refills tokens for nowSec and deducts tokensRequested if enough capacity exists.
func (tb *TokenBucket) Consume(tokensRequested float64, nowSec int64) RateLimitResult {
	tb.refill(nowSec)

	if tokensRequested <= 0 {
		return RateLimitResult{
			Allowed:         false,
			RemainingTokens: math.Floor(tb.Tokens),
		}
	}

	if tb.Tokens >= tokensRequested {
		tb.Tokens -= tokensRequested
		return RateLimitResult{
			Allowed:         true,
			RemainingTokens: math.Floor(tb.Tokens),
		}
	}

	return RateLimitResult{
		Allowed:         false,
		RemainingTokens: math.Floor(tb.Tokens),
	}
}
`,
  },
  {
    id: 'go-l4-retry-backoff',
    label: 'Track 8 (Level 4) - Retry Payment Webhooks with Backoff (Go)',
    track: 8,
    level: 4,
    type: 'Build Logic',
    language: 'Go',
    raw: `---METADATA---
track: 8
level: 4
type: Build Logic
topic: Background Jobs
title: Retry Payment Webhooks with Backoff
summary: Build exponential backoff delay calculation in Go so failed school fee webhook calls wait longer after each try, cap at a ceiling, and stop after max retries.
editableLanguage: go
editableFiles: solution.go

---TASK---
ACTION:
BUILD

REAL-LIFE STORY:
- A school fee portal posts paid receipt webhooks to an accounting service.
- When the accounting service restarts for a few seconds, retrying right away hammers the server, while waiting forever delays receipts.
- webhook = an automatic HTTP call that sends an event, like a paid receipt, to another service.
- exponential backoff = multiplying the wait time after each failed try up to a ceiling.
- MaxInterval = the longest wait allowed between tries so a receipt is never delayed for hours.

GOAL:
- Write CalculateBackoff. It answers one question: should the portal retry this failed webhook, and how long should it wait before the next try?

CURRENT VS EXPECTED BEHAVIOR:
- Current: CalculateBackoff always returns ShouldRetry: false with zero delay, so failed webhooks never retry.
- Expected: CalculateBackoff multiplies InitialInterval by Multiplier for each past attempt, clamps the wait at MaxInterval, and returns ShouldRetry: false once MaxRetries is reached.

LEARN FIRST:
- time.Duration arithmetic = time.Duration is an integer count of nanoseconds, so convert it to float64 before multiplying by a decimal, then convert back.
    d := 100 * time.Millisecond
    next := time.Duration(float64(d) * 1.5)
    fmt.Println(next) // prints: 150ms
- Clamping a duration = capping a computed wait at a ceiling so repeated multiplication never grows too large.
    wait := 1600 * time.Millisecond
    maxWait := 1000 * time.Millisecond
    if wait > maxWait {
        wait = maxWait
    }
    fmt.Println(wait) // prints: 1s

BUSINESS LOGIC:
- attempt is 0-indexed for retries: attempt 0 is the first retry after the initial failure and waits InitialInterval.
- If attempt is negative or has reached cfg.MaxRetries, stop retrying and return ShouldRetry: false, NextDelay: 0, and Attempt: attempt. A job that used all its tries must stop rather than loop forever.
- For valid attempts, grow InitialInterval by Multiplier once per attempt, then cap the result at cfg.MaxInterval. Capping keeps a long outage from stretching retries into hours.
- Return ShouldRetry: true, the capped NextDelay, and Attempt: attempt + 1 so the caller knows which attempt index to pass next.

WHERE TO WORK:
- Edit: solution.go, function CalculateBackoff.
- Reference: types.go defines BackoffConfig, RetryDecision, and the ms test helper. Do not change it.

HOW TO APPROACH THIS:
1. Check the stop condition first: has attempt reached MaxRetries or is it negative?
2. Convert InitialInterval to float64 so you can multiply by Multiplier for each past attempt.
3. Convert the result back to time.Duration and cap it at MaxInterval.
4. Return RetryDecision with ShouldRetry: true and the next attempt index.

EDGE CASES TO WATCH:
- attempt 0 -> ShouldRetry: true, NextDelay: InitialInterval, Attempt: 1.
- attempt 2 with Multiplier 2.0 and InitialInterval 100ms -> NextDelay: 400ms, Attempt: 3.
- Grown delay larger than MaxInterval -> clamped to MaxInterval.
- attempt equals MaxRetries -> ShouldRetry: false, NextDelay: 0, Attempt: attempt.
- Negative attempt -> ShouldRetry: false, NextDelay: 0, Attempt: attempt.

FINISH CHECKLIST:
- CalculateBackoff(cfg, attempt) computes clamped exponential delays and increments Attempt (tests 1 to 3).
- Reaching MaxRetries or passing a negative attempt stops retries cleanly (test 4).

HINTS:
- Hint 1: Handle attempt < 0 or attempt >= cfg.MaxRetries at the top before doing any math.
- Hint 2: Start with float64(cfg.InitialInterval) and multiply by cfg.Multiplier in a loop that runs attempt times.
- Hint 3: Convert the grown float64 back to time.Duration, cap it at cfg.MaxInterval if needed, and return Attempt: attempt + 1.

---FILE: types.go (readonly)---
package main

import "time"

// BackoffConfig configures exponential backoff delays and retry limits.
type BackoffConfig struct {
	InitialInterval time.Duration \`json:"initialInterval"\`
	MaxInterval     time.Duration \`json:"maxInterval"\`
	Multiplier      float64       \`json:"multiplier"\`
	MaxRetries      int           \`json:"maxRetries"\`
}

// RetryDecision describes whether another attempt should run and how long to wait.
type RetryDecision struct {
	ShouldRetry bool          \`json:"shouldRetry"\`
	NextDelay   time.Duration \`json:"nextDelay"\`
	Attempt     int           \`json:"attempt"\`
}

// ms converts milliseconds to time.Duration for tests.
func ms(n int) time.Duration {
	return time.Duration(n) * time.Millisecond
}

---FILE: solution.go---
package main

import "time"

// CalculateBackoff computes the next retry decision for the given attempt index.
func CalculateBackoff(cfg BackoffConfig, attempt int) RetryDecision {
	// TODO: Check MaxRetries, calculate exponential delay, clamp to MaxInterval, and return RetryDecision
	return RetryDecision{ShouldRetry: false, NextDelay: time.Duration(0), Attempt: attempt}
}

---TESTS---
Input: CalculateBackoff(BackoffConfig{InitialInterval: ms(100), MaxInterval: ms(1000), Multiplier: 2.0, MaxRetries: 3}, 0)
Expected: {"shouldRetry": true, "nextDelay": 100000000, "attempt": 1}
Description: Attempt 0 returns InitialInterval and increments attempt count to 1

Input: CalculateBackoff(BackoffConfig{InitialInterval: ms(100), MaxInterval: ms(1000), Multiplier: 2.0, MaxRetries: 3}, 2)
Expected: {"shouldRetry": true, "nextDelay": 400000000, "attempt": 3}
Description: Attempt 2 multiplies InitialInterval twice and increments attempt count to 3

Input: CalculateBackoff(BackoffConfig{InitialInterval: ms(500), MaxInterval: ms(1000), Multiplier: 3.0, MaxRetries: 5}, 2)
Expected: {"shouldRetry": true, "nextDelay": 1000000000, "attempt": 3}
Description: Multiplied interval exceeding MaxInterval is clamped to 1000ms

Input: []any{CalculateBackoff(BackoffConfig{InitialInterval: ms(100), MaxInterval: ms(1000), Multiplier: 2.0, MaxRetries: 3}, 3), CalculateBackoff(BackoffConfig{InitialInterval: ms(100), MaxInterval: ms(1000), Multiplier: 2.0, MaxRetries: 3}, -1)}
Expected: [{"shouldRetry": false, "nextDelay": 0, "attempt": 3}, {"shouldRetry": false, "nextDelay": 0, "attempt": -1}]
Description: Matching MaxRetries or negative attempt rejects further retries with zero delay

---REFERENCE---
package main

import "time"

// CalculateBackoff computes the next retry decision for the given attempt index.
func CalculateBackoff(cfg BackoffConfig, attempt int) RetryDecision {
	if attempt < 0 || attempt >= cfg.MaxRetries {
		return RetryDecision{
			ShouldRetry: false,
			NextDelay:   0,
			Attempt:     attempt,
		}
	}

	delay := float64(cfg.InitialInterval)
	for i := 0; i < attempt; i++ {
		delay *= cfg.Multiplier
	}

	duration := time.Duration(delay)
	if duration > cfg.MaxInterval {
		duration = cfg.MaxInterval
	}

	return RetryDecision{
		ShouldRetry: true,
		NextDelay:   duration,
		Attempt:     attempt + 1,
	}
}
`,
  },

  // ==========================================
  // LEVEL 6 (2 Challenges) - Multi-Task & Multi-File
  // ==========================================
  {
    id: 'go-l6-rbac-route-guard',
    label: 'Track 1 (Level 6) - Fix Role Hierarchy and Route Guard in Go (Go)',
    track: 1,
    level: 6,
    type: 'Fix Bug',
    language: 'Go',
    raw: `---METADATA---
track: 1
level: 6
type: Fix Bug
topic: Authorization
title: Fix Role Hierarchy and Route Guard in Go
summary: A clinic portal blocks doctors from viewing notes and lets anyone edit records if they claim ownership. Fix the Go role resolver and route guard.
editableLanguage: go
editableFiles: route_guard.go

---TASK---
ACTION:
FIX BUG

REAL-LIFE STORY:
- A clinic portal uses roles so receptionists (\`viewer\`), nurses (\`editor\`), and clinic directors (\`admin\`) see only what they should.
- Right now, clinic directors cannot even read patient notes because inherited permissions are missing.
- Worse, a nurse who created a note can bypass restrictions even on locked routes where the owner rule is turned off.
- RBAC = role-based access control. Permissions come from the roles attached to a user.
- permission = one allowed action, such as \`read\`, \`write\`, \`delete\`, or \`publish\`.
- route = one endpoint or action in the portal, such as "view note" or "publish schedule".
- role hierarchy = higher roles inherit every permission from lower roles (\`admin\` inherits \`editor\`, \`editor\` inherits \`viewer\`).
- owner rule = a policy flag (\`AllowOwner\`) that lets a record's creator access it without the required role permission.

OBJECTIVE & ARCHITECTURAL CONTEXT:
- Fix \`ResolveUserPermissions\` and \`EvaluateRouteAccess\` in \`route_guard.go\`.
- The question \`EvaluateRouteAccess\` answers: is this user allowed on this route under this policy, and if not, why?

CURRENT VS EXPECTED BEHAVIOR:
- Current: \`ResolveUserPermissions\` only reads direct permissions on each role and ignores \`Inherits\`, so \`admin\` cannot read or write.
- Current: \`EvaluateRouteAccess\` lets a resource owner bypass \`RequiredPermission\` even when \`policy.AllowOwner\` is \`false\`.
- Expected: \`admin\` inherits \`editor\` and \`viewer\` permissions, and owner bypass only runs when \`policy.AllowOwner\` is \`true\`.

LEARN FIRST:
- Recursive closure = a function variable declared before it is assigned, so it can call itself while sharing a \`visited\` map.
    package main

    import "fmt"

    func main() {
        parent := map[string][]string{"lead": {"staff"}, "staff": {"guest"}}
        visited := map[string]bool{}
        var order []string
        var walk func(string)
        walk = func(name string) {
            if visited[name] {
                return
            }
            visited[name] = true
            order = append(order, name)
            for _, p := range parent[name] {
                walk(p)
            }
        }
        walk("lead")
        fmt.Println(order)
    }
    // prints: [lead staff guest]

BUSINESS LOGIC:
- Deny by default when \`user\` is \`nil\`. A request without a logged-in user has no identity, so every route must block it first. Return \`AccessDecision{Allowed: false, Reason: "unauthenticated"}\` before checking anything else.
- Follow \`RoleHierarchy\` inheritance. \`admin\` inherits \`editor\`, and \`editor\` inherits \`viewer\`, so an \`admin\` holds \`read\`, \`write\`, \`delete\`, and \`publish\`.
- Unknown roles must not panic or grant access. If a role is not in \`RoleHierarchy\`, skip it cleanly.
- Apply the owner rule only when allowed. A user with \`user.ID == resource.OwnerID\` bypasses \`RequiredPermission\` only when \`policy.AllowOwner\` is \`true\` and \`resource != nil\`.
- When \`policy.AllowOwner\` is \`false\`, owning the record does not grant access. The user must still have \`policy.RequiredPermission\`.

TARGET BOUNDARY:
- Edit: \`route_guard.go\`, functions \`ResolveUserPermissions\`, \`HasPermission\`, and \`EvaluateRouteAccess\`.
- Reference: \`types.go\` defines \`Role\`, \`Permission\`, \`UserContext\`, \`ResourceContext\`, \`RoutePolicy\`, and \`AccessDecision\`. Do not change it.

FAILURE MODES & SYSTEM INVARIANTS:
- A \`nil\` user is never allowed, even if \`RequiredPermission\` is empty.
- Unknown roles produce an empty permission map and never cause a panic (a Go crash that stops the program).
- A cycle in \`RoleHierarchy\` cannot cause infinite recursion because visited roles are tracked.
- Owner bypass is strictly gated by \`policy.AllowOwner\`.

HOW TO APPROACH THIS:
1. Check \`ResolveUserPermissions\` first: trace what happens when \`roles\` is \`[]Role{RoleAdmin}\` and see which roles are never visited.
2. Add a visited map and a recursive helper so every inherited role is collected once.
3. Check the owner condition in \`EvaluateRouteAccess\`: ask which boolean flag is missing from the \`if\` statement.
4. Keep \`user == nil\` first and \`RequiredPermission\` last.

EDGE CASES & CONSTRAINTS:
- \`user == nil\` -> \`{"allowed": false, "reason": "unauthenticated"}\`.
- \`RoleAdmin\` with \`PermissionRead\` -> \`{"allowed": true}\`.
- \`RoleViewer\` who owns the resource, \`PermissionWrite\`, \`AllowOwner: true\` -> \`{"allowed": true}\`.
- \`RoleViewer\` who owns the resource, \`PermissionWrite\`, \`AllowOwner: false\` -> \`{"allowed": false, "reason": "insufficient_permissions"}\`.
- Unknown role \`Role("intern")\` or empty slice -> empty permission map, denied for any \`RequiredPermission\`.
- Multiple roles \`[]Role{RoleViewer, RoleEditor}\` -> permissions from all roles are combined.
- \`AllowOwner: true\` with \`resource == nil\` -> no panic, falls back to \`RequiredPermission\`.

FINISH CHECKLIST:
- \`ResolveUserPermissions(roles)\` collects direct and inherited permissions and skips unknown roles (tests 1, 5, 6, 7).
- \`HasPermission(userPermissions, required)\` checks whether \`required\` is in the map (test 6).
- \`EvaluateRouteAccess(user, resource, policy)\` checks auth, \`AllowOwner\`, and \`RequiredPermission\` in order (tests 1 to 7).

HINTS:
- Hint 1: Look at \`ResolveUserPermissions\`. Notice \`cfg.Inherits\` is never read anywhere in the function.
- Hint 2: Look at the owner \`if\` statement in \`EvaluateRouteAccess\`. It checks \`resource\` and \`OwnerID\`, but does it check the policy?
- Hint 3: Use a \`visited\` map and a recursive helper to walk \`cfg.Inherits\`, then gate the owner check on the policy flag.

---FILE: types.go (readonly)---
package main

type Role string
type Permission string

const (
	RoleAdmin  Role = "admin"
	RoleEditor Role = "editor"
	RoleViewer Role = "viewer"

	PermissionRead    Permission = "read"
	PermissionWrite   Permission = "write"
	PermissionDelete  Permission = "delete"
	PermissionPublish Permission = "publish"
)

type UserContext struct {
	ID    string \`json:"id"\`
	Roles []Role \`json:"roles"\`
}

type ResourceContext struct {
	OwnerID string \`json:"ownerId"\`
}

type RoutePolicy struct {
	RequiredPermission Permission \`json:"requiredPermission"\`
	AllowOwner         bool       \`json:"allowOwner"\`
}

type AccessDecision struct {
	Allowed bool   \`json:"allowed"\`
	Reason  string \`json:"reason,omitempty"\`
}

---FILE: route_guard.go---
package main

type RoleConfig struct {
	Permissions []Permission
	Inherits    []Role
}

var RoleHierarchy = map[Role]RoleConfig{
	RoleViewer: {
		Permissions: []Permission{PermissionRead},
	},
	RoleEditor: {
		Permissions: []Permission{PermissionWrite},
		Inherits:    []Role{RoleViewer},
	},
	RoleAdmin: {
		Permissions: []Permission{PermissionDelete, PermissionPublish},
		Inherits:    []Role{RoleEditor},
	},
}

// ResolveUserPermissions resolves all direct and inherited permissions for a slice of roles.
func ResolveUserPermissions(roles []Role) map[Permission]bool {
	permissions := make(map[Permission]bool)
	for _, r := range roles {
		cfg, ok := RoleHierarchy[r]
		if !ok {
			continue
		}
		for _, p := range cfg.Permissions {
			permissions[p] = true
		}
	}
	return permissions
}

// HasPermission checks if a required permission exists in the resolved permission set.
func HasPermission(userPermissions map[Permission]bool, required Permission) bool {
	return userPermissions[required]
}

// EvaluateRouteAccess checks if a user is permitted to access a route under policy.
func EvaluateRouteAccess(
	user *UserContext,
	resource *ResourceContext,
	policy RoutePolicy,
) AccessDecision {
	if user == nil {
		return AccessDecision{Allowed: false, Reason: "unauthenticated"}
	}

	if resource != nil && resource.OwnerID == user.ID {
		return AccessDecision{Allowed: true}
	}

	if policy.RequiredPermission != "" {
		permissions := ResolveUserPermissions(user.Roles)
		if !HasPermission(permissions, policy.RequiredPermission) {
			return AccessDecision{Allowed: false, Reason: "insufficient_permissions"}
		}
	}

	return AccessDecision{Allowed: true}
}

---TESTS---
Input: []AccessDecision{EvaluateRouteAccess(&UserContext{ID: "u1", Roles: []Role{RoleAdmin}}, nil, RoutePolicy{RequiredPermission: PermissionRead}), EvaluateRouteAccess(&UserContext{ID: "u1", Roles: []Role{RoleAdmin}}, nil, RoutePolicy{RequiredPermission: PermissionPublish})}
Expected: [{"allowed": true}, {"allowed": true}]
Description: Admin inherits viewer read permission and also holds publish permission

Input: EvaluateRouteAccess(&UserContext{ID: "u2", Roles: []Role{RoleViewer}}, nil, RoutePolicy{RequiredPermission: PermissionWrite})
Expected: {"allowed": false, "reason": "insufficient_permissions"}
Description: Viewer lacks write permission and is denied by default

Input: []AccessDecision{EvaluateRouteAccess(&UserContext{ID: "u3", Roles: []Role{RoleViewer}}, &ResourceContext{OwnerID: "u3"}, RoutePolicy{RequiredPermission: PermissionWrite, AllowOwner: true}), EvaluateRouteAccess(&UserContext{ID: "u3", Roles: []Role{RoleViewer}}, &ResourceContext{OwnerID: "u3"}, RoutePolicy{RequiredPermission: PermissionWrite, AllowOwner: false})}
Expected: [{"allowed": true}, {"allowed": false, "reason": "insufficient_permissions"}]
Description: Owner rule allows the resource owner only when AllowOwner is true

Input: []AccessDecision{EvaluateRouteAccess(nil, nil, RoutePolicy{RequiredPermission: PermissionRead}), EvaluateRouteAccess(nil, &ResourceContext{OwnerID: "u1"}, RoutePolicy{AllowOwner: true})}
Expected: [{"allowed": false, "reason": "unauthenticated"}, {"allowed": false, "reason": "unauthenticated"}]
Description: Nil user is denied with unauthenticated even when AllowOwner is enabled

Input: func() any { p := ResolveUserPermissions([]Role{Role("unknown")}); return []any{len(p), EvaluateRouteAccess(&UserContext{ID: "u4", Roles: []Role{Role("unknown")}}, nil, RoutePolicy{RequiredPermission: PermissionRead})} }()
Expected: [0, {"allowed": false, "reason": "insufficient_permissions"}]
Description: Unknown role grants zero permissions and is denied cleanly

Input: func() any { p := ResolveUserPermissions([]Role{RoleEditor}); return []bool{HasPermission(p, PermissionRead), HasPermission(p, PermissionWrite), HasPermission(p, PermissionDelete), HasPermission(p, PermissionPublish)} }()
Expected: [true, true, false, false]
Description: Editor inherits read from viewer and has write, without delete or publish

Input: func() any { return []any{len(ResolveUserPermissions([]Role{})), EvaluateRouteAccess(&UserContext{ID: "u5", Roles: []Role{RoleViewer, RoleEditor}}, nil, RoutePolicy{RequiredPermission: PermissionWrite}), EvaluateRouteAccess(&UserContext{ID: "u5", Roles: []Role{RoleViewer}}, nil, RoutePolicy{RequiredPermission: PermissionWrite, AllowOwner: true})} }()
Expected: [0, {"allowed": true}, {"allowed": false, "reason": "insufficient_permissions"}]
Description: Empty roles grant nothing, multiple roles combine permissions, and AllowOwner with nil resource falls back safely

---REFERENCE---
package main

type RoleConfig struct {
	Permissions []Permission
	Inherits    []Role
}

var RoleHierarchy = map[Role]RoleConfig{
	RoleViewer: {
		Permissions: []Permission{PermissionRead},
	},
	RoleEditor: {
		Permissions: []Permission{PermissionWrite},
		Inherits:    []Role{RoleViewer},
	},
	RoleAdmin: {
		Permissions: []Permission{PermissionDelete, PermissionPublish},
		Inherits:    []Role{RoleEditor},
	},
}

// ResolveUserPermissions resolves all direct and inherited permissions for a slice of roles.
func ResolveUserPermissions(roles []Role) map[Permission]bool {
	permissions := make(map[Permission]bool)
	visitedRoles := make(map[Role]bool)

	var collect func(r Role)
	collect = func(r Role) {
		if visitedRoles[r] {
			return
		}
		visitedRoles[r] = true

		cfg, ok := RoleHierarchy[r]
		if !ok {
			return
		}

		for _, p := range cfg.Permissions {
			permissions[p] = true
		}
		for _, parent := range cfg.Inherits {
			collect(parent)
		}
	}

	for _, r := range roles {
		collect(r)
	}

	return permissions
}

// HasPermission checks if a required permission exists in the resolved permission set.
func HasPermission(userPermissions map[Permission]bool, required Permission) bool {
	return userPermissions[required]
}

// EvaluateRouteAccess checks if a user is permitted to access a route under policy.
func EvaluateRouteAccess(
	user *UserContext,
	resource *ResourceContext,
	policy RoutePolicy,
) AccessDecision {
	if user == nil {
		return AccessDecision{Allowed: false, Reason: "unauthenticated"}
	}

	if policy.AllowOwner && resource != nil && resource.OwnerID == user.ID {
		return AccessDecision{Allowed: true}
	}

	if policy.RequiredPermission != "" {
		permissions := ResolveUserPermissions(user.Roles)
		if !HasPermission(permissions, policy.RequiredPermission) {
			return AccessDecision{Allowed: false, Reason: "insufficient_permissions"}
		}
	}

	return AccessDecision{Allowed: true}
}
`,
  },
  {
    id: 'go-l6-optimistic-lock-store',
    label: 'Track 6 (Level 6) - Fix Optimistic Version Check in Go Store (Go)',
    track: 6,
    level: 6,
    type: 'Fix Bug',
    language: 'Go',
    raw: `---METADATA---
track: 6
level: 6
type: Fix Bug
topic: CRUD & Querying
title: Fix Optimistic Version Check in Go Store
summary: Two warehouse clerks update the same parcel record and the second edit silently erases the first. Fix the Go version check so stale writes are rejected.
editableLanguage: go
editableFiles: versioned_store.go

---TASK---
ACTION:
FIX BUG

REAL-LIFE STORY:
- Two warehouse clerks open the same parcel record. Clerk A marks the weight, and Clerk B changes the destination a moment later.
- Right now, \`UpdateWithVersion\` ignores \`expectedVersion\`, so Clerk B's save silently overwrites Clerk A's weight.
- Also, \`ExecuteOptimisticMutation\` never runs the \`onConflict\` callback, so the caller never learns what the latest record looks like.
- version = an integer on each record that goes up by 1 on every save.
- optimistic locking = every record stores a \`Version\` integer. An update sends the version it read; if the stored version changed meanwhile, the save is rejected instead of overwriting the newer edit.
- stale write = an update built on an old version of the record.
- conflict = two updates tried to change the same version of a record.

OBJECTIVE & ARCHITECTURAL CONTEXT:
- Fix \`UpdateWithVersion\` and \`ExecuteOptimisticMutation\` in \`versioned_store.go\`.
- The question \`UpdateWithVersion\` answers: does \`expectedVersion\` match the stored \`Version\`, and if so, what is the updated record?

CURRENT VS EXPECTED BEHAVIOR:
- Current: \`UpdateWithVersion\` applies updates even when \`expectedVersion\` does not match \`existing.Version\`, and \`ExecuteOptimisticMutation\` skips \`onConflict\`.
- Expected: a version mismatch returns \`Success: false\`, \`Reason: "conflict"\`, \`CurrentVersion: existing.Version\`, and leaves the stored record unchanged.
- Expected: \`ExecuteOptimisticMutation\` calls \`onConflict\` with the latest record only when \`Reason == "conflict"\` and \`onConflict != nil\`.

LEARN FIRST:
- Nil function check = in Go, calling a \`nil\` function value panics. Always check \`fn != nil\` before calling an optional callback.
    package main

    import "fmt"

    func notify(msg string, onDone func(string)) {
        if onDone != nil {
            onDone(msg)
        }
    }

    func main() {
        notify("skipped", nil)
        notify("saved", func(s string) { fmt.Println(s) })
    }
    // prints: saved

BUSINESS LOGIC:
- Missing records must return \`MutationOutcome{Success: false, Reason: "not_found"}\`.
- Reject stale updates before modifying anything. If \`existing.Version != expectedVersion\`, return \`MutationOutcome{Success: false, Reason: "conflict", CurrentVersion: existing.Version}\`.
- A rejected update must leave both \`Version\` and \`Data\` in the store unchanged.
- On a matching version, merge \`newData\` into a copy of \`existing.Data\` and increment \`Version\` by exactly 1.
- In \`ExecuteOptimisticMutation\`, invoke \`onConflict(*latest)\` only when \`!outcome.Success && outcome.Reason == "conflict" && onConflict != nil\`.

TARGET BOUNDARY:
- Edit: \`versioned_store.go\`, method \`UpdateWithVersion\` and function \`ExecuteOptimisticMutation\`.
- Reference: \`models.go\` defines \`VersionedDoc\` and \`MutationOutcome\`. Do not change it.

FAILURE MODES & SYSTEM INVARIANTS:
- Every successful update increments \`Version\` by exactly 1.
- A rejected update never mutates the stored document's \`Version\` or \`Data\`.
- Calling \`ExecuteOptimisticMutation\` with \`onConflict == nil\` never panics (a Go crash that stops the program).
- \`onConflict\` is never called on \`"not_found"\` or on a successful update.

HOW TO APPROACH THIS:
1. Read \`UpdateWithVersion\` and notice where \`expectedVersion\` is ignored before the merge.
2. Add the version mismatch check right after the existence check, returning \`conflict\` and \`CurrentVersion\`.
3. Read \`ExecuteOptimisticMutation\` and add the \`onConflict\` notification when a conflict occurs.

EDGE CASES & CONSTRAINTS:
- Missing document ID -> \`{"success": false, "reason": "not_found"}\`.
- Stored version 2, \`expectedVersion\` 1 -> \`{"success": false, "reason": "conflict", "currentVersion": 2}\`, stored doc unchanged.
- Matching version 1 -> updated doc has \`Version: 2\` and keeps untouched keys in \`Data\`.
- Negative \`expectedVersion\` or \`newData == nil\` -> negative version gives \`conflict\`; \`nil\` data on matching version bumps \`Version\` without crashing.
- \`ExecuteOptimisticMutation\` with \`onConflict != nil\` -> called only on \`"conflict"\`; with \`onConflict == nil\` -> no panic.

FINISH CHECKLIST:
- \`VersionedStore.UpdateWithVersion\` rejects stale versions, returns \`not_found\` for missing IDs, increments \`Version\` by 1, and leaves rejected records unchanged (tests 1 to 5, 7).
- \`ExecuteOptimisticMutation\` calls \`onConflict\` only on \`"conflict"\` and handles \`nil\` callbacks safely (test 6).

HINTS:
- Hint 1: Compare \`existing.Version\` with \`expectedVersion\` right after checking \`exists\`.
- Hint 2: On mismatch, return a \`"conflict"\` outcome with \`CurrentVersion\` set to \`existing.Version\` without writing to \`s.docs\`.
- Hint 3: In \`ExecuteOptimisticMutation\`, capture the outcome first, then if it failed with \`"conflict"\` and \`onConflict\` is non-nil, fetch the latest record and pass it to \`onConflict\`.

---FILE: models.go (readonly)---
package main

type VersionedDoc struct {
	ID      string                 \`json:"id"\`
	Version int                    \`json:"version"\`
	Data    map[string]interface{} \`json:"data"\`
}

type MutationOutcome struct {
	Success        bool          \`json:"success"\`
	Reason         string        \`json:"reason,omitempty"\`
	CurrentVersion int           \`json:"currentVersion,omitempty"\`
	Doc            *VersionedDoc \`json:"doc,omitempty"\`
}

---FILE: versioned_store.go---
package main

type VersionedStore struct {
	docs map[string]VersionedDoc
}

func NewVersionedStore() *VersionedStore {
	return &VersionedStore{
		docs: make(map[string]VersionedDoc),
	}
}

func (s *VersionedStore) Insert(doc VersionedDoc) {
	if s.docs == nil {
		s.docs = make(map[string]VersionedDoc)
	}
	s.docs[doc.ID] = doc
}

func (s *VersionedStore) Get(id string) (*VersionedDoc, bool) {
	if s.docs == nil {
		return nil, false
	}
	doc, exists := s.docs[id]
	if !exists {
		return nil, false
	}
	return &doc, true
}

func (s *VersionedStore) UpdateWithVersion(id string, expectedVersion int, newData map[string]interface{}) MutationOutcome {
	if s.docs == nil {
		return MutationOutcome{Success: false, Reason: "not_found"}
	}
	existing, exists := s.docs[id]
	if !exists {
		return MutationOutcome{Success: false, Reason: "not_found"}
	}

	mergedData := make(map[string]interface{})
	for k, v := range existing.Data {
		mergedData[k] = v
	}
	for k, v := range newData {
		mergedData[k] = v
	}

	updated := VersionedDoc{
		ID:      id,
		Version: existing.Version + 1,
		Data:    mergedData,
	}

	s.docs[id] = updated
	return MutationOutcome{
		Success: true,
		Doc:     &updated,
	}
}

func ExecuteOptimisticMutation(
	store *VersionedStore,
	id string,
	expectedVersion int,
	newData map[string]interface{},
	onConflict func(currentDoc VersionedDoc),
) MutationOutcome {
	return store.UpdateWithVersion(id, expectedVersion, newData)
}

---TESTS---
Input: func() any { s := NewVersionedStore(); s.Insert(VersionedDoc{ID: "doc1", Version: 1, Data: map[string]interface{}{"name": "A"}}); return s.UpdateWithVersion("doc1", 1, map[string]interface{}{"name": "B"}) }()
Expected: {"success": true, "doc": {"id": "doc1", "version": 2, "data": {"name": "B"}}}
Description: Matching version updates the document and increments version by 1

Input: func() any { s := NewVersionedStore(); s.Insert(VersionedDoc{ID: "doc1", Version: 2, Data: map[string]interface{}{"name": "A"}}); return s.UpdateWithVersion("doc1", 1, map[string]interface{}{"name": "C"}) }()
Expected: {"success": false, "reason": "conflict", "currentVersion": 2}
Description: Version mismatch rejects the stale update with conflict and currentVersion

Input: func() any { s := NewVersionedStore(); s.Insert(VersionedDoc{ID: "doc1", Version: 2, Data: map[string]interface{}{"name": "A"}}); out := s.UpdateWithVersion("doc1", 1, map[string]interface{}{"name": "C"}); doc, _ := s.Get("doc1"); return []any{out.Success, doc} }()
Expected: [false, {"id": "doc1", "version": 2, "data": {"name": "A"}}]
Description: Rejected update leaves the stored version and data unchanged

Input: func() any { s := NewVersionedStore(); return s.UpdateWithVersion("missing", 1, map[string]interface{}{"name": "X"}) }()
Expected: {"success": false, "reason": "not_found"}
Description: Missing document ID returns not_found

Input: func() any { s := NewVersionedStore(); s.Insert(VersionedDoc{ID: "doc1", Version: 1, Data: map[string]interface{}{"name": "A", "qty": 5}}); r1 := s.UpdateWithVersion("doc1", 1, map[string]interface{}{"name": "B"}); r2 := s.UpdateWithVersion("doc1", 2, map[string]interface{}{"qty": 4}); return []any{r1.Doc.Version, r2} }()
Expected: [2, {"success": true, "doc": {"id": "doc1", "version": 3, "data": {"name": "B", "qty": 4}}}]
Description: Sequential updates increment version by 1 each time and keep untouched fields

Input: func() any { s := NewVersionedStore(); s.Insert(VersionedDoc{ID: "doc1", Version: 2, Data: map[string]interface{}{"name": "A"}}); seen := []int{}; ExecuteOptimisticMutation(s, "doc1", 1, map[string]interface{}{"name": "B"}, func(d VersionedDoc) { seen = append(seen, d.Version) }); ExecuteOptimisticMutation(s, "doc1", 1, map[string]interface{}{"name": "B"}, nil); ExecuteOptimisticMutation(s, "doc1", 2, map[string]interface{}{"name": "B"}, func(d VersionedDoc) { seen = append(seen, d.Version) }); ExecuteOptimisticMutation(s, "missing", 1, map[string]interface{}{"name": "X"}, func(d VersionedDoc) { seen = append(seen, d.Version) }); return seen }()
Expected: [2]
Description: ExecuteOptimisticMutation calls onConflict only on conflict and safely ignores nil callback

Input: func() any { s := NewVersionedStore(); s.Insert(VersionedDoc{ID: "doc1", Version: 1, Data: map[string]interface{}{"name": "A"}}); bad := s.UpdateWithVersion("doc1", -1, map[string]interface{}{"name": "X"}); ok := s.UpdateWithVersion("doc1", 1, nil); return []any{bad, ok} }()
Expected: [{"success": false, "reason": "conflict", "currentVersion": 1}, {"success": true, "doc": {"id": "doc1", "version": 2, "data": {"name": "A"}}}]
Description: Negative expectedVersion returns conflict and nil newData on matching version bumps version while keeping existing data

---REFERENCE---
package main

type VersionedStore struct {
	docs map[string]VersionedDoc
}

func NewVersionedStore() *VersionedStore {
	return &VersionedStore{
		docs: make(map[string]VersionedDoc),
	}
}

func (s *VersionedStore) Insert(doc VersionedDoc) {
	if s.docs == nil {
		s.docs = make(map[string]VersionedDoc)
	}
	s.docs[doc.ID] = doc
}

func (s *VersionedStore) Get(id string) (*VersionedDoc, bool) {
	if s.docs == nil {
		return nil, false
	}
	doc, exists := s.docs[id]
	if !exists {
		return nil, false
	}
	return &doc, true
}

func (s *VersionedStore) UpdateWithVersion(id string, expectedVersion int, newData map[string]interface{}) MutationOutcome {
	if s.docs == nil {
		return MutationOutcome{Success: false, Reason: "not_found"}
	}
	existing, exists := s.docs[id]
	if !exists {
		return MutationOutcome{Success: false, Reason: "not_found"}
	}

	if existing.Version != expectedVersion {
		return MutationOutcome{
			Success:        false,
			Reason:         "conflict",
			CurrentVersion: existing.Version,
		}
	}

	mergedData := make(map[string]interface{})
	for k, v := range existing.Data {
		mergedData[k] = v
	}
	for k, v := range newData {
		mergedData[k] = v
	}

	updated := VersionedDoc{
		ID:      id,
		Version: existing.Version + 1,
		Data:    mergedData,
	}

	s.docs[id] = updated
	return MutationOutcome{
		Success: true,
		Doc:     &updated,
	}
}

func ExecuteOptimisticMutation(
	store *VersionedStore,
	id string,
	expectedVersion int,
	newData map[string]interface{},
	onConflict func(currentDoc VersionedDoc),
) MutationOutcome {
	outcome := store.UpdateWithVersion(id, expectedVersion, newData)

	if !outcome.Success && outcome.Reason == "conflict" && onConflict != nil {
		if latest, exists := store.Get(id); exists && latest != nil {
			onConflict(*latest)
		}
	}

	return outcome
}
`,
  },

  // ==========================================
  // LEVEL 10 (2 Challenges) - Scale & Concurrency
  // ==========================================
  {
    id: 'go-l10-idempotent-webhook-dispatcher',
    label: 'Track 8 (Level 10) - Fix Go Webhook Idempotency and Leases (Go)',
    track: 8,
    level: 10,
    type: 'Fix Bug',
    language: 'Go',
    raw: `---METADATA---
track: 8
level: 10
type: Fix Bug
topic: Distributed Systems
title: Fix Go Webhook Idempotency and Leases
summary: A pharmacy app sends duplicate refill SMS alerts when partner lab webhooks retry or fail mid-run. Fix the Go idempotency registry and dispatcher so leases, boundaries, and error cleanup stay safe.
editableLanguage: go
editableFiles: event_pipeline.go

---TASK---
ACTION:
FIX BUG

REAL-LIFE STORY:
- A pharmacy portal receives "prescription ready" webhooks from partner labs. When a lab sends an event, a worker texts the patient and records the pickup code.
- Partner labs retry webhooks on slow networks, and several workers pull from the same queue. Right now, a failed text leaves the event locked, an expired lease cannot be taken at the exact expiry millisecond, and a late release can wipe a completed record.
- webhook = an automatic HTTP message a partner server sends when an event happens.
- idempotency = processing the same event twice produces the same result as processing it once.
- lease = a timed lock (\`ExpiresAtMs\`) held by one worker while it runs the handler.
- mutex = a Go lock (\`sync.Mutex\`) that lets only one goroutine read or write a shared map at a time.

OBJECTIVE & ARCHITECTURAL CONTEXT:
- Fix \`IdempotencyRegistry\` and \`ProcessWebhookEvent\` in \`event_pipeline.go\`.
- The question \`ProcessWebhookEvent\` answers: should this worker run the handler, replay the saved result, or return \`LOCKED\`?

CURRENT VS EXPECTED BEHAVIOR:
- Current: expired leases stay blocked at \`nowMs == ExpiresAtMs\`, bad inputs are accepted, \`ReleaseLease\` can delete \`COMPLETED\` records, and handler errors leave leases stuck.
- Expected: \`nowMs >= ExpiresAtMs\` allows takeover, bad inputs return \`false\`, \`COMPLETED\` records stay safe, and failed handlers release their lease.

LEARN FIRST:
- Guard shared maps with \`sync.Mutex\` = lock before touching the map and \`defer mu.Unlock()\` so concurrent goroutines never corrupt it. Never hold the lock while calling an external handler.
    package main

    import (
    	"fmt"
    	"sync"
    )

    type Counter struct {
    	mu     sync.Mutex
    	counts map[string]int
    }

    func (c *Counter) Inc(k string) int {
    	c.mu.Lock()
    	defer c.mu.Unlock()
    	c.counts[k]++
    	return c.counts[k]
    }

    func main() {
    	c := &Counter{counts: make(map[string]int)}
    	fmt.Println(c.Inc("sms")) // prints: 1
    }

BUSINESS LOGIC:
- If an event is already \`StatusCompleted\`, \`ProcessWebhookEvent\` returns \`DispatchResult{Status: "DUPLICATE", EventID: event.ID, Response: existing.Result}\` without running the handler again. Patients must never get two refill SMS alerts.
- \`AcquireLease(eventID, leaseDurationMs, nowMs)\` returns \`false\` when \`eventID\` is blank or \`leaseDurationMs <= 0\`. Broken inputs must not create stuck records.
- \`AcquireLease\` returns \`false\` when the event is \`StatusCompleted\` or when it is \`StatusProcessing\` and \`nowMs < existing.ExpiresAtMs\`. At \`nowMs == existing.ExpiresAtMs\`, the lease has expired and a new worker can take over.
- \`ProcessWebhookEvent\` acquires a 5000 ms lease (\`DefaultLeaseMs = 5000\`) before calling \`handler(event)\` without holding the mutex.
- If \`handler(event)\` returns an error, \`ProcessWebhookEvent\` must call \`registry.ReleaseLease(event.ID)\` and return that error. Releasing immediately lets the next retry run without waiting 5000 ms.
- \`ReleaseLease(eventID)\` deletes the record only if its status is not \`StatusCompleted\`. A late release must never erase a completed event's saved response.
- Every method on \`IdempotencyRegistry\` locks \`r.mu\` while reading or modifying \`r.records\`.

TARGET BOUNDARY:
- Edit: \`event_pipeline.go\`, \`IdempotencyRegistry\` methods and \`ProcessWebhookEvent\`.
- Reference: \`types.go\` has \`EventStatus\`, \`WebhookEvent\`, \`DispatchResult\`, \`LeaseRecord\`, \`EventHandler\`, and \`DefaultLeaseMs\`. Do not change it.

FAILURE MODES & SYSTEM INVARIANTS:
- A \`StatusCompleted\` event never runs its handler again and is never deleted by \`ReleaseLease\`.
- At most one concurrent worker acquires an active lease for the same \`eventID\`.
- A failed handler never leaves a dangling \`StatusProcessing\` lease behind.
- \`nowMs\` is always injected; never call \`time.Now()\`.

HOW TO APPROACH THIS:
1. Check \`AcquireLease\`: reject blank \`eventID\` or \`leaseDurationMs <= 0\`, and check \`nowMs < existing.ExpiresAtMs\` for active leases.
2. Check \`ReleaseLease\`: refuse to delete \`StatusCompleted\` records.
3. Check \`ProcessWebhookEvent\`: when \`handler(event)\` returns an error, call \`registry.ReleaseLease(event.ID)\` before returning.
4. Keep the \`r.mu\` lock in every registry method so concurrent goroutines stay safe.

EDGE CASES & CONSTRAINTS:
- First delivery -> \`Status: "PROCESSED"\` with handler response.
- Repeat delivery -> \`Status: "DUPLICATE"\` with saved response, handler called once total.
- Active lease at \`nowMs = 5999\` (expires at 6000) -> \`Status: "LOCKED"\`.
- Exact expiry at \`nowMs = 6000\` -> lease is taken over, \`Status: "PROCESSED"\`.
- Handler returns an error -> lease is released, immediate retry succeeds with \`Status: "PROCESSED"\`.
- \`ReleaseLease\` called on a completed event -> record remains \`StatusCompleted\`.
- \`AcquireLease("", 5000, 1000)\` or \`AcquireLease("e1", 0, 1000)\` -> returns \`false\`.
- 8 concurrent goroutines calling \`ProcessWebhookEvent\` for the same event -> exactly 1 \`PROCESSED\`, 7 \`LOCKED\` or \`DUPLICATE\`.

FINISH CHECKLIST:
- \`IdempotencyRegistry\` methods are mutex-safe and enforce boundary, validation, and \`StatusCompleted\` protection (tests 1 to 8).
- \`ProcessWebhookEvent\` replays \`DUPLICATE\`, blocks with \`LOCKED\`, and releases on error (tests 1 to 8).

HINTS:
- Hint 1: Check the comparison in \`AcquireLease\` when \`nowMs\` equals \`ExpiresAtMs\`.
- Hint 2: Check what \`ReleaseLease\` does when \`existing.Status == StatusCompleted\`, and what \`ProcessWebhookEvent\` skips when \`err != nil\`.
- Hint 3: Fix \`AcquireLease\` first for bad inputs and the expiry boundary. Then protect completed records in \`ReleaseLease\`, and release the lease on error in \`ProcessWebhookEvent\`.

---FILE: types.go (readonly)---
package main

import (
	"errors"
	"sync"
)

var ErrSMSDown = errors.New("sms gateway down")

type EventStatus string

const (
	StatusPending    EventStatus = "PENDING"
	StatusProcessing EventStatus = "PROCESSING"
	StatusCompleted  EventStatus = "COMPLETED"
	StatusFailed     EventStatus = "FAILED"
)

const DefaultLeaseMs int64 = 5000

type WebhookEvent struct {
	ID        string                 \`json:"id"\`
	EventType string                 \`json:"eventType"\`
	Payload   map[string]interface{} \`json:"payload"\`
}

type DispatchResult struct {
	Status   string      \`json:"status"\`
	EventID  string      \`json:"eventId"\`
	Response interface{} \`json:"response,omitempty"\`
}

type LeaseRecord struct {
	Status      EventStatus \`json:"status"\`
	ExpiresAtMs int64       \`json:"expiresAtMs"\`
	Result      interface{} \`json:"result,omitempty"\`
}

type EventHandler func(event WebhookEvent) (interface{}, error)

// runConcurrentDispatch launches n goroutines for the same event and counts PROCESSED results.
func runConcurrentDispatch(reg *IdempotencyRegistry, ev WebhookEvent, n int) int {
	var wg sync.WaitGroup
	var mu sync.Mutex
	processed := 0
	for range n {
		wg.Add(1)
		go func() {
			defer wg.Done()
			res, err := ProcessWebhookEvent(reg, ev, 1000, func(e WebhookEvent) (interface{}, error) {
				return "ok", nil
			})
			if err == nil && res.Status == "PROCESSED" {
				mu.Lock()
				processed++
				mu.Unlock()
			}
		}()
	}
	wg.Wait()
	return processed
}

---FILE: event_pipeline.go---
package main

import (
	"strings"
	"sync"
)

type IdempotencyRegistry struct {
	mu      sync.Mutex
	records map[string]LeaseRecord
}

func NewIdempotencyRegistry() *IdempotencyRegistry {
	return &IdempotencyRegistry{
		records: make(map[string]LeaseRecord),
	}
}

func (r *IdempotencyRegistry) AcquireLease(eventID string, leaseDurationMs, nowMs int64) bool {
	r.mu.Lock()
	defer r.mu.Unlock()

	if r.records == nil {
		r.records = make(map[string]LeaseRecord)
	}
	_ = strings.TrimSpace
	existing, exists := r.records[eventID]
	if exists {
		if existing.Status == StatusCompleted {
			return false
		}
		if existing.Status == StatusProcessing && nowMs <= existing.ExpiresAtMs {
			return false
		}
	}

	r.records[eventID] = LeaseRecord{
		Status:      StatusProcessing,
		ExpiresAtMs: nowMs + leaseDurationMs,
	}
	return true
}

func (r *IdempotencyRegistry) MarkCompleted(eventID string, result interface{}) {
	r.mu.Lock()
	defer r.mu.Unlock()

	if r.records == nil {
		r.records = make(map[string]LeaseRecord)
	}
	r.records[eventID] = LeaseRecord{
		Status:      StatusCompleted,
		ExpiresAtMs: 0,
		Result:      result,
	}
}

func (r *IdempotencyRegistry) ReleaseLease(eventID string) {
	r.mu.Lock()
	defer r.mu.Unlock()

	if r.records == nil {
		return
	}
	delete(r.records, eventID)
}

func (r *IdempotencyRegistry) GetRecord(eventID string) (LeaseRecord, bool) {
	r.mu.Lock()
	defer r.mu.Unlock()

	if r.records == nil {
		return LeaseRecord{}, false
	}
	rec, ok := r.records[eventID]
	return rec, ok
}

func ProcessWebhookEvent(
	registry *IdempotencyRegistry,
	event WebhookEvent,
	nowMs int64,
	handler EventHandler,
) (DispatchResult, error) {
	existing, exists := registry.GetRecord(event.ID)
	if exists && existing.Status == StatusCompleted {
		return DispatchResult{
			Status:   "DUPLICATE",
			EventID:  event.ID,
			Response: existing.Result,
		}, nil
	}

	acquired := registry.AcquireLease(event.ID, DefaultLeaseMs, nowMs)
	if !acquired {
		return DispatchResult{
			Status:  "LOCKED",
			EventID: event.ID,
		}, nil
	}

	res, err := handler(event)
	if err != nil {
		return DispatchResult{}, err
	}

	registry.MarkCompleted(event.ID, res)
	return DispatchResult{
		Status:   "PROCESSED",
		EventID:  event.ID,
		Response: res,
	}, nil
}

---TESTS---
Input: func() any { reg := NewIdempotencyRegistry(); res, err := ProcessWebhookEvent(reg, WebhookEvent{ID: "evt_1", EventType: "rx.ready", Payload: nil}, 1000, func(e WebhookEvent) (interface{}, error) { return map[string]bool{"sent": true}, nil }); return []any{err == nil, res} }()
Expected: [true, {"status": "PROCESSED", "eventId": "evt_1", "response": {"sent": true}}]
Description: First webhook delivery runs the handler and returns PROCESSED

Input: func() any { reg := NewIdempotencyRegistry(); calls := 0; ev := WebhookEvent{ID: "evt_1", EventType: "rx.ready"}; _, _ = ProcessWebhookEvent(reg, ev, 1000, func(e WebhookEvent) (interface{}, error) { calls++; return map[string]int{"code": 42}, nil }); res, _ := ProcessWebhookEvent(reg, ev, 1100, func(e WebhookEvent) (interface{}, error) { calls++; return map[string]int{"code": 99}, nil }); return []any{res, calls} }()
Expected: [{"status": "DUPLICATE", "eventId": "evt_1", "response": {"code": 42}}, 1]
Description: Duplicate delivery returns DUPLICATE with the saved response and does not call handler again

Input: func() any { reg := NewIdempotencyRegistry(); reg.AcquireLease("evt_2", 5000, 1000); res, err := ProcessWebhookEvent(reg, WebhookEvent{ID: "evt_2", EventType: "rx.ready"}, 5999, func(e WebhookEvent) (interface{}, error) { return nil, nil }); return []any{err == nil, res} }()
Expected: [true, {"status": "LOCKED", "eventId": "evt_2"}]
Description: Active lease at nowMs 5999 blocks a second worker and returns LOCKED

Input: func() any { reg := NewIdempotencyRegistry(); reg.AcquireLease("evt_2", 5000, 1000); res, err := ProcessWebhookEvent(reg, WebhookEvent{ID: "evt_2", EventType: "rx.ready"}, 6000, func(e WebhookEvent) (interface{}, error) { return map[string]bool{"takeover": true}, nil }); return []any{err == nil, res} }()
Expected: [true, {"status": "PROCESSED", "eventId": "evt_2", "response": {"takeover": true}}]
Description: Exact expiry boundary nowMs == ExpiresAtMs (6000) allows a new worker to take over

Input: func() any { reg := NewIdempotencyRegistry(); ev := WebhookEvent{ID: "evt_3", EventType: "rx.ready"}; _, err := ProcessWebhookEvent(reg, ev, 1000, func(e WebhookEvent) (interface{}, error) { return nil, ErrSMSDown }); retry, err2 := ProcessWebhookEvent(reg, ev, 1050, func(e WebhookEvent) (interface{}, error) { return map[string]bool{"ok": true}, nil }); return []any{err != nil, err2 == nil, retry} }()
Expected: [true, true, {"status": "PROCESSED", "eventId": "evt_3", "response": {"ok": true}}]
Description: Handler error releases the lease immediately so the next retry succeeds

Input: func() any { reg := NewIdempotencyRegistry(); ev := WebhookEvent{ID: "evt_4", EventType: "rx.ready"}; _, _ = ProcessWebhookEvent(reg, ev, 1000, func(e WebhookEvent) (interface{}, error) { return "done", nil }); reg.ReleaseLease("evt_4"); canAcq := reg.AcquireLease("evt_4", 5000, 2000); dup, _ := ProcessWebhookEvent(reg, ev, 2100, func(e WebhookEvent) (interface{}, error) { return "new", nil }); return []any{canAcq, dup} }()
Expected: [false, {"status": "DUPLICATE", "eventId": "evt_4", "response": "done"}]
Description: ReleaseLease and AcquireLease cannot erase or overwrite a StatusCompleted record

Input: func() any { reg := NewIdempotencyRegistry(); _, ok := reg.GetRecord("missing"); return []any{reg.AcquireLease("", 5000, 1000), reg.AcquireLease("  ", 5000, 1000), reg.AcquireLease("evt_5", 0, 1000), reg.AcquireLease("evt_5", -5, 1000), ok} }()
Expected: [false, false, false, false, false]
Description: Invalid eventID or non-positive leaseDurationMs is rejected and missing keys return false

Input: runConcurrentDispatch(NewIdempotencyRegistry(), WebhookEvent{ID: "evt_6", EventType: "rx.ready"}, 8)
Expected: 1
Description: Concurrent goroutines for the same event only allow one worker to process it

---REFERENCE---
package main

import (
	"strings"
	"sync"
)

type IdempotencyRegistry struct {
	mu      sync.Mutex
	records map[string]LeaseRecord
}

func NewIdempotencyRegistry() *IdempotencyRegistry {
	return &IdempotencyRegistry{
		records: make(map[string]LeaseRecord),
	}
}

func (r *IdempotencyRegistry) AcquireLease(eventID string, leaseDurationMs, nowMs int64) bool {
	if strings.TrimSpace(eventID) == "" || leaseDurationMs <= 0 {
		return false
	}

	r.mu.Lock()
	defer r.mu.Unlock()

	if r.records == nil {
		r.records = make(map[string]LeaseRecord)
	}
	existing, exists := r.records[eventID]
	if exists {
		if existing.Status == StatusCompleted {
			return false
		}
		if existing.Status == StatusProcessing && nowMs < existing.ExpiresAtMs {
			return false
		}
	}

	r.records[eventID] = LeaseRecord{
		Status:      StatusProcessing,
		ExpiresAtMs: nowMs + leaseDurationMs,
	}
	return true
}

func (r *IdempotencyRegistry) MarkCompleted(eventID string, result interface{}) {
	r.mu.Lock()
	defer r.mu.Unlock()

	if r.records == nil {
		r.records = make(map[string]LeaseRecord)
	}
	r.records[eventID] = LeaseRecord{
		Status:      StatusCompleted,
		ExpiresAtMs: 0,
		Result:      result,
	}
}

func (r *IdempotencyRegistry) ReleaseLease(eventID string) {
	r.mu.Lock()
	defer r.mu.Unlock()

	if r.records == nil {
		return
	}
	existing, exists := r.records[eventID]
	if exists && existing.Status != StatusCompleted {
		delete(r.records, eventID)
	}
}

func (r *IdempotencyRegistry) GetRecord(eventID string) (LeaseRecord, bool) {
	r.mu.Lock()
	defer r.mu.Unlock()

	if r.records == nil {
		return LeaseRecord{}, false
	}
	rec, ok := r.records[eventID]
	return rec, ok
}

func ProcessWebhookEvent(
	registry *IdempotencyRegistry,
	event WebhookEvent,
	nowMs int64,
	handler EventHandler,
) (DispatchResult, error) {
	existing, exists := registry.GetRecord(event.ID)
	if exists && existing.Status == StatusCompleted {
		return DispatchResult{
			Status:   "DUPLICATE",
			EventID:  event.ID,
			Response: existing.Result,
		}, nil
	}

	acquired := registry.AcquireLease(event.ID, DefaultLeaseMs, nowMs)
	if !acquired {
		return DispatchResult{
			Status:  "LOCKED",
			EventID: event.ID,
		}, nil
	}

	res, err := handler(event)
	if err != nil {
		registry.ReleaseLease(event.ID)
		return DispatchResult{}, err
	}

	registry.MarkCompleted(event.ID, res)
	return DispatchResult{
		Status:   "PROCESSED",
		EventID:  event.ID,
		Response: res,
	}, nil
}
`,
  },
  {
    id: 'go-l10-distributed-sliding-window-limiter',
    label: 'Track 7 (Level 10) - Fix Go Sliding Window Rate Limiter (Go)',
    track: 7,
    level: 10,
    type: 'Fix Bug',
    language: 'Go',
    raw: `---METADATA---
track: 7
level: 10
type: Fix Bug
topic: Rate Limiting
title: Fix Go Sliding Window Rate Limiter
summary: A bank OTP service runs across four API servers, but a noisy caller blocks other users, blocked retries keep counting, and boundary buckets vanish early. Fix the Go sliding-window limiter.
editableLanguage: go
editableFiles: traffic_gate.go

---TASK---
ACTION:
FIX BUG

REAL-LIFE STORY:
- A bank app runs four API servers that send SMS login codes. All four servers share one rate-limit store so bots cannot flood a phone number with texts.
- Right now, a blocked caller's retries still increment the counter, the oldest active bucket gets deleted one slice too early, and one noisy caller blocks every other user.
- rate limiter = a guard that counts recent requests and blocks callers that pass their allowed limit.
- sub-window = a smaller time slice inside the full window (for example, ten 1-second buckets in a 10-second window).
- shared store = one central \`KeyedLimiter\` that all API servers call together.
- mutex = a Go lock (\`sync.Mutex\`) that lets only one goroutine read or update the shared map at a time.

OBJECTIVE & ARCHITECTURAL CONTEXT:
- Fix \`SubWindowCounter\`, \`CheckTrafficLimit\`, and \`KeyedLimiter\` in \`traffic_gate.go\`.
- The question \`KeyedLimiter.Check\` answers: across all API servers, how many codes has this phone key requested in the sliding window, and can this request proceed?

CURRENT VS EXPECTED BEHAVIOR:
- Current: \`PruneExpired\` deletes \`key <= minKey\`, \`CheckTrafficLimit\` records a hit even when rejected, invalid configs are not guarded, and \`KeyedLimiter\` shares one counter across all keys.
- Expected: \`PruneExpired\` deletes only \`key < minKey\`, negative timestamps use floor division, rejected requests never increment the counter, invalid configs or blank keys return \`Allowed: false\` safely, and \`KeyedLimiter\` isolates keys.

LEARN FIRST:
- Floor division for negative numbers = in Go, \`/\` rounds toward zero (\`-1500 / 1000 == -1\`), not down (\`-2\`). When \`nowMs < windowMs\`, \`nowMs - windowMs\` is negative, so use a \`floorDiv\` helper for bucket keys.
    package main

    import "fmt"

    func floorDiv(a, b int64) int64 {
    	q := a / b
    	if a%b != 0 && (a < 0) != (b < 0) {
    		q--
    	}
    	return q
    }

    func main() {
    	fmt.Println(-1500/1000, floorDiv(-1500, 1000)) // prints: -1 -2
    }

BUSINESS LOGIC:
- \`CheckTrafficLimit(counter, config, nowMs)\` returns \`GateDecision{Allowed: false, CurrentCount: 0, ResetMs: 0}\` if \`config.WindowMs <= 0\`, \`config.SubWindowMs <= 0\`, or \`config.MaxRequests <= 0\`. Invalid config must never divide by zero.
- \`PruneExpired(nowMs, windowMs, subWindowMs)\` computes \`minKey = floorDiv(nowMs - windowMs, subWindowMs)\` and deletes only buckets with \`key < minKey\`. Keeping \`key == minKey\` preserves the boundary slice that still overlaps the window.
- \`GetWindowCount(nowMs, windowMs, subWindowMs)\` prunes expired buckets first, then sums buckets from \`minKey\` to \`maxKey = floorDiv(nowMs, subWindowMs)\` inclusive.
- In \`CheckTrafficLimit\`, read \`currentCount\` first. If \`currentCount >= config.MaxRequests\`, return \`Allowed: false\` with \`currentCount\` and \`config.WindowMs\` without calling \`RecordHit\`. Blocked retries must not keep a caller locked out forever.
- \`KeyedLimiter.Check(key, config, nowMs)\` rejects blank \`key\` (\`strings.TrimSpace(key) == ""\`) with \`GateDecision{Allowed: false, CurrentCount: 0, ResetMs: 0}\`.
- \`KeyedLimiter\` keeps a separate \`*SubWindowCounter\` per \`key\` and guards its map and counters with \`sync.Mutex\`. Exhausting one key must never affect another key, even under concurrent goroutines.

TARGET BOUNDARY:
- Edit: \`traffic_gate.go\`, \`SubWindowCounter\` methods, \`CheckTrafficLimit\`, and \`KeyedLimiter.Check\`.
- Reference: \`clock.go\` has \`GateConfig\`, \`GateDecision\`, and \`runConcurrentChecks\`. Do not change it.

FAILURE MODES & SYSTEM INVARIANTS:
- Total allowed hits for a key in any sliding window never exceed \`config.MaxRequests\`.
- Rejected requests never increase \`CurrentCount\`.
- One key hitting its limit never blocks another key.
- Concurrent goroutines sharing one \`KeyedLimiter\` never race or exceed \`config.MaxRequests\`.
- \`nowMs\` is always injected; never call \`time.Now()\`.

HOW TO APPROACH THIS:
1. Check \`PruneExpired\` first: compare \`key <= minKey\` against the boundary rule \`key < minKey\`, and check negative division with \`floorDiv\`.
2. Check \`CheckTrafficLimit\`: validate \`config\`, then check \`currentCount >= config.MaxRequests\` before calling \`RecordHit\`.
3. Check \`KeyedLimiter.Check\`: validate \`key\`, keep the \`l.mu\` lock, look up or create the per-key \`*SubWindowCounter\`, and call \`CheckTrafficLimit\`.
4. Test concurrent callers with \`runConcurrentChecks\` to verify only \`MaxRequests\` pass.

EDGE CASES & CONSTRAINTS:
- First request -> \`Allowed: true, CurrentCount: 1, ResetMs: 10000\`.
- 5 allowed requests then 2 blocked retries -> both blocked retries return \`Allowed: false, CurrentCount: 5\`.
- Boundary bucket at \`1000\` (window 10000, sub 1000) -> still active at \`nowMs = 11000\`, pruned at \`nowMs = 12000\`.
- Sliding transition: 3 hits at \`5000\` + 2 hits at \`9000\` (max 5) -> blocked at \`12000\`, allowed at \`16000\` with \`CurrentCount: 3\`.
- Per-key isolation: \`"bot"\` blocked at 2, \`"alice"\` still gets \`Allowed: true, CurrentCount: 1\`.
- Invalid config (\`SubWindowMs: 0\`) or blank key \`"  "\` -> \`Allowed: false, CurrentCount: 0, ResetMs: 0\`.
- 10 concurrent goroutines for \`"phone_1"\` with \`MaxRequests: 3\` -> exactly 3 allowed.

FINISH CHECKLIST:
- \`SubWindowCounter\` prunes strictly \`key < minKey\` and sums \`[minKey, maxKey]\` using \`floorDiv\` (tests 1 to 4).
- \`CheckTrafficLimit\` validates config and never records rejected hits (tests 1, 2, 7).
- \`KeyedLimiter.Check\` isolates keys and is safe under \`sync.Mutex\` (tests 5, 6, 8).

HINTS:
- Hint 1: Look at \`PruneExpired\` and \`CheckTrafficLimit\` line by line: which bucket is deleted too early, and when is \`RecordHit\` called?
- Hint 2: Look at \`KeyedLimiter.Check\`: it currently ignores \`key\` and uses one \`shared\` counter for every caller.
- Hint 3: Guard \`config\` and \`key\` first, use \`floorDiv\` and keep the boundary bucket in \`PruneExpired\`, check the limit before calling \`RecordHit\`, and look up a per-key counter in \`KeyedLimiter.Check\`.

---FILE: clock.go (readonly)---
package main

import "sync"

type GateConfig struct {
	WindowMs    int64 \`json:"windowMs"\`
	SubWindowMs int64 \`json:"subWindowMs"\`
	MaxRequests int   \`json:"maxRequests"\`
}

type GateDecision struct {
	Allowed      bool  \`json:"allowed"\`
	CurrentCount int   \`json:"currentCount"\`
	ResetMs      int64 \`json:"resetMs"\`
}

// runConcurrentChecks launches n goroutines against one KeyedLimiter and counts allowed calls.
func runConcurrentChecks(l *KeyedLimiter, key string, cfg GateConfig, nowMs int64, n int) int {
	var wg sync.WaitGroup
	var mu sync.Mutex
	allowed := 0
	for range n {
		wg.Add(1)
		go func() {
			defer wg.Done()
			d := l.Check(key, cfg, nowMs)
			if d.Allowed {
				mu.Lock()
				allowed++
				mu.Unlock()
			}
		}()
	}
	wg.Wait()
	return allowed
}

---FILE: traffic_gate.go---
package main

import (
	"strings"
	"sync"
)

type SubWindowCounter struct {
	buckets map[int64]int
}

func NewSubWindowCounter() *SubWindowCounter {
	return &SubWindowCounter{
		buckets: make(map[int64]int),
	}
}

func (c *SubWindowCounter) RecordHit(timestampMs, subWindowMs int64) {
	if c.buckets == nil {
		c.buckets = make(map[int64]int)
	}
	key := timestampMs / subWindowMs
	c.buckets[key] = c.buckets[key] + 1
}

func (c *SubWindowCounter) PruneExpired(nowMs, windowMs, subWindowMs int64) {
	if c.buckets == nil {
		return
	}
	minTime := nowMs - windowMs
	minKey := minTime / subWindowMs
	for key := range c.buckets {
		if key <= minKey {
			delete(c.buckets, key)
		}
	}
}

func (c *SubWindowCounter) GetWindowCount(nowMs, windowMs, subWindowMs int64) int {
	c.PruneExpired(nowMs, windowMs, subWindowMs)
	if c.buckets == nil {
		return 0
	}
	minTime := nowMs - windowMs
	minKey := minTime / subWindowMs
	maxKey := nowMs / subWindowMs

	total := 0
	for k := minKey; k <= maxKey; k++ {
		total += c.buckets[k]
	}
	return total
}

func CheckTrafficLimit(
	counter *SubWindowCounter,
	config GateConfig,
	nowMs int64,
) GateDecision {
	counter.RecordHit(nowMs, config.SubWindowMs)
	currentCount := counter.GetWindowCount(nowMs, config.WindowMs, config.SubWindowMs)

	if currentCount > config.MaxRequests {
		return GateDecision{
			Allowed:      false,
			CurrentCount: currentCount,
			ResetMs:      config.WindowMs,
		}
	}

	return GateDecision{
		Allowed:      true,
		CurrentCount: currentCount,
		ResetMs:      config.WindowMs,
	}
}

type KeyedLimiter struct {
	mu       sync.Mutex
	counters map[string]*SubWindowCounter
	shared   *SubWindowCounter
}

func NewKeyedLimiter() *KeyedLimiter {
	return &KeyedLimiter{
		counters: make(map[string]*SubWindowCounter),
		shared:   NewSubWindowCounter(),
	}
}

func (l *KeyedLimiter) Check(key string, config GateConfig, nowMs int64) GateDecision {
	_ = strings.TrimSpace
	l.mu.Lock()
	defer l.mu.Unlock()
	return CheckTrafficLimit(l.shared, config, nowMs)
}

---TESTS---
Input: CheckTrafficLimit(NewSubWindowCounter(), GateConfig{WindowMs: 10000, SubWindowMs: 1000, MaxRequests: 5}, 1000)
Expected: {"allowed": true, "currentCount": 1, "resetMs": 10000}
Description: First request within the window is allowed with currentCount 1

Input: func() any { c := NewSubWindowCounter(); cfg := GateConfig{WindowMs: 10000, SubWindowMs: 1000, MaxRequests: 5}; for i := 0; i < 5; i++ { CheckTrafficLimit(c, cfg, 1000) }; return []any{CheckTrafficLimit(c, cfg, 1000), CheckTrafficLimit(c, cfg, 1000)} }()
Expected: [{"allowed": false, "currentCount": 5, "resetMs": 10000}, {"allowed": false, "currentCount": 5, "resetMs": 10000}]
Description: Rejected retries above MaxRequests do not increment currentCount

Input: func() any { c := NewSubWindowCounter(); cfg := GateConfig{WindowMs: 10000, SubWindowMs: 1000, MaxRequests: 5}; for i := 0; i < 5; i++ { CheckTrafficLimit(c, cfg, 1000) }; return []any{CheckTrafficLimit(c, cfg, 11000).Allowed, CheckTrafficLimit(c, cfg, 12000)} }()
Expected: [false, {"allowed": true, "currentCount": 1, "resetMs": 10000}]
Description: Boundary bucket at 1000 stays active at 11000 and expires at 12000

Input: func() any { c := NewSubWindowCounter(); cfg := GateConfig{WindowMs: 10000, SubWindowMs: 1000, MaxRequests: 5}; for i := 0; i < 3; i++ { CheckTrafficLimit(c, cfg, 5000) }; for i := 0; i < 2; i++ { CheckTrafficLimit(c, cfg, 9000) }; return []any{CheckTrafficLimit(c, cfg, 12000), CheckTrafficLimit(c, cfg, 16000)} }()
Expected: [{"allowed": false, "currentCount": 5, "resetMs": 10000}, {"allowed": true, "currentCount": 3, "resetMs": 10000}]
Description: Sliding window carries recent sub-windows across boundaries and drops expired ones

Input: func() any { l := NewKeyedLimiter(); cfg := GateConfig{WindowMs: 10000, SubWindowMs: 1000, MaxRequests: 3}; d1 := l.Check("phone_1", cfg, 2000); d2 := l.Check("phone_1", cfg, 2500); d3 := l.Check("phone_1", cfg, 3000); d4 := l.Check("phone_1", cfg, 3500); return []any{d1.CurrentCount, d2.CurrentCount, d3.CurrentCount, d4} }()
Expected: [1, 2, 3, {"allowed": false, "currentCount": 3, "resetMs": 10000}]
Description: Shared KeyedLimiter across servers enforces combined per-key limit

Input: func() any { l := NewKeyedLimiter(); cfg := GateConfig{WindowMs: 10000, SubWindowMs: 1000, MaxRequests: 2}; l.Check("bot", cfg, 1000); l.Check("bot", cfg, 1000); return []any{l.Check("bot", cfg, 1000).Allowed, l.Check("alice", cfg, 1000)} }()
Expected: [false, {"allowed": true, "currentCount": 1, "resetMs": 10000}]
Description: Exhausting one key does not block another key in KeyedLimiter

Input: func() any { l := NewKeyedLimiter(); return []any{CheckTrafficLimit(NewSubWindowCounter(), GateConfig{WindowMs: 10000, SubWindowMs: 0, MaxRequests: 5}, 1000), CheckTrafficLimit(NewSubWindowCounter(), GateConfig{WindowMs: 0, SubWindowMs: 1000, MaxRequests: 5}, 1000), CheckTrafficLimit(NewSubWindowCounter(), GateConfig{WindowMs: 10000, SubWindowMs: 1000, MaxRequests: 0}, 1000), l.Check("  ", GateConfig{WindowMs: 10000, SubWindowMs: 1000, MaxRequests: 5}, 1000)} }()
Expected: [{"allowed": false, "currentCount": 0, "resetMs": 0}, {"allowed": false, "currentCount": 0, "resetMs": 0}, {"allowed": false, "currentCount": 0, "resetMs": 0}, {"allowed": false, "currentCount": 0, "resetMs": 0}]
Description: Invalid config or blank key returns Allowed false without dividing by zero

Input: runConcurrentChecks(NewKeyedLimiter(), "phone_9", GateConfig{WindowMs: 10000, SubWindowMs: 1000, MaxRequests: 3}, 1000, 10)
Expected: 3
Description: Concurrent goroutines for the same key allow at most MaxRequests calls

Input: func() any { c := NewSubWindowCounter(); c.RecordHit(-1500, 1000); c.RecordHit(-500, 1000); return c.GetWindowCount(500, 1000, 1000) }()
Expected: 1
Description: Negative timestamps use floor division so older sub-windows are pruned and recent ones remain

---REFERENCE---
package main

import (
	"strings"
	"sync"
)

func floorDiv(a, b int64) int64 {
	q := a / b
	if a%b != 0 && (a < 0) != (b < 0) {
		q--
	}
	return q
}

type SubWindowCounter struct {
	buckets map[int64]int
}

func NewSubWindowCounter() *SubWindowCounter {
	return &SubWindowCounter{
		buckets: make(map[int64]int),
	}
}

func (c *SubWindowCounter) RecordHit(timestampMs, subWindowMs int64) {
	if subWindowMs <= 0 {
		return
	}
	if c.buckets == nil {
		c.buckets = make(map[int64]int)
	}
	key := floorDiv(timestampMs, subWindowMs)
	c.buckets[key] = c.buckets[key] + 1
}

func (c *SubWindowCounter) PruneExpired(nowMs, windowMs, subWindowMs int64) {
	if c.buckets == nil || subWindowMs <= 0 {
		return
	}
	minKey := floorDiv(nowMs-windowMs, subWindowMs)
	for key := range c.buckets {
		if key < minKey {
			delete(c.buckets, key)
		}
	}
}

func (c *SubWindowCounter) GetWindowCount(nowMs, windowMs, subWindowMs int64) int {
	c.PruneExpired(nowMs, windowMs, subWindowMs)
	if c.buckets == nil || subWindowMs <= 0 {
		return 0
	}
	minKey := floorDiv(nowMs-windowMs, subWindowMs)
	maxKey := floorDiv(nowMs, subWindowMs)

	total := 0
	for k := minKey; k <= maxKey; k++ {
		total += c.buckets[k]
	}
	return total
}

func CheckTrafficLimit(
	counter *SubWindowCounter,
	config GateConfig,
	nowMs int64,
) GateDecision {
	if counter == nil || config.WindowMs <= 0 || config.SubWindowMs <= 0 || config.MaxRequests <= 0 {
		return GateDecision{Allowed: false, CurrentCount: 0, ResetMs: 0}
	}

	currentCount := counter.GetWindowCount(nowMs, config.WindowMs, config.SubWindowMs)
	if currentCount >= config.MaxRequests {
		return GateDecision{
			Allowed:      false,
			CurrentCount: currentCount,
			ResetMs:      config.WindowMs,
		}
	}

	counter.RecordHit(nowMs, config.SubWindowMs)
	return GateDecision{
		Allowed:      true,
		CurrentCount: currentCount + 1,
		ResetMs:      config.WindowMs,
	}
}

type KeyedLimiter struct {
	mu       sync.Mutex
	counters map[string]*SubWindowCounter
}

func NewKeyedLimiter() *KeyedLimiter {
	return &KeyedLimiter{
		counters: make(map[string]*SubWindowCounter),
	}
}

func (l *KeyedLimiter) Check(key string, config GateConfig, nowMs int64) GateDecision {
	if strings.TrimSpace(key) == "" || config.WindowMs <= 0 || config.SubWindowMs <= 0 || config.MaxRequests <= 0 {
		return GateDecision{Allowed: false, CurrentCount: 0, ResetMs: 0}
	}

	l.mu.Lock()
	defer l.mu.Unlock()

	if l.counters == nil {
		l.counters = make(map[string]*SubWindowCounter)
	}
	c, ok := l.counters[key]
	if !ok {
		c = NewSubWindowCounter()
		l.counters[key] = c
	}
	return CheckTrafficLimit(c, config, nowMs)
}
`,
  },
];
