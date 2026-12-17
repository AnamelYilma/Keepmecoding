import { NextRequest, NextResponse } from 'next/server';
import ts from 'typescript';

interface TranspileFileInput {
  path: string;
  content: string;
}

interface TranspileRequestBody {
  files: TranspileFileInput[];
  expressions?: string[];
  testCode?: string;
}

function getSyntaxDiagnostics(fileName: string, content: string): Array<{ file: string; line: number; message: string }> {
  const sourceFile = ts.createSourceFile(fileName, content, ts.ScriptTarget.ES2022, true);
  // Access parseDiagnostics emitted by the TypeScript parser without running full typecheck
  const parseDiagnostics = (sourceFile as unknown as { parseDiagnostics?: ts.Diagnostic[] }).parseDiagnostics ?? [];
  return parseDiagnostics.slice(0, 10).map((diag) => {
    const start = diag.start ?? 0;
    const { line } = sourceFile.getLineAndCharacterOfPosition(start);
    return {
      file: fileName,
      line: line + 1,
      message: ts.flattenDiagnosticMessageText(diag.messageText, ' '),
    };
  });
}

export async function POST(request: NextRequest) {
  try {
    let body: TranspileRequestBody;
    try {
      body = (await request.json()) as TranspileRequestBody;
    } catch {
      return NextResponse.json({ error: 'Invalid JSON request body.' }, { status: 400 });
    }

    if (!body || !Array.isArray(body.files) || body.files.length === 0) {
      return NextResponse.json({ error: 'Files array is required.' }, { status: 400 });
    }
    if (body.files.length > 20) {
      return NextResponse.json({ error: 'Too many files (limit: 20).' }, { status: 400 });
    }

    const totalChars =
      body.files.reduce((sum, f) => sum + (typeof f?.content === 'string' ? f.content.length : 0), 0) +
      (typeof body.testCode === 'string' ? body.testCode.length : 0);
    if (totalChars > 200_000) {
      return NextResponse.json({ error: 'Payload exceeds size limit.' }, { status: 413 });
    }

    const compilerOptions: ts.CompilerOptions = {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
      esModuleInterop: true,
      allowJs: true,
      jsx: ts.JsxEmit.ReactJSX,
    };

    const modules: Record<string, string> = {};
    const diagnostics: Array<{ file: string; line: number; message: string }> = [];

    for (const file of body.files) {
      if (!file || typeof file.path !== 'string' || typeof file.content !== 'string') continue;
      if (/\.(md|markdown|txt|json|css|sql)$/i.test(file.path)) continue;
      diagnostics.push(...getSyntaxDiagnostics(file.path, file.content));
      const transpiled = ts.transpileModule(file.content, {
        fileName: file.path,
        compilerOptions,
      });
      modules[file.path] = transpiled.outputText;
    }

    let testCodeJs: string | undefined;
    if (typeof body.testCode === 'string' && body.testCode.trim()) {
      diagnostics.push(...getSyntaxDiagnostics('test-runner.ts', body.testCode));
      testCodeJs = ts.transpileModule(body.testCode, {
        fileName: 'test-runner.ts',
        compilerOptions,
      }).outputText;
    }

    const expressionsJs: string[] = [];
    if (Array.isArray(body.expressions)) {
      for (const expr of body.expressions.slice(0, 30)) {
        if (typeof expr !== 'string') {
          expressionsJs.push('');
          continue;
        }
        expressionsJs.push(
          ts.transpileModule(expr, {
            fileName: 'test-expr.ts',
            compilerOptions: { ...compilerOptions, module: ts.ModuleKind.None },
          }).outputText
        );
      }
    }

    return NextResponse.json({
      modules,
      testCodeJs,
      expressionsJs,
      diagnostics,
    });
  } catch {
    return NextResponse.json({ error: 'Could not transpile TypeScript code.' }, { status: 500 });
  }
}
