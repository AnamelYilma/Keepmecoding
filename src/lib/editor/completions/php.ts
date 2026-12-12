import type { StdlibEntry } from './types';

export const PHP_STDLIB: StdlibEntry[] = [
  // String functions
  { owner: 'global', label: 'trim', signature: 'trim(string $str, string $chars = " \\n\\r\\t\\v\\x00"): string', doc: 'Strips whitespace or specified characters from both ends.', kind: 'function' },
  { owner: 'global', label: 'explode', signature: 'explode(string $separator, string $str): array', doc: 'Splits a string by a non-empty separator into an array.', kind: 'function' },
  { owner: 'global', label: 'implode', signature: 'implode(string $separator, array $array): string', doc: 'Joins array elements with a separator string.', kind: 'function' },
  { owner: 'global', label: 'str_contains', signature: 'str_contains(string $haystack, string $needle): bool', doc: 'Checks whether haystack contains needle (PHP 8+).', kind: 'function' },
  { owner: 'global', label: 'str_starts_with', signature: 'str_starts_with(string $haystack, string $needle): bool', doc: 'Checks whether haystack starts with needle (PHP 8+).', kind: 'function' },
  { owner: 'global', label: 'str_ends_with', signature: 'str_ends_with(string $haystack, string $needle): bool', doc: 'Checks whether haystack ends with needle (PHP 8+).', kind: 'function' },
  { owner: 'global', label: 'substr', signature: 'substr(string $str, int $offset, ?int $length = null): string', doc: 'Returns the byte-indexed portion of a string.', kind: 'function' },
  { owner: 'global', label: 'mb_strtolower', signature: 'mb_strtolower(string $str, ?string $encoding = null): string', doc: 'Converts a multibyte UTF-8 string to lowercase.', kind: 'function' },
  { owner: 'global', label: 'preg_replace', signature: 'preg_replace(string $pattern, string $replacement, string $subject)', doc: 'Performs a PCRE regular expression search and replace.', kind: 'function' },
  { owner: 'global', label: 'preg_match', signature: 'preg_match(string $pattern, string $subject, array &$matches = null): int|false', doc: 'Matches a PCRE pattern against subject and fills matches.', kind: 'function' },

  // Array functions
  { owner: 'global', label: 'array_map', signature: 'array_map(?callable $callback, array $array): array', doc: 'Applies callback to every element and returns a new array.', kind: 'function' },
  { owner: 'global', label: 'array_filter', signature: 'array_filter(array $array, ?callable $callback = null): array', doc: 'Filters array elements keeping keys for items returning true.', kind: 'function' },
  { owner: 'global', label: 'array_reduce', signature: 'array_reduce(array $array, callable $callback, mixed $initial = null)', doc: 'Iteratively reduces an array to a single value.', kind: 'function' },
  { owner: 'global', label: 'array_key_exists', signature: 'array_key_exists(int|string $key, array $array): bool', doc: 'Checks if key exists in array even when its value is null.', kind: 'function' },
  { owner: 'global', label: 'array_values', signature: 'array_values(array $array): array', doc: 'Re-indexes all values of an array starting from 0.', kind: 'function' },
  { owner: 'global', label: 'array_unique', signature: 'array_unique(array $array, int $flags = SORT_STRING): array', doc: 'Removes duplicate values from an array.', kind: 'function' },
  { owner: 'global', label: 'usort', signature: 'usort(array &$array, callable $callback): true', doc: 'Sorts an array in place using a comparison callback.', kind: 'function' },
  { owner: 'global', label: 'in_array', signature: 'in_array(mixed $needle, array $haystack, bool $strict = false): bool', doc: 'Checks if a value exists in an array (pass true for strict ===).', kind: 'function' },
  { owner: 'global', label: 'count', signature: 'count(Countable|array $value): int', doc: 'Counts all elements in an array or Countable object.', kind: 'function' },

  // JSON, crypto & DateTimeImmutable
  { owner: 'global', label: 'json_decode', signature: 'json_decode(string $json, ?bool $associative = null, ...)', doc: 'Decodes a JSON string into PHP values or associative arrays.', kind: 'function' },
  { owner: 'global', label: 'json_encode', signature: 'json_encode(mixed $value, int $flags = 0): string|false', doc: 'Returns the JSON representation of a value.', kind: 'function' },
  { owner: 'global', label: 'hash_equals', signature: 'hash_equals(string $known_string, string $user_string): bool', doc: 'Compares two strings in constant time to prevent timing attacks.', kind: 'function' },
  { owner: 'global', label: 'DateTimeImmutable', signature: 'new DateTimeImmutable(string $datetime = "now")', doc: 'Immutable date-time value object for safe time arithmetic.', kind: 'class' },
  { owner: 'DateTimeImmutable', label: 'createFromFormat', signature: 'DateTimeImmutable::createFromFormat(string $format, string $datetime)', doc: 'Parses a time string according to a specified format.', kind: 'function' },
  { owner: 'instance', label: 'getTimestamp', signature: '$dt->getTimestamp(): int', doc: 'Returns the Unix timestamp in seconds.', kind: 'method' },
  { owner: 'instance', label: 'format', signature: '$dt->format(string $format): string', doc: 'Formats the date-time according to the format string.', kind: 'method' },
];
