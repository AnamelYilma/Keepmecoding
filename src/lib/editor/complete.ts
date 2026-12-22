// Small helpers for the static (non-worker) language guidance.
import { snippetCompletion, type Completion, type CompletionContext } from '@codemirror/autocomplete';
import { syntaxTree } from '@codemirror/language';
import { tooltipBody } from './tooltip';

/** A completion with signature + doc shown in the info panel. */
export function entry(label: string, type: string, signature: string, doc: string, boost = 0): Completion {
  return { label, type, detail: type === 'keyword' ? undefined : shortDetail(signature), info: () => tooltipBody(signature, doc), boost };
}

/** A snippet; `template` uses ${name} placeholders, Tab moves between them. */
export function snippet(label: string, template: string, doc: string): Completion {
  return snippetCompletion(template, { label, type: 'snippet', detail: doc, info: () => tooltipBody(template.replace(/\$\{(\w*)\}/g, '$1'), doc) });
}

function shortDetail(signature: string) {
  return signature.length > 48 ? signature.slice(0, 47) + '…' : signature;
}

/** True when the cursor sits in a string or comment, where code guidance is noise. */
export function inStringOrComment(ctx: CompletionContext): boolean {
  const name = syntaxTree(ctx.state).resolveInner(ctx.pos, -1).name;
  return /String|Comment/.test(name);
}

/** Identifier completion: only when typing a word, or on Ctrl+Space. */
export function wordResult(ctx: CompletionContext, options: Completion[]) {
  const word = ctx.matchBefore(/[A-Za-z_$][\w$]*!?$/);
  if (!word && !ctx.explicit) return null;
  if (ctx.matchBefore(/\.\w*$/)) return null;
  return { from: word?.from ?? ctx.pos, options, validFor: /^[\w$]*!?$/ };
}
