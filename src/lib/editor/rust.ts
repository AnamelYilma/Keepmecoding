// Rust guidance: keywords, snippets, macros and common std methods. No type info, so `.` lists common methods.
import type { Completion, CompletionContext } from '@codemirror/autocomplete';
import { rustLanguage } from '@codemirror/lang-rust';
import { entry, inStringOrComment, snippet, wordResult } from './complete';

const KEYWORDS = [
  'as', 'async', 'await', 'break', 'const', 'continue', 'crate', 'dyn', 'else', 'enum', 'extern', 'false', 'fn', 'for',
  'if', 'impl', 'in', 'let', 'loop', 'match', 'mod', 'move', 'mut', 'pub', 'ref', 'return', 'self', 'Self', 'static',
  'struct', 'super', 'trait', 'true', 'type', 'unsafe', 'use', 'where', 'while',
].map((k) => ({ label: k, type: 'keyword' }));

const SNIPPETS: Completion[] = [
  snippet('fn', 'fn ${name}(${}) -> ${T} {\n\t${}\n}', 'Function'),
  snippet('pubfn', 'pub fn ${name}(${}) -> ${T} {\n\t${}\n}', 'Public function'),
  snippet('impl', 'impl ${Type} {\n\t${}\n}', 'Inherent impl block'),
  snippet('implfor', 'impl ${Trait} for ${Type} {\n\t${}\n}', 'Trait impl block'),
  snippet('struct', 'struct ${Name} {\n\t${field}: ${T},\n}', 'Struct'),
  snippet('enum', 'enum ${Name} {\n\t${Variant},\n}', 'Enum'),
  snippet('trait', 'trait ${Name} {\n\t${}\n}', 'Trait'),
  snippet('match', 'match ${value} {\n\t${pattern} => ${},\n\t_ => ${},\n}', 'Match expression'),
  snippet('matchopt', 'match ${value} {\n\tSome(${v}) => ${},\n\tNone => ${},\n}', 'Match on Option'),
  snippet('matchres', 'match ${value} {\n\tOk(${v}) => ${},\n\tErr(${e}) => ${},\n}', 'Match on Result'),
  snippet('iflet', 'if let Some(${v}) = ${value} {\n\t${}\n}', 'if let Some'),
  snippet('for', 'for ${item} in ${iter} {\n\t${}\n}', 'for loop'),
  snippet('test', '#[test]\nfn ${name}() {\n\t${}\n}', 'Test function'),
  snippet('derive', '#[derive(Debug, Clone, PartialEq)]', 'Common derives'),
];

const MACROS: Completion[] = [
  entry('println!', 'function', 'println!("{}", value)', 'Prints to stdout with a newline.', 2),
  entry('print!', 'function', 'print!("{}", value)', 'Prints to stdout.'),
  entry('eprintln!', 'function', 'eprintln!("{}", value)', 'Prints to stderr with a newline.'),
  entry('format!', 'function', 'format!("{}", value) -> String', 'Creates a String using interpolation.', 1),
  entry('vec!', 'function', 'vec![a, b, c] -> Vec<T>', 'Creates a Vec containing the arguments.', 1),
  entry('panic!', 'function', 'panic!("message")', 'Panics the current thread.'),
  entry('assert!', 'function', 'assert!(cond)', 'Panics if the expression is false.'),
  entry('assert_eq!', 'function', 'assert_eq!(left, right)', 'Panics if the two expressions are not equal.'),
  entry('unreachable!', 'function', 'unreachable!()', 'Marks code that should never run.'),
  entry('todo!', 'function', 'todo!()', 'Marks unfinished code.'),
  entry('matches!', 'function', 'matches!(value, pattern) -> bool', 'Returns whether the value matches the pattern.'),
];

const TYPES: Completion[] = [
  ['String', 'Owned, growable UTF-8 string.'],
  ['Vec', 'Growable array type, Vec<T>.'],
  ['HashMap', 'Hash map, std::collections::HashMap<K, V>.'],
  ['HashSet', 'Hash set, std::collections::HashSet<T>.'],
  ['Option', 'Optional value: Some(T) or None.'],
  ['Result', 'Success Ok(T) or failure Err(E).'],
  ['Some', 'Option variant holding a value.'],
  ['None', 'Option variant with no value.'],
  ['Ok', 'Result success variant.'],
  ['Err', 'Result error variant.'],
  ['Box', 'Heap-allocated pointer, Box<T>.'],
  ['Rc', 'Single-threaded reference-counted pointer.'],
  ['Arc', 'Thread-safe reference-counted pointer.'],
].map(([name, doc]) => entry(name, 'type', name, doc));

// Grouped by owner type. Labels repeat across types, so the owner goes in the detail.
const METHODS: [owner: string, name: string, signature: string, doc: string][] = [
  ['Vec', 'push', 'fn push(&mut self, value: T)', 'Appends an element to the back.'],
  ['Vec', 'pop', 'fn pop(&mut self) -> Option<T>', 'Removes the last element and returns it.'],
  ['Vec', 'len', 'fn len(&self) -> usize', 'Number of elements.'],
  ['Vec', 'is_empty', 'fn is_empty(&self) -> bool', 'True if there are no elements.'],
  ['Vec', 'iter', 'fn iter(&self) -> Iter<\'_, T>', 'Iterator over references.'],
  ['Vec', 'iter_mut', 'fn iter_mut(&mut self) -> IterMut<\'_, T>', 'Iterator over mutable references.'],
  ['Vec', 'into_iter', 'fn into_iter(self) -> IntoIter<T>', 'Consuming iterator.'],
  ['Vec', 'contains', 'fn contains(&self, x: &T) -> bool', 'True if the slice contains the value.'],
  ['Vec', 'get', 'fn get(&self, index: usize) -> Option<&T>', 'Reference to an element, or None if out of bounds.'],
  ['Vec', 'first', 'fn first(&self) -> Option<&T>', 'First element, or None.'],
  ['Vec', 'last', 'fn last(&self) -> Option<&T>', 'Last element, or None.'],
  ['Vec', 'sort', 'fn sort(&mut self)', 'Sorts the slice (stable).'],
  ['Vec', 'sort_by', 'fn sort_by<F>(&mut self, compare: F)', 'Sorts with a comparator function.'],
  ['Vec', 'dedup', 'fn dedup(&mut self)', 'Removes consecutive repeated elements.'],
  ['Vec', 'retain', 'fn retain<F>(&mut self, f: F)', 'Keeps only elements for which f returns true.'],
  ['Vec', 'extend', 'fn extend<I>(&mut self, iter: I)', 'Extends with the contents of an iterator.'],
  ['Vec', 'insert', 'fn insert(&mut self, index: usize, element: T)', 'Inserts an element at index.'],
  ['Vec', 'remove', 'fn remove(&mut self, index: usize) -> T', 'Removes and returns the element at index.'],
  ['Vec', 'clear', 'fn clear(&mut self)', 'Removes all elements.'],
  ['Vec', 'join', 'fn join(&self, sep: &str) -> String', 'Joins string slices with a separator.'],
  ['Iterator', 'map', 'fn map<B, F>(self, f: F) -> Map<Self, F>', 'Transforms each element.'],
  ['Iterator', 'filter', 'fn filter<P>(self, predicate: P) -> Filter<Self, P>', 'Keeps elements matching the predicate.'],
  ['Iterator', 'collect', 'fn collect<B: FromIterator<Self::Item>>(self) -> B', 'Collects into a collection.'],
  ['Iterator', 'enumerate', 'fn enumerate(self) -> Enumerate<Self>', 'Yields (index, element) pairs.'],
  ['Iterator', 'sum', 'fn sum<S>(self) -> S', 'Sums the elements.'],
  ['Iterator', 'count', 'fn count(self) -> usize', 'Counts the elements.'],
  ['Iterator', 'any', 'fn any<F>(&mut self, f: F) -> bool', 'True if any element matches.'],
  ['Iterator', 'all', 'fn all<F>(&mut self, f: F) -> bool', 'True if all elements match.'],
  ['Iterator', 'find', 'fn find<P>(&mut self, predicate: P) -> Option<Self::Item>', 'First element matching the predicate.'],
  ['Iterator', 'fold', 'fn fold<B, F>(self, init: B, f: F) -> B', 'Folds every element into an accumulator.'],
  ['Iterator', 'rev', 'fn rev(self) -> Rev<Self>', 'Reverses the iterator direction.'],
  ['Iterator', 'take', 'fn take(self, n: usize) -> Take<Self>', 'Yields the first n elements.'],
  ['Iterator', 'skip', 'fn skip(self, n: usize) -> Skip<Self>', 'Skips the first n elements.'],
  ['Iterator', 'filter_map', 'fn filter_map<B, F>(self, f: F) -> FilterMap<Self, F>', 'Filters and maps in one step.'],
  ['String', 'push_str', 'fn push_str(&mut self, string: &str)', 'Appends a string slice.'],
  ['String', 'as_str', 'fn as_str(&self) -> &str', 'Extracts a string slice.'],
  ['str', 'trim', 'fn trim(&self) -> &str', 'Removes leading and trailing whitespace.'],
  ['str', 'to_lowercase', 'fn to_lowercase(&self) -> String', 'Lowercase copy.'],
  ['str', 'to_uppercase', 'fn to_uppercase(&self) -> String', 'Uppercase copy.'],
  ['str', 'to_string', 'fn to_string(&self) -> String', 'Converts to an owned String.'],
  ['str', 'split', 'fn split<P>(&self, pat: P) -> Split<\'_, P>', 'Splits by a pattern.'],
  ['str', 'split_whitespace', 'fn split_whitespace(&self) -> SplitWhitespace<\'_>', 'Splits by whitespace.'],
  ['str', 'chars', 'fn chars(&self) -> Chars<\'_>', 'Iterator over chars.'],
  ['str', 'starts_with', 'fn starts_with<P>(&self, pat: P) -> bool', 'True if the string starts with the pattern.'],
  ['str', 'ends_with', 'fn ends_with<P>(&self, pat: P) -> bool', 'True if the string ends with the pattern.'],
  ['str', 'replace', 'fn replace<P>(&self, from: P, to: &str) -> String', 'Replaces all matches.'],
  ['str', 'parse', 'fn parse<F: FromStr>(&self) -> Result<F, F::Err>', 'Parses into another type.'],
  ['str', 'strip_prefix', 'fn strip_prefix<P>(&self, prefix: P) -> Option<&str>', 'Removes a prefix if present.'],
  ['HashMap', 'insert', 'fn insert(&mut self, k: K, v: V) -> Option<V>', 'Inserts a key-value pair.'],
  ['HashMap', 'get', 'fn get<Q>(&self, k: &Q) -> Option<&V>', 'Reference to the value for the key.'],
  ['HashMap', 'get_mut', 'fn get_mut<Q>(&mut self, k: &Q) -> Option<&mut V>', 'Mutable reference to the value.'],
  ['HashMap', 'contains_key', 'fn contains_key<Q>(&self, k: &Q) -> bool', 'True if the key is present.'],
  ['HashMap', 'entry', 'fn entry(&mut self, key: K) -> Entry<\'_, K, V>', 'Entry for in-place manipulation.'],
  ['HashMap', 'keys', 'fn keys(&self) -> Keys<\'_, K, V>', 'Iterator over keys.'],
  ['HashMap', 'values', 'fn values(&self) -> Values<\'_, K, V>', 'Iterator over values.'],
  ['Entry', 'or_insert', 'fn or_insert(self, default: V) -> &\'a mut V', 'Inserts default if vacant.'],
  ['Option', 'unwrap_or', 'fn unwrap_or(self, default: T) -> T', 'Contained value or a default.'],
  ['Option', 'unwrap_or_default', 'fn unwrap_or_default(self) -> T', 'Contained value or T::default().'],
  ['Option', 'is_some', 'fn is_some(&self) -> bool', 'True if Some.'],
  ['Option', 'is_none', 'fn is_none(&self) -> bool', 'True if None.'],
  ['Option', 'ok_or', 'fn ok_or<E>(self, err: E) -> Result<T, E>', 'Transforms Option into Result.'],
  ['Option', 'and_then', 'fn and_then<U, F>(self, f: F) -> Option<U>', 'Chains a fallible computation.'],
  ['Result', 'is_ok', 'fn is_ok(&self) -> bool', 'True if Ok.'],
  ['Result', 'is_err', 'fn is_err(&self) -> bool', 'True if Err.'],
  ['Result', 'map_err', 'fn map_err<F, O>(self, op: O) -> Result<T, F>', 'Maps the error value.'],
  ['Result', 'ok', 'fn ok(self) -> Option<T>', 'Converts to Option, discarding the error.'],
  ['Result', 'expect', 'fn expect(self, msg: &str) -> T', 'Unwraps or panics with a message.'],
  ['Option/Result', 'unwrap', 'fn unwrap(self) -> T', 'Unwraps the value or panics.'],
  ['Option/Result', 'map', 'fn map<U, F>(self, f: F) -> Option<U> / Result<U, E>', 'Maps the contained value.'],
  ['Clone', 'clone', 'fn clone(&self) -> Self', 'Returns a copy of the value.'],
];

const METHOD_OPTIONS: Completion[] = METHODS.map(([owner, name, signature, doc]) => ({
  ...entry(name, 'method', signature, doc),
  detail: owner,
}));

const PATHS: Record<string, Completion[]> = {
  String: [entry('new', 'function', 'fn new() -> String', 'Creates an empty String.'), entry('from', 'function', 'fn from(s: &str) -> String', 'Creates a String from a &str.'), entry('with_capacity', 'function', 'fn with_capacity(capacity: usize) -> String', 'Empty String with capacity.')],
  Vec: [entry('new', 'function', 'fn new() -> Vec<T>', 'Creates an empty Vec.'), entry('with_capacity', 'function', 'fn with_capacity(capacity: usize) -> Vec<T>', 'Empty Vec with capacity.')],
  HashMap: [entry('new', 'function', 'fn new() -> HashMap<K, V>', 'Creates an empty HashMap.'), entry('with_capacity', 'function', 'fn with_capacity(capacity: usize) -> HashMap<K, V>', 'Empty HashMap with capacity.')],
  HashSet: [entry('new', 'function', 'fn new() -> HashSet<T>', 'Creates an empty HashSet.')],
  Box: [entry('new', 'function', 'fn new(x: T) -> Box<T>', 'Allocates x on the heap.')],
};

const WORD_OPTIONS = [...KEYWORDS, ...SNIPPETS, ...MACROS, ...TYPES];

function rustSource(ctx: CompletionContext) {
  if (inStringOrComment(ctx)) return null;
  const path = ctx.matchBefore(/\b([A-Z]\w*)::\w*$/);
  if (path) {
    const owner = path.text.slice(0, path.text.indexOf(':'));
    return PATHS[owner] ? { from: path.from + owner.length + 2, options: PATHS[owner], validFor: /^\w*$/ } : null;
  }
  const member = ctx.matchBefore(/[\w)\]"]\.\w*$/);
  if (member) return { from: member.from + 2, options: METHOD_OPTIONS, validFor: /^\w*$/ };
  return wordResult(ctx, WORD_OPTIONS);
}

export const rustGuidance = (editable: boolean) => (editable ? rustLanguage.data.of({ autocomplete: rustSource }) : []);
