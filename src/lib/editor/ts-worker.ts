// Web Worker running the TypeScript language service for the editor.
import ts from 'typescript';
import * as Comlink from 'comlink';
import { createSystem, createVirtualTypeScriptEnvironment } from '@typescript/vfs';
import { createWorker } from '@valtown/codemirror-ts/worker';

const COMPILER_OPTIONS: ts.CompilerOptions = {
  target: ts.ScriptTarget.ES2022,
  module: ts.ModuleKind.ESNext,
  moduleResolution: ts.ModuleResolutionKind.Bundler,
  // Must match ENTRY in scripts/copy-ts-lib.mjs.
  lib: ['lib.es2022.d.ts', 'lib.dom.d.ts', 'lib.dom.iterable.d.ts'],
  jsx: ts.JsxEmit.ReactJSX,
  strict: true,
  allowJs: true,
  checkJs: true,
  noEmit: true,
  allowImportingTsExtensions: true,
  esModuleInterop: true,
  skipLibCheck: true,
};

// Missing packages/@types and JSX runtime types: the sandbox has no node_modules, so these would be noise.
const IGNORED_CODES = [2307, 2792, 7016, 7026, 2875, 2580, 2591];

const isJs = (path: string) => /\.(js|jsx|mjs|cjs)$/i.test(path);

async function loadLibs(): Promise<Map<string, string>> {
  const base = `/ts-lib/${ts.version}`;
  const manifestRes = await fetch(`${base}/manifest.json`);
  if (!manifestRes.ok) {
    throw new Error(`Could not load TypeScript lib manifest (status ${manifestRes.status}).`);
  }
  const names: string[] = await manifestRes.json();
  if (!Array.isArray(names) || names.length === 0) {
    throw new Error('TypeScript lib manifest is empty.');
  }
  const texts = await Promise.all(
    names.map(async (n) => {
      const res = await fetch(`${base}/${n}`);
      if (!res.ok) throw new Error(`Could not load TypeScript lib ${n} (status ${res.status}).`);
      return res.text();
    })
  );
  return new Map(names.map((n, i) => [`/${n}`, texts[i]]));
}

const base = createWorker(async () => {
  const fsMap = await loadLibs();
  return createVirtualTypeScriptEnvironment(createSystem(fsMap), [], ts, COMPILER_OPTIONS);
});

const flatten = (parts?: ts.SymbolDisplayPart[]) => ts.displayPartsToString(parts);

const api = {
  ...base,
  // Plain JS stays lenient: syntax errors only, no type noise.
  getLints({ path }: { path: string; diagnosticCodesToIgnore: number[] }) {
    if (!isJs(path)) return base.getLints({ path, diagnosticCodesToIgnore: IGNORED_CODES });
    const env = base.getEnv();
    if (!env?.getSourceFile(path)) return [];
    return env.languageService.getSyntacticDiagnostics(path).map((d) => ({
      from: d.start,
      to: d.start + d.length,
      severity: 'error' as const,
      message: ts.flattenDiagnosticMessageText(d.messageText, '\n'),
      source: 'ts',
    }));
  },
  getCompletionDetail({ path, pos, name }: { path: string; pos: number; name: string }) {
    const env = base.getEnv();
    if (!env?.getSourceFile(path)) return null;
    const d = env.languageService.getCompletionEntryDetails(path, pos, name, {}, undefined, undefined, undefined);
    if (!d) return null;
    return { signature: flatten(d.displayParts), doc: flatten(d.documentation) };
  },
  getSignatureHelp({ path, pos }: { path: string; pos: number }) {
    const env = base.getEnv();
    if (!env?.getSourceFile(path)) return null;
    const help = env.languageService.getSignatureHelpItems(path, pos, undefined);
    if (!help || !help.items?.length) return null;
    const item = help.items[help.selectedItemIndex] ?? help.items[0];
    if (!item) return null;
    const params = item.parameters.map((p) => flatten(p.displayParts));
    return {
      prefix: flatten(item.prefixDisplayParts),
      params,
      separator: flatten(item.separatorDisplayParts),
      suffix: flatten(item.suffixDisplayParts),
      active: help.argumentIndex,
      doc: flatten(item.documentation),
      start: help.applicableSpan.start,
    };
  },
};

export type TsWorkerApi = typeof api;

Comlink.expose(api);
