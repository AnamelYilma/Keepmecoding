import type { StdlibEntry } from './types';

export const PYTHON_STDLIB: StdlibEntry[] = [
  // str methods
  { owner: 'instance', label: 'strip', signature: 's.strip(chars=None) -> str', doc: 'Removes leading and trailing whitespace or specified characters.', kind: 'method' },
  { owner: 'instance', label: 'split', signature: 's.split(sep=None, maxsplit=-1) -> list[str]', doc: 'Splits string into a list of substrings by delimiter.', kind: 'method' },
  { owner: 'instance', label: 'join', signature: 'sep.join(iterable) -> str', doc: 'Concatenates iterable strings using sep between elements.', kind: 'method' },
  { owner: 'instance', label: 'replace', signature: 's.replace(old, new, count=-1) -> str', doc: 'Returns a copy with occurrences of old replaced by new.', kind: 'method' },
  { owner: 'instance', label: 'startswith', signature: 's.startswith(prefix) -> bool', doc: 'Returns True if string starts with prefix or tuple of prefixes.', kind: 'method' },
  { owner: 'instance', label: 'endswith', signature: 's.endswith(suffix) -> bool', doc: 'Returns True if string ends with suffix or tuple of suffixes.', kind: 'method' },
  { owner: 'instance', label: 'lower', signature: 's.lower() -> str', doc: 'Returns a copy of the string converted to lowercase.', kind: 'method' },
  { owner: 'instance', label: 'upper', signature: 's.upper() -> str', doc: 'Returns a copy of the string converted to uppercase.', kind: 'method' },
  { owner: 'instance', label: 'find', signature: 's.find(sub, start=0, end=None) -> int', doc: 'Returns lowest index of sub or -1 if not found.', kind: 'method' },
  { owner: 'instance', label: 'isdigit', signature: 's.isdigit() -> bool', doc: 'Returns True if all characters are digits and string is non-empty.', kind: 'method' },
  { owner: 'instance', label: 'encode', signature: 's.encode(encoding="utf-8") -> bytes', doc: 'Encodes the string into a bytes object.', kind: 'method' },

  // list methods
  { owner: 'instance', label: 'append', signature: 'lst.append(item) -> None', doc: 'Appends a single element to the end of the list in place.', kind: 'method' },
  { owner: 'instance', label: 'extend', signature: 'lst.extend(iterable) -> None', doc: 'Appends all items from iterable to the end of the list.', kind: 'method' },
  { owner: 'instance', label: 'pop', signature: 'collection.pop(key_or_index?)', doc: 'Removes and returns an element by index (list) or key (dict/set).', kind: 'method' },
  { owner: 'instance', label: 'sort', signature: 'lst.sort(*, key=None, reverse=False)', doc: 'Sorts the list in place using Timsort.', kind: 'method' },
  { owner: 'instance', label: 'insert', signature: 'lst.insert(index, item) -> None', doc: 'Inserts an item before the specified index.', kind: 'method' },

  // dict methods
  { owner: 'instance', label: 'get', signature: 'd.get(key, default=None)', doc: 'Returns value for key if present, otherwise default.', kind: 'method' },
  { owner: 'instance', label: 'items', signature: 'd.items() -> ItemsView', doc: 'Returns a view of (key, value) pairs in the dictionary.', kind: 'method' },
  { owner: 'instance', label: 'keys', signature: 'd.keys() -> KeysView', doc: 'Returns a view of all keys in the dictionary.', kind: 'method' },
  { owner: 'instance', label: 'values', signature: 'd.values() -> ValuesView', doc: 'Returns a view of all values in the dictionary.', kind: 'method' },
  { owner: 'instance', label: 'setdefault', signature: 'd.setdefault(key, default=None)', doc: 'Returns key value if present, else inserts key with default.', kind: 'method' },
  { owner: 'instance', label: 'update', signature: 'collection.update(other) -> None', doc: 'Merges key-value pairs (dict) or elements (set) in place.', kind: 'method' },

  // set methods
  { owner: 'instance', label: 'add', signature: 's.add(elem) -> None', doc: 'Adds element to the set if not already present.', kind: 'method' },
  { owner: 'instance', label: 'discard', signature: 's.discard(elem) -> None', doc: 'Removes element from set if present without raising KeyError.', kind: 'method' },
  { owner: 'instance', label: 'remove', signature: 'collection.remove(elem) -> None', doc: 'Removes element; raises KeyError/ValueError if missing.', kind: 'method' },
  { owner: 'instance', label: 'union', signature: 's.union(*others) -> set', doc: 'Returns a new set containing elements from all sets.', kind: 'method' },
  { owner: 'instance', label: 'intersection', signature: 's.intersection(*others) -> set', doc: 'Returns a new set with elements common to all sets.', kind: 'method' },

  // re module
  { owner: 're', label: 'compile', signature: 're.compile(pattern, flags=0)', doc: 'Compiles a regular expression pattern into a Pattern object.', kind: 'function' },
  { owner: 're', label: 'match', signature: 're.match(pattern, string, flags=0)', doc: 'Matches pattern only at the beginning of the string.', kind: 'function' },
  { owner: 're', label: 'search', signature: 're.search(pattern, string, flags=0)', doc: 'Scans string for the first location where pattern matches.', kind: 'function' },
  { owner: 're', label: 'findall', signature: 're.findall(pattern, string, flags=0)', doc: 'Returns all non-overlapping matches of pattern as a list.', kind: 'function' },
  { owner: 're', label: 'sub', signature: 're.sub(pattern, repl, string, count=0)', doc: 'Replaces matches of pattern in string with repl.', kind: 'function' },

  // json module
  { owner: 'json', label: 'loads', signature: 'json.loads(s: str | bytes)', doc: 'Deserializes a JSON string into Python objects.', kind: 'function' },
  { owner: 'json', label: 'dumps', signature: 'json.dumps(obj, *, indent=None) -> str', doc: 'Serializes a Python object into a JSON formatted string.', kind: 'function' },
  { owner: 'json', label: 'JSONDecodeError', signature: 'json.JSONDecodeError', doc: 'Exception raised when JSON input cannot be decoded.', kind: 'class' },

  // datetime module
  { owner: 'datetime', label: 'datetime', signature: 'datetime.datetime(year, month, day, ...)', doc: 'Combined date and time object class.', kind: 'class' },
  { owner: 'datetime', label: 'timedelta', signature: 'datetime.timedelta(days=0, seconds=0, ...)', doc: 'Represents a duration between two dates or times.', kind: 'class' },
  { owner: 'datetime', label: 'timezone', signature: 'datetime.timezone(offset)', doc: 'Fixed-offset tzinfo implementation such as timezone.utc.', kind: 'class' },
  { owner: 'datetime', label: 'now', signature: 'datetime.now(tz=None)', doc: 'Returns current local or timezone-aware datetime.', kind: 'function' },
  { owner: 'datetime', label: 'fromisoformat', signature: 'datetime.fromisoformat(date_string)', doc: 'Parses an ISO-8601 date or datetime string.', kind: 'function' },
  { owner: 'datetime', label: 'fromtimestamp', signature: 'datetime.fromtimestamp(ts, tz=None)', doc: 'Converts POSIX timestamp seconds into a datetime.', kind: 'function' },
  { owner: 'datetime', label: 'utc', signature: 'timezone.utc', doc: 'Singleton UTC timezone constant.', kind: 'constant' },

  // Modules & builtins
  { owner: 'global', label: 're', signature: 'import re', doc: 'Python regular expression matching and substitution module.', kind: 'namespace' },
  { owner: 'global', label: 'json', signature: 'import json', doc: 'JSON encoder and decoder module.', kind: 'namespace' },
  { owner: 'global', label: 'datetime', signature: 'import datetime', doc: 'Date, time, duration, and timezone types.', kind: 'namespace' },
  { owner: 'global', label: 'enumerate', signature: 'enumerate(iterable, start=0)', doc: 'Yields (index, value) pairs while iterating.', kind: 'function' },
  { owner: 'global', label: 'sorted', signature: 'sorted(iterable, *, key=None, reverse=False)', doc: 'Returns a new sorted list from the items in iterable.', kind: 'function' },
  { owner: 'global', label: 'isinstance', signature: 'isinstance(obj, class_or_tuple) -> bool', doc: 'Checks whether obj is an instance of class_or_tuple.', kind: 'function' },
];
