import type { Extension } from '@codemirror/state';
import type { EditorState } from '@codemirror/state';
import { syntaxTree } from '@codemirror/language';
import { linter, lintGutter, type Diagnostic } from '@codemirror/lint';

const MAX_SYNTAX_DIAGNOSTICS = 20;

/** Walks the Lezer parse tree and converts syntax error nodes into CodeMirror diagnostics. */
export function collectSyntaxDiagnostics(state: EditorState): Diagnostic[] {
  const diagnostics: Diagnostic[] = [];
  const docLength = state.doc.length;
  if (docLength === 0) return diagnostics;

  try {
    const tree = syntaxTree(state);
    const cursor = tree.cursor();
    const seenPositions = new Set<number>();

    do {
      if (!cursor.type.isError) continue;

      const rawFrom = Math.max(0, Math.min(cursor.from, docLength));
      const rawTo = Math.max(rawFrom, Math.min(cursor.to, docLength));

      // Collapse repeated error nodes on the exact same start position
      if (seenPositions.has(rawFrom)) continue;
      seenPositions.add(rawFrom);

      // Zero-width missing-token errors need at least 1 char (or previous char at EOF) to render an underline
      let from = rawFrom;
      let to = rawTo;
      if (from === to) {
        if (from < docLength) {
          to = from + 1;
        } else if (from > 0) {
          from = from - 1;
        }
      }

      const snippet = state.doc.sliceString(from, Math.min(docLength, from + 24)).split('\n')[0].trim();
      const message = snippet
        ? `Syntax error near "${snippet}"`
        : 'Incomplete or unexpected syntax';

      diagnostics.push({
        from,
        to,
        severity: 'error',
        source: 'syntax',
        message,
      });

      if (diagnostics.length >= MAX_SYNTAX_DIAGNOSTICS) break;
    } while (cursor.next());
  } catch {
    // Keep editor resilient if a parser state is transiently unavailable
    return [];
  }

  return diagnostics;
}

/** Creates live Lezer-backed syntax error underlines and gutter indicators. */
export function createLezerLinterExtension(): Extension[] {
  return [
    lintGutter(),
    linter((view) => collectSyntaxDiagnostics(view.state), {
      delay: 250,
    }),
  ];
}
