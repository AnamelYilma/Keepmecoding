import type { StdlibEntry } from './types';

export const GO_STDLIB: StdlibEntry[] = [
  // strings
  { owner: 'strings', label: 'Split', signature: 'strings.Split(s, sep string) []string', doc: 'Slices s into all substrings separated by sep.', kind: 'function' },
  { owner: 'strings', label: 'Join', signature: 'strings.Join(elems []string, sep string) string', doc: 'Concatenates elems into a single string separated by sep.', kind: 'function' },
  { owner: 'strings', label: 'TrimSpace', signature: 'strings.TrimSpace(s string) string', doc: 'Returns a slice of s with all leading and trailing white space removed.', kind: 'function' },
  { owner: 'strings', label: 'TrimPrefix', signature: 'strings.TrimPrefix(s, prefix string) string', doc: 'Returns s without the provided leading prefix string.', kind: 'function' },
  { owner: 'strings', label: 'HasPrefix', signature: 'strings.HasPrefix(s, prefix string) bool', doc: 'Reports whether the string s begins with prefix.', kind: 'function' },
  { owner: 'strings', label: 'HasSuffix', signature: 'strings.HasSuffix(s, suffix string) bool', doc: 'Reports whether the string s ends with suffix.', kind: 'function' },
  { owner: 'strings', label: 'Contains', signature: 'strings.Contains(s, substr string) bool', doc: 'Reports whether substr is within s.', kind: 'function' },
  { owner: 'strings', label: 'ReplaceAll', signature: 'strings.ReplaceAll(s, old, new string) string', doc: 'Replaces all non-overlapping instances of old with new.', kind: 'function' },
  { owner: 'strings', label: 'ToLower', signature: 'strings.ToLower(s string) string', doc: 'Returns s with all Unicode letters mapped to lower case.', kind: 'function' },
  { owner: 'strings', label: 'Builder', signature: 'type strings.Builder', doc: 'Efficiently builds a string using WriteString without extra copies.', kind: 'class' },

  // strconv
  { owner: 'strconv', label: 'Atoi', signature: 'strconv.Atoi(s string) (int, error)', doc: 'Parses a base-10 integer string into an int.', kind: 'function' },
  { owner: 'strconv', label: 'Itoa', signature: 'strconv.Itoa(i int) string', doc: 'Formats an integer as a base-10 string.', kind: 'function' },
  { owner: 'strconv', label: 'ParseInt', signature: 'strconv.ParseInt(s string, base, bitSize int) (int64, error)', doc: 'Interprets a string s in the given base and bit size.', kind: 'function' },
  { owner: 'strconv', label: 'ParseFloat', signature: 'strconv.ParseFloat(s string, bitSize int) (float64, error)', doc: 'Converts string s to a floating-point number.', kind: 'function' },
  { owner: 'strconv', label: 'ParseBool', signature: 'strconv.ParseBool(str string) (bool, error)', doc: 'Parses 1, t, T, TRUE, true, 0, f, F, FALSE, false.', kind: 'function' },
  { owner: 'strconv', label: 'FormatInt', signature: 'strconv.FormatInt(i int64, base int) string', doc: 'Returns the string representation of i in the given base.', kind: 'function' },

  // regexp
  { owner: 'regexp', label: 'Compile', signature: 'regexp.Compile(expr string) (*Regexp, error)', doc: 'Parses a regular expression and returns a compiled Regexp.', kind: 'function' },
  { owner: 'regexp', label: 'MustCompile', signature: 'regexp.MustCompile(str string) *Regexp', doc: 'Like Compile, but panics if the expression cannot be parsed.', kind: 'function' },
  { owner: 'regexp', label: 'MatchString', signature: 'regexp.MatchString(pattern, s string) (bool, error)', doc: 'Reports whether string s contains any match of pattern.', kind: 'function' },

  // fmt
  { owner: 'fmt', label: 'Sprintf', signature: 'fmt.Sprintf(format string, a ...any) string', doc: 'Formats according to a format specifier and returns the string.', kind: 'function' },
  { owner: 'fmt', label: 'Errorf', signature: 'fmt.Errorf(format string, a ...any) error', doc: 'Formats an error, supporting %w for error wrapping.', kind: 'function' },
  { owner: 'fmt', label: 'Println', signature: 'fmt.Println(a ...any) (int, error)', doc: 'Formats using default formats and writes to standard output.', kind: 'function' },
  { owner: 'fmt', label: 'Fscanf', signature: 'fmt.Fscanf(r io.Reader, format string, a ...any)', doc: 'Scans text read from r according to a format string.', kind: 'function' },

  // errors
  { owner: 'errors', label: 'New', signature: 'errors.New(text string) error', doc: 'Returns an error that formats as the given text.', kind: 'function' },
  { owner: 'errors', label: 'Is', signature: 'errors.Is(err, target error) bool', doc: 'Reports whether any error in err tree matches target.', kind: 'function' },
  { owner: 'errors', label: 'As', signature: 'errors.As(err error, target any) bool', doc: 'Finds the first error in err tree matching target type.', kind: 'function' },
  { owner: 'errors', label: 'Join', signature: 'errors.Join(errs ...error) error', doc: 'Combines multiple non-nil errors into a single wrapped error.', kind: 'function' },

  // sort
  { owner: 'sort', label: 'Slice', signature: 'sort.Slice(x any, less func(i, j int) bool)', doc: 'Sorts slice x using the provided less comparator function.', kind: 'function' },
  { owner: 'sort', label: 'SliceStable', signature: 'sort.SliceStable(x any, less func(i, j int) bool)', doc: 'Sorts slice x while preserving original order of equal elements.', kind: 'function' },
  { owner: 'sort', label: 'Strings', signature: 'sort.Strings(x []string)', doc: 'Sorts a slice of strings in increasing order.', kind: 'function' },
  { owner: 'sort', label: 'Ints', signature: 'sort.Ints(x []int)', doc: 'Sorts a slice of ints in increasing order.', kind: 'function' },
  { owner: 'sort', label: 'Search', signature: 'sort.Search(n int, f func(int) bool) int', doc: 'Uses binary search to find the smallest index i where f(i) is true.', kind: 'function' },

  // time
  { owner: 'time', label: 'Now', signature: 'time.Now() time.Time', doc: 'Returns the current local time with monotonic clock reading.', kind: 'function' },
  { owner: 'time', label: 'Since', signature: 'time.Since(t time.Time) time.Duration', doc: 'Returns the time elapsed since t.', kind: 'function' },
  { owner: 'time', label: 'Until', signature: 'time.Until(t time.Time) time.Duration', doc: 'Returns the duration until t.', kind: 'function' },
  { owner: 'time', label: 'Parse', signature: 'time.Parse(layout, value string) (time.Time, error)', doc: 'Parses a formatted string and returns the time value.', kind: 'function' },
  { owner: 'time', label: 'Unix', signature: 'time.Unix(sec, nsec int64) time.Time', doc: 'Returns local Time corresponding to Unix seconds and nanoseconds.', kind: 'function' },
  { owner: 'time', label: 'NewTimer', signature: 'time.NewTimer(d time.Duration) *time.Timer', doc: 'Creates a Timer that sends on its channel after duration d.', kind: 'function' },
  { owner: 'time', label: 'Second', signature: 'time.Second: time.Duration', doc: 'Duration constant representing one second.', kind: 'constant' },
  { owner: 'time', label: 'Millisecond', signature: 'time.Millisecond: time.Duration', doc: 'Duration constant representing one millisecond.', kind: 'constant' },
  { owner: 'time', label: 'RFC3339', signature: 'time.RFC3339: string', doc: 'Standard ISO-8601/RFC3339 timestamp layout string.', kind: 'constant' },

  // maps
  { owner: 'maps', label: 'Clone', signature: 'maps.Clone[M ~map[K]V](m M) M', doc: 'Returns a shallow copy of map m.', kind: 'function' },
  { owner: 'maps', label: 'Equal', signature: 'maps.Equal[M1, M2 ~map[K]V](m1 M1, m2 M2) bool', doc: 'Reports whether two maps contain the same key/value pairs.', kind: 'function' },
  { owner: 'maps', label: 'DeleteFunc', signature: 'maps.DeleteFunc(m M, del func(K, V) bool)', doc: 'Deletes any key/value pairs from m for which del returns true.', kind: 'function' },
  { owner: 'maps', label: 'Keys', signature: 'maps.Keys[M ~map[K]V](m M) iter.Seq[K]', doc: 'Returns an iterator over keys in map m.', kind: 'function' },

  // slices
  { owner: 'slices', label: 'Contains', signature: 'slices.Contains[S ~[]E, E comparable](s S, v E) bool', doc: 'Reports whether v is present in slice s.', kind: 'function' },
  { owner: 'slices', label: 'Sort', signature: 'slices.Sort[S ~[]E](x S)', doc: 'Sorts a slice of any ordered type in ascending order.', kind: 'function' },
  { owner: 'slices', label: 'SortFunc', signature: 'slices.SortFunc[S ~[]E](x S, cmp func(a, b E) int)', doc: 'Sorts slice x using a three-way comparison function.', kind: 'function' },
  { owner: 'slices', label: 'Clone', signature: 'slices.Clone[S ~[]E](s S) S', doc: 'Returns a shallow copy of the slice.', kind: 'function' },
  { owner: 'slices', label: 'Index', signature: 'slices.Index[S ~[]E, E comparable](s S, v E) int', doc: 'Returns the index of the first occurrence of v in s, or -1.', kind: 'function' },

  // Package namespaces
  { owner: 'global', label: 'strings', signature: 'package strings', doc: 'Functions to manipulate UTF-8 encoded strings.', kind: 'namespace' },
  { owner: 'global', label: 'strconv', signature: 'package strconv', doc: 'Conversions to and from string representations of basic data types.', kind: 'namespace' },
  { owner: 'global', label: 'regexp', signature: 'package regexp', doc: 'Regular expression search and replacement.', kind: 'namespace' },
  { owner: 'global', label: 'fmt', signature: 'package fmt', doc: 'Formatted I/O and error message construction.', kind: 'namespace' },
  { owner: 'global', label: 'errors', signature: 'package errors', doc: 'Functions to create, wrap, and inspect errors.', kind: 'namespace' },
  { owner: 'global', label: 'sort', signature: 'package sort', doc: 'Primitives for sorting slices and user-defined collections.', kind: 'namespace' },
  { owner: 'global', label: 'time', signature: 'package time', doc: 'Measuring and displaying time, durations, and timers.', kind: 'namespace' },
  { owner: 'global', label: 'maps', signature: 'package maps', doc: 'Generic helper functions for Go maps.', kind: 'namespace' },
  { owner: 'global', label: 'slices', signature: 'package slices', doc: 'Generic helper functions for Go slices.', kind: 'namespace' },
];
