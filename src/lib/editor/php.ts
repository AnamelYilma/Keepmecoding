// PHP guidance: common built-in functions with signatures, keywords and snippets.
import type { Completion, CompletionContext } from '@codemirror/autocomplete';
import { phpLanguage } from '@codemirror/lang-php';
import { entry, inStringOrComment, snippet } from './complete';

const FUNCTIONS: [name: string, signature: string, doc: string][] = [
  ['strlen', 'strlen(string $string): int', 'Returns the length of the string in bytes.'],
  ['str_replace', 'str_replace(array|string $search, array|string $replace, string|array $subject, int &$count = null): string|array', 'Replaces all occurrences of the search string.'],
  ['str_contains', 'str_contains(string $haystack, string $needle): bool', 'Determines if a string contains a substring.'],
  ['str_starts_with', 'str_starts_with(string $haystack, string $needle): bool', 'Checks if a string starts with a substring.'],
  ['str_ends_with', 'str_ends_with(string $haystack, string $needle): bool', 'Checks if a string ends with a substring.'],
  ['str_pad', 'str_pad(string $string, int $length, string $pad_string = " ", int $pad_type = STR_PAD_RIGHT): string', 'Pads a string to a certain length.'],
  ['str_repeat', 'str_repeat(string $string, int $times): string', 'Repeats a string.'],
  ['str_split', 'str_split(string $string, int $length = 1): array', 'Converts a string to an array of chunks.'],
  ['strtolower', 'strtolower(string $string): string', 'Makes a string lowercase.'],
  ['strtoupper', 'strtoupper(string $string): string', 'Makes a string uppercase.'],
  ['strpos', 'strpos(string $haystack, string $needle, int $offset = 0): int|false', 'Finds the position of the first occurrence of a substring.'],
  ['substr', 'substr(string $string, int $offset, ?int $length = null): string', 'Returns part of a string.'],
  ['trim', 'trim(string $string, string $characters = " \\n\\r\\t\\v\\x00"): string', 'Strips whitespace from both ends.'],
  ['ltrim', 'ltrim(string $string, string $characters = " \\n\\r\\t\\v\\x00"): string', 'Strips whitespace from the start.'],
  ['rtrim', 'rtrim(string $string, string $characters = " \\n\\r\\t\\v\\x00"): string', 'Strips whitespace from the end.'],
  ['explode', 'explode(string $separator, string $string, int $limit = PHP_INT_MAX): array', 'Splits a string by a separator.'],
  ['implode', 'implode(string $separator, array $array): string', 'Joins array elements with a string.'],
  ['sprintf', 'sprintf(string $format, mixed ...$values): string', 'Returns a formatted string.'],
  ['preg_match', 'preg_match(string $pattern, string $subject, array &$matches = null, int $flags = 0, int $offset = 0): int|false', 'Performs a regular expression match.'],
  ['preg_replace', 'preg_replace(string|array $pattern, string|array $replacement, string|array $subject, int $limit = -1, int &$count = null): string|array|null', 'Performs a regular expression search and replace.'],
  ['htmlspecialchars', 'htmlspecialchars(string $string, int $flags = ENT_QUOTES | ENT_SUBSTITUTE | ENT_HTML401, ?string $encoding = null, bool $double_encode = true): string', 'Converts special characters to HTML entities.'],
  ['hash_equals', 'hash_equals(string $known_string, string $user_string): bool', 'Timing-attack safe string comparison.'],
  ['count', 'count(Countable|array $value, int $mode = COUNT_NORMAL): int', 'Counts all elements in an array.'],
  ['array_map', 'array_map(?callable $callback, array $array, array ...$arrays): array', 'Applies the callback to each element.'],
  ['array_filter', 'array_filter(array $array, ?callable $callback = null, int $mode = 0): array', 'Filters elements using a callback.'],
  ['array_reduce', 'array_reduce(array $array, callable $callback, mixed $initial = null): mixed', 'Reduces the array to a single value.'],
  ['array_keys', 'array_keys(array $array): array', 'Returns all the keys of an array.'],
  ['array_values', 'array_values(array $array): array', 'Returns all the values of an array.'],
  ['array_key_exists', 'array_key_exists(string|int $key, array $array): bool', 'Checks if the given key exists in the array.'],
  ['array_merge', 'array_merge(array ...$arrays): array', 'Merges one or more arrays.'],
  ['array_slice', 'array_slice(array $array, int $offset, ?int $length = null, bool $preserve_keys = false): array', 'Extracts a slice of the array.'],
  ['array_search', 'array_search(mixed $needle, array $haystack, bool $strict = false): int|string|false', 'Searches the array for a value and returns its key.'],
  ['array_unique', 'array_unique(array $array, int $flags = SORT_STRING): array', 'Removes duplicate values.'],
  ['array_push', 'array_push(array &$array, mixed ...$values): int', 'Pushes elements onto the end of the array.'],
  ['in_array', 'in_array(mixed $needle, array $haystack, bool $strict = false): bool', 'Checks if a value exists in an array.'],
  ['usort', 'usort(array &$array, callable $callback): true', 'Sorts an array by values using a comparison function.'],
  ['sort', 'sort(array &$array, int $flags = SORT_REGULAR): true', 'Sorts an array in ascending order.'],
  ['isset', 'isset(mixed $var, mixed ...$vars): bool', 'Determines if a variable is declared and not null.'],
  ['empty', 'empty(mixed $var): bool', 'Determines whether a variable is empty.'],
  ['is_string', 'is_string(mixed $value): bool', 'Finds whether the type of a variable is string.'],
  ['is_int', 'is_int(mixed $value): bool', 'Finds whether the type of a variable is integer.'],
  ['is_array', 'is_array(mixed $value): bool', 'Finds whether a variable is an array.'],
  ['is_numeric', 'is_numeric(mixed $value): bool', 'Finds whether a variable is a number or numeric string.'],
  ['intval', 'intval(mixed $value, int $base = 10): int', 'Gets the integer value of a variable.'],
  ['json_encode', 'json_encode(mixed $value, int $flags = 0, int $depth = 512): string|false', 'Returns the JSON representation of a value.'],
  ['json_decode', 'json_decode(string $json, ?bool $associative = null, int $depth = 512, int $flags = 0): mixed', 'Decodes a JSON string.'],
  ['time', 'time(): int', 'Returns the current Unix timestamp.'],
  ['microtime', 'microtime(bool $as_float = false): string|float', 'Returns the current Unix timestamp with microseconds.'],
  ['date', 'date(string $format, ?int $timestamp = null): string', 'Formats a Unix timestamp.'],
  ['max', 'max(mixed $value, mixed ...$values): mixed', 'Finds the highest value.'],
  ['min', 'min(mixed $value, mixed ...$values): mixed', 'Finds the lowest value.'],
  ['abs', 'abs(int|float $num): int|float', 'Absolute value.'],
  ['var_dump', 'var_dump(mixed $value, mixed ...$values): void', 'Dumps information about a variable.'],
  ['print_r', 'print_r(mixed $value, bool $return = false): string|true', 'Prints human-readable information about a variable.'],
];

const KEYWORDS = [
  'abstract', 'array', 'as', 'break', 'case', 'catch', 'class', 'const', 'continue', 'declare', 'default', 'echo', 'else',
  'elseif', 'enum', 'extends', 'false', 'final', 'finally', 'fn', 'for', 'foreach', 'function', 'if', 'implements',
  'instanceof', 'interface', 'match', 'namespace', 'new', 'null', 'private', 'protected', 'public', 'readonly', 'return',
  'self', 'static', 'switch', 'throw', 'trait', 'true', 'try', 'use', 'while',
].map((k) => ({ label: k, type: 'keyword' }));

const SNIPPETS: Completion[] = [
  snippet('function', 'function ${name}(${}): ${type}\n{\n\t${}\n}', 'Function'),
  snippet('class', 'class ${Name}\n{\n\tpublic function __construct(${})\n\t{\n\t}\n}', 'Class with constructor'),
  snippet('foreach', 'foreach (${items} as ${item}) {\n\t${}\n}', 'foreach loop'),
  snippet('foreachkv', 'foreach (${items} as ${key} => ${value}) {\n\t${}\n}', 'foreach with key'),
  snippet('if', 'if (${condition}) {\n\t${}\n}', 'if block'),
  snippet('trycatch', 'try {\n\t${}\n} catch (${Exception} $e) {\n\t${}\n}', 'try/catch'),
  snippet('match', 'match (${value}) {\n\t${pattern} => ${},\n\tdefault => ${},\n}', 'match expression'),
  snippet('fn', 'fn(${}) => ${}', 'Arrow function'),
];

const OPTIONS = [...FUNCTIONS.map(([n, s, d]) => entry(n, 'function', s, d)), ...KEYWORDS, ...SNIPPETS];

function phpSource(ctx: CompletionContext) {
  if (inStringOrComment(ctx)) return null;
  // Not after $var, -> or ::, where these names do not apply.
  if (ctx.matchBefore(/(\$|->|::)\w*$/)) return null;
  const word = ctx.matchBefore(/\w+$/);
  if (!word && !ctx.explicit) return null;
  return { from: word?.from ?? ctx.pos, options: OPTIONS, validFor: /^\w*$/ };
}

export const phpGuidance = (editable: boolean) => (editable ? phpLanguage.data.of({ autocomplete: phpSource }) : []);
