import type { StdlibEntry } from './types';

export const RUST_STDLIB: StdlibEntry[] = [
  // Vec / String / HashMap constructors & instance methods
  { owner: 'Vec', label: 'new', signature: 'Vec::new() -> Vec<T>', doc: 'Constructs a new, empty Vec<T> without allocating yet.', kind: 'function' },
  { owner: 'Vec', label: 'with_capacity', signature: 'Vec::with_capacity(capacity: usize) -> Vec<T>', doc: 'Constructs an empty Vec<T> with pre-allocated capacity.', kind: 'function' },
  { owner: 'String', label: 'new', signature: 'String::new() -> String', doc: 'Creates a new empty heap-allocated String.', kind: 'function' },
  { owner: 'String', label: 'from', signature: 'String::from(s: &str) -> String', doc: 'Converts a string slice into an owned String.', kind: 'function' },
  { owner: 'HashMap', label: 'new', signature: 'HashMap::new() -> HashMap<K, V>', doc: 'Creates an empty HashMap.', kind: 'function' },
  { owner: 'HashSet', label: 'new', signature: 'HashSet::new() -> HashSet<T>', doc: 'Creates an empty HashSet.', kind: 'function' },

  // Instance methods (Option, Result, Iterator, Vec, String, str, HashMap)
  { owner: 'instance', label: 'unwrap_or', signature: 'opt_or_res.unwrap_or(default: T) -> T', doc: 'Returns the contained Some/Ok value or a provided default.', kind: 'method' },
  { owner: 'instance', label: 'unwrap_or_else', signature: 'opt_or_res.unwrap_or_else(f) -> T', doc: 'Returns the contained value or computes it from a closure.', kind: 'method' },
  { owner: 'instance', label: 'map_err', signature: 'res.map_err(op) -> Result<T, F>', doc: 'Transforms the Err value while leaving Ok untouched.', kind: 'method' },
  { owner: 'instance', label: 'ok_or', signature: 'opt.ok_or(err) -> Result<T, E>', doc: 'Transforms Option<T> into Result<T, E>, mapping None to Err(err).', kind: 'method' },
  { owner: 'instance', label: 'ok_or_else', signature: 'opt.ok_or_else(err_fn) -> Result<T, E>', doc: 'Lazily transforms None into Err(err_fn()).', kind: 'method' },
  { owner: 'instance', label: 'and_then', signature: 'val.and_then(f)', doc: 'Chains fallible/optional computation when present.', kind: 'method' },
  { owner: 'instance', label: 'iter', signature: 'collection.iter() -> Iter<T>', doc: 'Returns an iterator yielding shared references (&T).', kind: 'method' },
  { owner: 'instance', label: 'into_iter', signature: 'collection.into_iter()', doc: 'Consumes the collection and yields owned items (T).', kind: 'method' },
  { owner: 'instance', label: 'map', signature: 'iter.map(f) -> Map<Self, F>', doc: 'Lazily transforms each item yielded by the iterator.', kind: 'method' },
  { owner: 'instance', label: 'filter', signature: 'iter.filter(predicate) -> Filter<Self, P>', doc: 'Yields only iterator items matching the predicate.', kind: 'method' },
  { owner: 'instance', label: 'collect', signature: 'iter.collect::<B>() -> B', doc: 'Consumes an iterator into a target collection such as Vec or Result.', kind: 'method' },
  { owner: 'instance', label: 'push', signature: 'vec.push(value)', doc: 'Appends an element to the back of a Vec or String.', kind: 'method' },
  { owner: 'instance', label: 'entry', signature: 'map.entry(key) -> Entry<K, V>', doc: 'Gets an in-place Entry API handle for insert-or-update.', kind: 'method' },
  { owner: 'instance', label: 'or_insert', signature: 'entry.or_insert(default) -> &mut V', doc: 'Inserts default if vacant and returns a mutable reference.', kind: 'method' },
  { owner: 'instance', label: 'get', signature: 'map_or_slice.get(key) -> Option<&V>', doc: 'Returns a reference to the value/element if present.', kind: 'method' },
  { owner: 'instance', label: 'insert', signature: 'map.insert(k, v) / set.insert(v)', doc: 'Inserts key-value pair or value into HashMap/HashSet.', kind: 'method' },
  { owner: 'instance', label: 'contains', signature: 'slice_or_set.contains(&x) -> bool', doc: 'Checks whether the slice, string, or set contains the item.', kind: 'method' },
  { owner: 'instance', label: 'trim', signature: 's.trim() -> &str', doc: 'Returns a string slice with leading and trailing whitespace removed.', kind: 'method' },
  { owner: 'instance', label: 'split', signature: 's.split(pat) -> Split<P>', doc: 'Iterates over substrings separated by a pattern.', kind: 'method' },
  { owner: 'instance', label: 'len', signature: 'val.len() -> usize', doc: 'Returns the number of elements or bytes.', kind: 'method' },
  { owner: 'instance', label: 'is_empty', signature: 'val.is_empty() -> bool', doc: 'Returns true if length is zero.', kind: 'method' },

  // Global types
  { owner: 'global', label: 'Vec', signature: 'Vec<T>', doc: 'Contiguous growable array type.', kind: 'class' },
  { owner: 'global', label: 'String', signature: 'String', doc: 'Owned UTF-8 encoded, growable string.', kind: 'class' },
  { owner: 'global', label: 'Option', signature: 'enum Option<T> { Some(T), None }', doc: 'Represents an optional value that may be present or absent.', kind: 'class' },
  { owner: 'global', label: 'Result', signature: 'enum Result<T, E> { Ok(T), Err(E) }', doc: 'Represents either success (Ok) or failure (Err).', kind: 'class' },
  { owner: 'global', label: 'HashMap', signature: 'std::collections::HashMap<K, V>', doc: 'Hash map implemented with quadratic probing and SipHash.', kind: 'class' },
  { owner: 'global', label: 'HashSet', signature: 'std::collections::HashSet<T>', doc: 'Hash set implemented as a HashMap where value is ().', kind: 'class' },
];
