// Go guidance: stdlib member completion, builtins, snippets, hover and a missing-import check.
import type { Completion, CompletionContext } from '@codemirror/autocomplete';
import { goLanguage } from '@codemirror/lang-go';
import { syntaxTree } from '@codemirror/language';
import { linter, type Diagnostic } from '@codemirror/lint';
import type { Extension } from '@codemirror/state';
import { hoverTooltip, type EditorView } from '@codemirror/view';
import { entry, inStringOrComment, snippet, wordResult } from './complete';
import { GO_BUILTINS, GO_PACKAGES_BY_NAME, type GoMember } from './go-stdlib';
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

const WORD_OPTIONS = [...GO_BUILTINS.map(toCompletion), ...PACKAGE_NAMES, ...SNIPPETS];

function goSource(ctx: CompletionContext) {
  if (inStringOrComment(ctx)) return null;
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

const goHover = hoverTooltip((view, pos) => {
  const hit = memberAt(view, pos);
  if (!hit) return null;
  return {
    pos: hit.from,
    end: hit.to,
    above: true,
    create: () => ({ dom: tooltipBody(`package ${hit.pkg}\n${hit.member.signature}`, hit.member.doc) }),
  };
});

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

const goLinter = linter((view) => {
  const tree = syntaxTree(view.state);
  return missingImports(view.state.doc.toString(), (pos) => !/String|Comment/.test(tree.resolveInner(pos, 1).name));
});

export function goGuidance(editable: boolean): Extension {
  return [goHover, goLinter, editable ? goLanguage.data.of({ autocomplete: goSource }) : []];
}
