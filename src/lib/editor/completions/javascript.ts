import type { StdlibEntry } from './types';

export const JS_TS_STDLIB: StdlibEntry[] = [
  // Array static & instance
  { owner: 'Array', label: 'from', signature: 'Array.from<T>(iterable, mapFn?)', doc: 'Creates a new shallow-copied Array from an iterable or array-like value.', kind: 'function' },
  { owner: 'Array', label: 'isArray', signature: 'Array.isArray(value): boolean', doc: 'Returns true if the passed value is an Array.', kind: 'function' },
  { owner: 'instance', label: 'map', signature: 'arr.map((item, idx) => next)', doc: 'Transforms every element and returns a new array of the same length.', kind: 'method' },
  { owner: 'instance', label: 'filter', signature: 'arr.filter((item, idx) => boolean)', doc: 'Returns a new array containing only elements that pass the predicate.', kind: 'method' },
  { owner: 'instance', label: 'reduce', signature: 'arr.reduce((acc, item) => nextAcc, init)', doc: 'Reduces array elements left-to-right into a single accumulated value.', kind: 'method' },
  { owner: 'instance', label: 'find', signature: 'arr.find((item) => boolean)', doc: 'Returns the first element matching the predicate, or undefined.', kind: 'method' },
  { owner: 'instance', label: 'some', signature: 'arr.some((item) => boolean): boolean', doc: 'Returns true if at least one element satisfies the predicate.', kind: 'method' },
  { owner: 'instance', label: 'every', signature: 'arr.every((item) => boolean): boolean', doc: 'Returns true if all elements satisfy the predicate.', kind: 'method' },
  { owner: 'instance', label: 'flatMap', signature: 'arr.flatMap((item) => U | U[])', doc: 'Maps each element and flattens the result by one level.', kind: 'method' },
  { owner: 'instance', label: 'includes', signature: 'arr.includes(value, fromIndex?): boolean', doc: 'Checks whether an array or string contains the given value.', kind: 'method' },
  { owner: 'instance', label: 'sort', signature: 'arr.sort((a, b) => number)', doc: 'Sorts array elements in place using the comparator function.', kind: 'method' },
  { owner: 'instance', label: 'slice', signature: 'slice(start?, end?)', doc: 'Returns a shallow copy of a portion without mutating the original.', kind: 'method' },
  { owner: 'instance', label: 'splice', signature: 'arr.splice(start, deleteCount?, ...items)', doc: 'Removes or replaces elements in place and returns deleted items.', kind: 'method' },
  { owner: 'instance', label: 'push', signature: 'arr.push(...items): number', doc: 'Appends one or more elements to the end and returns the new length.', kind: 'method' },
  { owner: 'instance', label: 'join', signature: 'arr.join(separator?): string', doc: 'Joins all array elements into a single string.', kind: 'method' },

  // String
  { owner: 'String', label: 'fromCharCode', signature: 'String.fromCharCode(...codes)', doc: 'Creates a string from UTF-16 code units.', kind: 'function' },
  { owner: 'instance', label: 'split', signature: 'str.split(separator, limit?): string[]', doc: 'Splits a string into an array of substrings by separator.', kind: 'method' },
  { owner: 'instance', label: 'trim', signature: 'str.trim(): string', doc: 'Removes leading and trailing whitespace characters.', kind: 'method' },
  { owner: 'instance', label: 'replace', signature: 'str.replace(pattern, replacement): string', doc: 'Replaces the first match (or all with /g) in the string.', kind: 'method' },
  { owner: 'instance', label: 'replaceAll', signature: 'str.replaceAll(pattern, replacement): string', doc: 'Replaces every occurrence of pattern in the string.', kind: 'method' },
  { owner: 'instance', label: 'startsWith', signature: 'str.startsWith(prefix, pos?): boolean', doc: 'Checks whether the string starts with the specified prefix.', kind: 'method' },
  { owner: 'instance', label: 'endsWith', signature: 'str.endsWith(suffix, length?): boolean', doc: 'Checks whether the string ends with the specified suffix.', kind: 'method' },
  { owner: 'instance', label: 'toLowerCase', signature: 'str.toLowerCase(): string', doc: 'Returns the string converted to lowercase.', kind: 'method' },
  { owner: 'instance', label: 'toUpperCase', signature: 'str.toUpperCase(): string', doc: 'Returns the string converted to uppercase.', kind: 'method' },
  { owner: 'instance', label: 'padStart', signature: 'str.padStart(len, fill?): string', doc: 'Pads the start of the string until it reaches target length.', kind: 'method' },
  { owner: 'instance', label: 'match', signature: 'str.match(regexp)', doc: 'Retrieves the result of matching a string against a RegExp.', kind: 'method' },

  // Object
  { owner: 'Object', label: 'keys', signature: 'Object.keys(obj): string[]', doc: 'Returns an array of own enumerable string property names.', kind: 'function' },
  { owner: 'Object', label: 'values', signature: 'Object.values<T>(obj): T[]', doc: 'Returns an array of own enumerable property values.', kind: 'function' },
  { owner: 'Object', label: 'entries', signature: 'Object.entries<T>(obj): [string, T][]', doc: 'Returns an array of own enumerable [key, value] pairs.', kind: 'function' },
  { owner: 'Object', label: 'fromEntries', signature: 'Object.fromEntries(entries)', doc: 'Transforms a list of key-value pairs into an object.', kind: 'function' },
  { owner: 'Object', label: 'assign', signature: 'Object.assign(target, ...sources)', doc: 'Copies own enumerable properties from sources into target.', kind: 'function' },
  { owner: 'Object', label: 'hasOwn', signature: 'Object.hasOwn(obj, prop): boolean', doc: 'Safely checks whether obj has prop as its own property.', kind: 'function' },
  { owner: 'Object', label: 'freeze', signature: 'Object.freeze<T>(obj): Readonly<T>', doc: 'Prevents new properties from being added or existing ones changed.', kind: 'function' },

  // Map & Set
  { owner: 'Map', label: 'groupBy', signature: 'Map.groupBy(items, keySelector)', doc: 'Groups iterable elements into a Map keyed by selector result.', kind: 'function' },
  { owner: 'instance', label: 'get', signature: 'map.get(key): V | undefined', doc: 'Returns the value associated with key in the Map, or undefined.', kind: 'method' },
  { owner: 'instance', label: 'set', signature: 'map.set(key, value): this', doc: 'Adds or updates an entry in the Map.', kind: 'method' },
  { owner: 'instance', label: 'has', signature: 'collection.has(key): boolean', doc: 'Returns true if key/value exists in the Map or Set.', kind: 'method' },
  { owner: 'instance', label: 'delete', signature: 'collection.delete(key): boolean', doc: 'Removes the specified entry from the Map or Set.', kind: 'method' },
  { owner: 'instance', label: 'add', signature: 'set.add(value): this', doc: 'Inserts a unique value into the Set.', kind: 'method' },
  { owner: 'instance', label: 'clear', signature: 'collection.clear(): void', doc: 'Removes all entries from the Map or Set.', kind: 'method' },
  { owner: 'instance', label: 'size', signature: 'collection.size: number', doc: 'Number of entries currently in the Map or Set.', kind: 'property' },

  // Promise
  { owner: 'Promise', label: 'all', signature: 'Promise.all(promises)', doc: 'Resolves with all values, or rejects on the first rejection.', kind: 'function' },
  { owner: 'Promise', label: 'allSettled', signature: 'Promise.allSettled(promises)', doc: 'Waits for all promises and returns each fulfilled/rejected outcome.', kind: 'function' },
  { owner: 'Promise', label: 'race', signature: 'Promise.race(promises)', doc: 'Settles with the outcome of the first promise that settles.', kind: 'function' },
  { owner: 'Promise', label: 'any', signature: 'Promise.any(promises)', doc: 'Resolves with the first fulfilled promise, or AggregateError if all fail.', kind: 'function' },
  { owner: 'Promise', label: 'resolve', signature: 'Promise.resolve(value)', doc: 'Returns a Promise resolved with the given value.', kind: 'function' },
  { owner: 'Promise', label: 'reject', signature: 'Promise.reject(reason)', doc: 'Returns a Promise rejected with the given reason.', kind: 'function' },

  // JSON
  { owner: 'JSON', label: 'parse', signature: 'JSON.parse(text, reviver?)', doc: 'Parses a JSON string into a JavaScript value.', kind: 'function' },
  { owner: 'JSON', label: 'stringify', signature: 'JSON.stringify(value, replacer?, space?)', doc: 'Serializes a JavaScript value to a JSON string.', kind: 'function' },

  // Math
  { owner: 'Math', label: 'max', signature: 'Math.max(...values): number', doc: 'Returns the largest of zero or more numbers.', kind: 'function' },
  { owner: 'Math', label: 'min', signature: 'Math.min(...values): number', doc: 'Returns the smallest of zero or more numbers.', kind: 'function' },
  { owner: 'Math', label: 'floor', signature: 'Math.floor(x): number', doc: 'Rounds down to the greatest integer less than or equal to x.', kind: 'function' },
  { owner: 'Math', label: 'ceil', signature: 'Math.ceil(x): number', doc: 'Rounds up to the smallest integer greater than or equal to x.', kind: 'function' },
  { owner: 'Math', label: 'round', signature: 'Math.round(x): number', doc: 'Rounds to the nearest integer.', kind: 'function' },
  { owner: 'Math', label: 'abs', signature: 'Math.abs(x): number', doc: 'Returns the absolute value of x.', kind: 'function' },
  { owner: 'Math', label: 'trunc', signature: 'Math.trunc(x): number', doc: 'Returns the integer part of a number by removing fractional digits.', kind: 'function' },

  // Date
  { owner: 'Date', label: 'now', signature: 'Date.now(): number', doc: 'Returns current epoch milliseconds since 1970-01-01T00:00:00Z.', kind: 'function' },
  { owner: 'Date', label: 'parse', signature: 'Date.parse(dateString): number', doc: 'Parses a date string and returns epoch milliseconds or NaN.', kind: 'function' },
  { owner: 'instance', label: 'toISOString', signature: 'date.toISOString(): string', doc: 'Formats the Date as a UTC ISO-8601 string.', kind: 'method' },
  { owner: 'instance', label: 'getTime', signature: 'date.getTime(): number', doc: 'Returns the numeric timestamp in epoch milliseconds.', kind: 'method' },

  // Global namespaces
  { owner: 'global', label: 'Array', signature: 'Array<T>', doc: 'Built-in list constructor and array utilities.', kind: 'class' },
  { owner: 'global', label: 'String', signature: 'String', doc: 'Built-in UTF-16 string constructor and helpers.', kind: 'class' },
  { owner: 'global', label: 'Object', signature: 'Object', doc: 'Base object constructor and static inspection helpers.', kind: 'class' },
  { owner: 'global', label: 'Map', signature: 'new Map<K, V>()', doc: 'Ordered key-value map supporting any key type.', kind: 'class' },
  { owner: 'global', label: 'Set', signature: 'new Set<T>()', doc: 'Collection of unique values in insertion order.', kind: 'class' },
  { owner: 'global', label: 'Promise', signature: 'new Promise<T>(executor)', doc: 'Represents the eventual completion or failure of an async operation.', kind: 'class' },
  { owner: 'global', label: 'JSON', signature: 'JSON', doc: 'Standard JSON serialization and parsing namespace.', kind: 'namespace' },
  { owner: 'global', label: 'Math', signature: 'Math', doc: 'Standard mathematical constants and functions.', kind: 'namespace' },
  { owner: 'global', label: 'Date', signature: 'new Date(value?)', doc: 'Represents a single instant in time in epoch milliseconds.', kind: 'class' },
];
