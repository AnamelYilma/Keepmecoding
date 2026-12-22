// Python guidance on top of lang-python: builtins with signatures, and str/list/dict methods after `.`.
import type { Completion, CompletionContext } from '@codemirror/autocomplete';
import { pythonLanguage } from '@codemirror/lang-python';
import { entry, inStringOrComment, wordResult } from './complete';

const BUILTINS: [name: string, signature: string, doc: string][] = [
  ['print', 'print(*objects, sep=" ", end="\\n", file=None, flush=False)', 'Prints objects to the text stream.'],
  ['len', 'len(s) -> int', 'Returns the number of items in a container.'],
  ['range', 'range(start, stop[, step])', 'Immutable sequence of numbers.'],
  ['enumerate', 'enumerate(iterable, start=0)', 'Yields (index, item) pairs.'],
  ['zip', 'zip(*iterables, strict=False)', 'Iterates over several iterables in parallel.'],
  ['sorted', 'sorted(iterable, /, *, key=None, reverse=False) -> list', 'Returns a new sorted list.'],
  ['reversed', 'reversed(seq)', 'Returns a reverse iterator.'],
  ['isinstance', 'isinstance(object, classinfo) -> bool', 'True if object is an instance of classinfo.'],
  ['int', 'int(x=0) / int(x, base=10)', 'Converts to an integer.'],
  ['str', 'str(object="")', 'Converts to a string.'],
  ['float', 'float(x=0.0)', 'Converts to a float.'],
  ['bool', 'bool(x=False)', 'Converts to a boolean.'],
  ['list', 'list(iterable=())', 'Creates a list.'],
  ['dict', 'dict(**kwargs) / dict(mapping) / dict(iterable)', 'Creates a dictionary.'],
  ['set', 'set(iterable=())', 'Creates a set.'],
  ['tuple', 'tuple(iterable=())', 'Creates a tuple.'],
  ['min', 'min(iterable, *, key=None, default=...)', 'Returns the smallest item.'],
  ['max', 'max(iterable, *, key=None, default=...)', 'Returns the largest item.'],
  ['sum', 'sum(iterable, /, start=0)', 'Sums the items of an iterable.'],
  ['abs', 'abs(x)', 'Absolute value of a number.'],
  ['round', 'round(number, ndigits=None)', 'Rounds a number to ndigits precision.'],
  ['any', 'any(iterable) -> bool', 'True if any element is truthy.'],
  ['all', 'all(iterable) -> bool', 'True if all elements are truthy.'],
  ['map', 'map(function, iterable, *iterables)', 'Applies function to every item.'],
  ['filter', 'filter(function, iterable)', 'Items for which function returns true.'],
  ['getattr', 'getattr(object, name[, default])', 'Gets a named attribute.'],
  ['hasattr', 'hasattr(object, name) -> bool', 'True if the object has the attribute.'],
  ['open', 'open(file, mode="r", encoding=None)', 'Opens a file and returns a file object.'],
  ['input', 'input(prompt="") -> str', 'Reads a line from input.'],
  ['type', 'type(object)', 'Returns the type of an object.'],
];

// Without type inference, `.` offers str, list and dict methods together; the owner is shown in the detail.
const METHODS: [owner: string, name: string, signature: string, doc: string][] = [
  ['str', 'strip', 'str.strip(chars=None) -> str', 'Removes leading and trailing characters.'],
  ['str', 'lstrip', 'str.lstrip(chars=None) -> str', 'Removes leading characters.'],
  ['str', 'rstrip', 'str.rstrip(chars=None) -> str', 'Removes trailing characters.'],
  ['str', 'split', 'str.split(sep=None, maxsplit=-1) -> list[str]', 'Splits by sep, or by whitespace.'],
  ['str', 'join', 'str.join(iterable) -> str', 'Joins strings with this string as separator.'],
  ['str', 'lower', 'str.lower() -> str', 'Lowercase copy.'],
  ['str', 'upper', 'str.upper() -> str', 'Uppercase copy.'],
  ['str', 'replace', 'str.replace(old, new, count=-1) -> str', 'Replaces occurrences of old with new.'],
  ['str', 'startswith', 'str.startswith(prefix[, start[, end]]) -> bool', 'True if the string starts with prefix.'],
  ['str', 'endswith', 'str.endswith(suffix[, start[, end]]) -> bool', 'True if the string ends with suffix.'],
  ['str', 'find', 'str.find(sub[, start[, end]]) -> int', 'Lowest index of sub, or -1.'],
  ['str', 'format', 'str.format(*args, **kwargs) -> str', 'Formats the string.'],
  ['str', 'isdigit', 'str.isdigit() -> bool', 'True if all characters are digits.'],
  ['str', 'isalnum', 'str.isalnum() -> bool', 'True if all characters are alphanumeric.'],
  ['str', 'isalpha', 'str.isalpha() -> bool', 'True if all characters are alphabetic.'],
  ['str', 'encode', 'str.encode(encoding="utf-8", errors="strict") -> bytes', 'Encodes the string to bytes.'],
  ['str', 'removeprefix', 'str.removeprefix(prefix) -> str', 'Removes the prefix if present.'],
  ['str', 'removesuffix', 'str.removesuffix(suffix) -> str', 'Removes the suffix if present.'],
  ['list', 'append', 'list.append(x) -> None', 'Adds an item to the end.'],
  ['list', 'extend', 'list.extend(iterable) -> None', 'Appends all items from the iterable.'],
  ['list', 'insert', 'list.insert(i, x) -> None', 'Inserts an item at position i.'],
  ['list', 'remove', 'list.remove(x) -> None', 'Removes the first item equal to x.'],
  ['list', 'pop', 'list.pop(i=-1)', 'Removes and returns the item at i.'],
  ['list', 'sort', 'list.sort(*, key=None, reverse=False) -> None', 'Sorts the list in place.'],
  ['list', 'reverse', 'list.reverse() -> None', 'Reverses the list in place.'],
  ['list', 'index', 'list.index(x[, start[, end]]) -> int', 'Index of the first item equal to x.'],
  ['list', 'count', 'list.count(x) -> int', 'Number of times x appears.'],
  ['list', 'copy', 'list.copy() -> list', 'Shallow copy.'],
  ['list', 'clear', 'list.clear() -> None', 'Removes all items.'],
  ['dict', 'get', 'dict.get(key, default=None)', 'Value for key, or default.'],
  ['dict', 'items', 'dict.items()', 'View of (key, value) pairs.'],
  ['dict', 'keys', 'dict.keys()', 'View of keys.'],
  ['dict', 'values', 'dict.values()', 'View of values.'],
  ['dict', 'setdefault', 'dict.setdefault(key, default=None)', 'Value for key, inserting default if missing.'],
  ['dict', 'update', 'dict.update([other], **kwargs) -> None', 'Updates with key/value pairs from other.'],
];

const METHOD_OPTIONS: Completion[] = METHODS.map(([owner, name, signature, doc]) => ({
  ...entry(name, 'method', signature, doc),
  detail: owner,
}));
const STR_OPTIONS = METHOD_OPTIONS.filter((o) => o.detail === 'str');
const BUILTIN_OPTIONS =BUILTINS.map(([n, s, d]) => entry(n, 'function', s, d));

function pythonSource(ctx: CompletionContext) {
  if (inStringOrComment(ctx)) return null;
  const member = ctx.matchBefore(/[\w)\]"'}]\.\w*$/);
  if (member) {
    // A string literal before the dot is known to be str.
    const options = /["']/.test(member.text[0]) ? STR_OPTIONS : METHOD_OPTIONS;
    return { from: member.from + 2, options, validFor: /^\w*$/ };
  }
  return wordResult(ctx, BUILTIN_OPTIONS);
}

export const pythonGuidance = (editable: boolean) => (editable ? pythonLanguage.data.of({ autocomplete: pythonSource }) : []);
