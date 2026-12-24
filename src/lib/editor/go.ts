// Go guidance. The Go helper worker gives type-aware help. Until it has loaded, or if it cannot load, a built-in list of
// common standard library names is used instead, so typing always gets some help.
import { autocompletion, pickedCompletion, type Completion, type CompletionContext, type CompletionResult } from '@codemirror/autocomplete';
import { snippets as goSnippets } from '@codemirror/lang-go';
import { syntaxTree } from '@codemirror/language';
import { lintGutter, linter, type Diagnostic } from '@codemirror/lint';
import type { EditorState, Extension } from '@codemirror/state';
import { hoverTooltip, type EditorView } from '@codemirror/view';
import { entry, inStringOrComment, snippet, wordResult } from './complete';
import { GO_BUILTINS, GO_PACKAGES_BY_NAME, type GoMember } from './go-stdlib';
import { askGo, type GoOption } from './go-worker';
import { signatureHelp } from './signature';
import { collectSyntaxDiagnostics } from './syntaxLinter';
import { tooltipBody } from './tooltip';

const KIND_TYPE: Record<GoMember['kind'], string> = { func: 'function', type: 'type', const: 'constant', var: 'variable' };
const toCompletion = (m: GoMember) => entry(m.name, KIND_TYPE[m.kind], m.signature, m.doc);

// lang-go already ships func, method, var, const, type struct/interface, for, for range, select, switch and if.
const SNIPPETS: Completion[] = [
  snippet('iferr', 'if err != nil {\n\treturn ${err}\n}', 'Return early on error'),
  snippet('errwrap', 'if err != nil {\n\treturn fmt.Errorf("${context}: %w", err)\n}', 'Wrap and return the error'),
  snippet('gofunc', 'go func() {\n\t${}\n}()', 'Start a goroutine'),
  snippet('defer', 'defer ${f}()', 'Defer a call until the function returns'),
  snippet('deferfunc', 'defer func() {\n\t${}\n}()', 'Defer an anonymous function'),
  snippet('fori', 'for ${i} := 0; ${i} < ${n}; ${i}++ {\n\t${}\n}', 'Indexed for loop'),
  snippet('test', 'func Test${Name}(t *testing.T) {\n\t${}\n}', 'Test function'),
  snippet('tablet', 'tests := []struct {\n\tname string\n\t${}\n}{\n}\nfor _, tt := range tests {\n\tt.Run(tt.name, func(t *testing.T) {\n\t})\n}', 'Table-driven test'),
  snippet('handler', 'func ${name}(w http.ResponseWriter, r *http.Request) {\n\t${}\n}', 'HTTP handler function'),
  snippet('mutex', '${mu}.Lock()\ndefer ${mu}.Unlock()', 'Lock and defer unlock'),
];

const PACKAGE_NAMES: Completion[] = [...GO_PACKAGES_BY_NAME.entries()].map(([name, pkg]) => ({
  label: name,
  type: 'namespace',
  detail: `"${pkg.path}"`,
}));

const KEYWORDS: Completion[] = `break case chan const continue default defer else fallthrough for func go goto if import interface map package range return select struct switch type var`
  .split(' ')
  .map((label) => ({ label, type: 'keyword' }));

/** Names that need no type information. */
const COMMON_OPTIONS = [...GO_BUILTINS.map(toCompletion), ...KEYWORDS, ...goSnippets, ...SNIPPETS];
const WORD_OPTIONS = [...COMMON_OPTIONS, ...PACKAGE_NAMES];

export function staticSource(ctx: CompletionContext): CompletionResult | null {
  const member = ctx.matchBefore(/\b[A-Za-z_]\w*\.\w*$/);
  if (member) {
    const pkgName = member.text.slice(0, member.text.indexOf('.'));
    const pkg = GO_PACKAGES_BY_NAME.get(pkgName);
    if (!pkg) return null;
    return { from: member.from + pkgName.length + 1, options: pkg.members.map(toCompletion), validFor: /^\w*$/ };
  }
  return wordResult(ctx, WORD_OPTIONS);
}

/** `pkg.Name` at a position, if pkg is a known stdlib package. */
function memberAt(view: EditorView, pos: number): { from: number; to: number; member: GoMember; pkg: string } | null {
  const line = view.state.doc.lineAt(pos);
  for (const m of line.text.matchAll(/\b([a-z]\w*)\.([A-Za-z_]\w*)/g)) {
    const from = line.from + m.index;
    const to = from + m[0].length;
    if (pos < from || pos > to) continue;
    const member = GO_PACKAGES_BY_NAME.get(m[1])?.members.find((x) => x.name === m[2]);
    if (member) return { from, to, member, pkg: GO_PACKAGES_BY_NAME.get(m[1])!.path };
  }
  return null;
}

const staticHover = (view: EditorView, pos: number) => {
  const hit = memberAt(view, pos);
  if (!hit) return null;
  return {
    pos: hit.from,
    end: hit.to,
    above: true,
    create: () => ({ dom: tooltipBody(`package ${hit.pkg}\n${hit.member.signature}`, hit.member.doc) }),
  };
};

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/**
 * Flags `pkg.Exported` where pkg is a known stdlib package with no import anywhere in the file.
 * Skips names the file declares itself, so locals named like a package never trip it.
 */
export function missingImports(text: string, isCode: (pos: number) => boolean): Diagnostic[] {
  const out: Diagnostic[] = [];
  const reported = new Set<string>();
  for (const m of text.matchAll(/\b([a-z]\w*)\.[A-Z]\w*/g)) {
    const name = m[1];
    const pkg = GO_PACKAGES_BY_NAME.get(name);
    if (!pkg || reported.has(name) || !isCode(m.index)) continue;
    if (text.includes(`"${pkg.path}"`)) continue;
    const n = escape(name);
    const declared = new RegExp(
      `\\b(var|const|type|func)\\s+${n}\\b|\\b${n}\\s*(,\\s*\\w+\\s*)*:?=[^=]|[(,]\\s*${n}\\s+[\\w*\\[]|\\bfor\\s+(\\w+\\s*,\\s*)?${n}\\b`
    );
    if (declared.test(text)) continue;
    reported.add(name);
    out.push({
      from: m.index,
      to: m.index + name.length,
      severity: 'error',
      message: `"${pkg.path}" is used but not imported. Add: import "${pkg.path}"`,
      source: 'go',
    });
  }
  return out;
}

const staticDiagnostics = (state: EditorState): Diagnostic[] => {
  const tree = syntaxTree(state);
  const isCode = (pos: number) => !/String|Comment/.test(tree.resolveInner(pos, 1).name);
  return [...collectSyntaxDiagnostics(state), ...missingImports(state.doc.toString(), isCode)];
};

/** A completion from the worker. Picking a package that is not imported yet also adds its import line. */
function workerCompletion(o: GoOption): Completion {
  const text = o.apply ?? o.label;
  const add = o.import;
  return {
    label: o.label,
    type: o.type,
    detail: o.detail && o.detail.length > 48 ? `${o.detail.slice(0, 47)}…` : o.detail,
    boost: o.boost,
    info: o.signature ? () => tooltipBody(o.signature!, o.doc) : undefined,
    apply: add
      ? (view, completion, from, to) =>
          view.dispatch({
            changes: [{ from: add.from, insert: add.insert }, { from, to, insert: text }],
            selection: { anchor: from + add.insert.length + text.length },
            annotations: pickedCompletion.of(completion),
            userEvent: 'input.complete',
          })
      : text,
  };
}

/** `companions` returns the other Go files of the challenge. They are built together with this one. */
export function goGuidance(path: string, editable: boolean, workerReady: boolean, companions: () => Record<string, string>): Extension {
  const request = (state: EditorState, pos = 0) => ({ path, pos, files: { ...companions(), [path]: state.doc.toString() } });

  const source = async (ctx: CompletionContext): Promise<CompletionResult | null> => {
    if (inStringOrComment(ctx)) return null;
    const member = ctx.matchBefore(/\.\w*$/);
    if (!member && !ctx.explicit && !ctx.matchBefore(/(?<![\w])[A-Za-z_]\w*$/)) return null;
    // A new name is being made up here, so there is nothing to suggest.
    if (ctx.matchBefore(/\b(func|var|const|type|package)\s+\w*$/)) return null;
    if (!workerReady) return staticSource(ctx);
    try {
      const found = await askGo('complete', request(ctx.state, ctx.pos));
      if (!found) return member ? null : staticSource(ctx);
      const options = (found.options ?? []).map(workerCompletion);
      return { from: found.from, options: member ? options : [...options, ...COMMON_OPTIONS], validFor: /^\w*$/ };
    } catch {
      return staticSource(ctx);
    }
  };

  const hover = hoverTooltip(async (view, pos) => {
    if (!workerReady) return staticHover(view, pos);
    try {
      const hit = await askGo('hover', request(view.state, pos));
      return hit && { pos: hit.from, end: hit.to, above: true, create: () => ({ dom: tooltipBody(hit.signature, hit.doc) }) };
    } catch {
      return staticHover(view, pos);
    }
  });

  const errors = linter(
    async (view) => {
      const { state } = view;
      if (!workerReady) return staticDiagnostics(state);
      try {
        const found = (await askGo('lint', request(state))) ?? [];
        return found.map(({ fixes, ...d }): Diagnostic => ({
          ...d,
          source: 'go',
          actions: fixes?.map((fix) => ({
            name: `Add import "${fix.path}"`,
            apply: (v) => {
              // The offset is only right for the text that was checked.
              if (v.state.doc === state.doc) v.dispatch({ changes: { from: fix.from, insert: fix.insert } });
            },
          })),
        }));
      } catch {
        return staticDiagnostics(state);
      }
    },
    { delay: 500 }
  );

  return [
    lintGutter(),
    errors,
    hover,
    editable ? autocompletion({ override: [source] }) : [],
    editable && workerReady ? signatureHelp((pos, state) => askGo('signature', request(state, pos))) : [],
  ];
}
