export type CompletionKind =
  | 'function'
  | 'method'
  | 'property'
  | 'class'
  | 'constant'
  | 'namespace';

export interface StdlibEntry {
  /** Module, type, or 'instance' / 'global' bucket */
  owner: string;
  /** Completion label inserted into the editor */
  label: string;
  /** Concise call signature */
  signature: string;
  /** One-line explanation for completion info and hover tooltips */
  doc: string;
  kind: CompletionKind;
}
