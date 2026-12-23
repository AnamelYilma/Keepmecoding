import { NextRequest, NextResponse } from 'next/server';
import ts from 'typescript';
import { createSupabaseServerClient, isSupabaseConfigured } from '@/lib/supabase/server';
import { checkRateLimit, clientIpFromRequest } from '@/lib/rate-limit';
import { apiErrorPayload } from '@/lib/errors';

interface TranspileFileInput {
  path: string;
  content: string;
}

interface TranspileRequestBody {
  files: TranspileFileInput[];
  expressions?: string[];
  testCode?: string;
}

const MAX_FILES = 20;
const MAX_EXPRESSIONS = 30;
const MAX_EXPRESSION_CHARS = 10_000;
const MAX_TOTAL_CHARS = 200_000;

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
    let rateKey = `transpile:ip:${clientIpFromRequest(request)}`;
    if (isSupabaseConfigured()) {
      const supabase = await createSupabaseServerClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) {
        return NextResponse.json({ error: 'Sign in to run code checks.' }, { status: 401 });
      }
      rateKey = `transpile:user:${user.id}`;
    }

    const rate = checkRateLimit(rateKey, 60, 60_000);
    if (!rate.allowed) {
      return NextResponse.json(
        { error: 'Too many code runs. Please wait a moment and try again.' },
        { status: 429, headers: { 'Retry-After': String(rate.retryAfterSeconds) } }
      );
    }

    let body: TranspileRequestBody;
    try {
      body = (await request.json()) as TranspileRequestBody;
    } catch {
      return NextResponse.json({ error: 'Invalid JSON request body.' }, { status: 400 });
    }

    if (!body || !Array.isArray(body.files) || body.files.length === 0) {
      return NextResponse.json({ error: 'Files array is required.' }, { status: 400 });
    }
    if (body.files.length > MAX_FILES) {
      return NextResponse.json({ error: `Too many files (limit: ${MAX_FILES}).` }, { status: 400 });
    }

    for (const file of body.files) {
      if (!file || typeof file.path !== 'string' || !file.path.trim() || typeof file.content !== 'string') {
        return NextResponse.json({ error: 'Each file must include a valid path and content.' }, { status: 400 });
      }
    }

    const expressions = Array.isArray(body.expressions) ? body.expressions.slice(0, MAX_EXPRESSIONS) : [];
    const expressionsChars = expressions.reduce((sum, expr) => sum + (typeof expr === 'string' ? expr.length : 0), 0);
    if (expressions.some((expr) => typeof expr === 'string' && expr.length > MAX_EXPRESSION_CHARS)) {
      return NextResponse.json({ error: 'An expression exceeds the size limit.' }, { status: 413 });
    }

    const totalChars =
      body.files.reduce((sum, f) => sum + f.content.length, 0) +
      (typeof body.testCode === 'string' ? body.testCode.length : 0) +
      expressionsChars;
    if (totalChars > MAX_TOTAL_CHARS) {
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
    for (const expr of expressions) {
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

    return NextResponse.json({
      modules,
      testCodeJs,
      expressionsJs,
      diagnostics,
    });
  } catch (err) {
    console.error('[API /api/transpile POST] Unexpected error:', err);
    const { body, status } = apiErrorPayload(err, 'Could not transpile TypeScript code.');
    return NextResponse.json(body, { status });
  }
}
