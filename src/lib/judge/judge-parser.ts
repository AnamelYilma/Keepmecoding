// Keep Me Coding - Judge Response Parser
// Parses tagged output from the AI judge into a structured JudgeResult object

import {
  JudgeResult,
  LineFeedbackItem,
  MistakeType,
  SolutionVariety,
  Verdict,
} from '../types/challenge';
import { cleanCodeContent } from '../parser/challenge-parser';

export function parseLineFeedback(raw?: string): LineFeedbackItem[] | undefined {
  if (!raw || !raw.trim()) return undefined;
  const items: LineFeedbackItem[] = [];

  for (const rawLine of raw.split('\n')) {
    const line = rawLine.trim().replace(/^[-*•]\s*/, '');
    if (!line) continue;

    // Format: GOOD | Line 12 | message  OR  ISSUE | src/solution.ts:15 | message
    const pipeMatch = line.match(
      /^(GOOD|ISSUE|PASS|FAIL|OK|WARN|ERROR)\s*\|\s*(?:([^|:\n]+):)?(?:Line\s*)?(\d+)\s*\|\s*(.+)$/i
    );
    if (pipeMatch) {
      const statusToken = pipeMatch[1].toUpperCase();
      const status: 'good' | 'issue' =
        statusToken === 'GOOD' || statusToken === 'PASS' || statusToken === 'OK' ? 'good' : 'issue';
      const lineNum = parseInt(pipeMatch[3], 10);
      if (Number.isFinite(lineNum) && lineNum > 0) {
        items.push({
          file: pipeMatch[2]?.trim() || undefined,
          line: lineNum,
          status,
          message: pipeMatch[4].trim(),
        });
      }
      continue;
    }

    // Fallback format: Line 12 (GOOD): message
    const altMatch = line.match(/^(?:Line\s*)?(\d+)\s*\((GOOD|ISSUE)\)\s*[:\-]\s*(.+)$/i);
    if (altMatch) {
      const lineNum = parseInt(altMatch[1], 10);
      if (Number.isFinite(lineNum) && lineNum > 0) {
        items.push({
          line: lineNum,
          status: altMatch[2].toUpperCase() === 'GOOD' ? 'good' : 'issue',
          message: altMatch[3].trim(),
        });
      }
    }
  }

  return items.length > 0 ? items : undefined;
}

export function parseSolutions(raw?: string): SolutionVariety[] | undefined {
  if (!raw || !raw.trim()) return undefined;
  const clean = raw.replace(/\r\n/g, '\n').trim();
  const headerRegex = /(?:^|\n)={3,}\s*APPROACH\s*:\s*([^\n=]+?)\s*={3,}\s*(?:\n|$)/gi;

  const matches: Array<{ title: string; start: number; end: number }> = [];
  let match: RegExpExecArray | null;
  while ((match = headerRegex.exec(clean)) !== null) {
    matches.push({
      title: match[1].trim(),
      start: match.index,
      end: headerRegex.lastIndex,
    });
  }

  if (matches.length === 0) {
    const cleaned = cleanCodeContent(clean);
    return cleaned
      ? [{ title: 'Approach 1 - Reference Solution', summary: 'Primary reference implementation.', code: cleaned }]
      : undefined;
  }

  const varieties: SolutionVariety[] = [];
  for (let i = 0; i < matches.length; i++) {
    const cur = matches[i];
    const nextStart = i + 1 < matches.length ? matches[i + 1].start : clean.length;
    const block = clean.slice(cur.end, nextStart).trim();
    const lines = block.split('\n');
    let summary = '';
    let codeStartIdx = 0;

    if (lines[0] && /^summary\s*:/i.test(lines[0].trim())) {
      summary = lines[0].replace(/^summary\s*:/i, '').trim();
      codeStartIdx = 1;
    }

    const code = cleanCodeContent(lines.slice(codeStartIdx).join('\n'));
    if (code) {
      varieties.push({
        title: cur.title,
        summary: summary || 'Alternative valid implementation approach.',
        code,
      });
    }
  }

  return varieties.length > 0 ? varieties : undefined;
}

export function parseJudgeResponse(rawText: string, modelName: string = 'gemini-flash-lite-latest'): JudgeResult {
  const clean = rawText.replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  const tagRegex = /(?:^|\n)\s*---+\s*([A-Z_]+)\s*---+\s*(?:\n|$)/g;

  const matches: Array<{ tag: string; start: number; end: number }> = [];
  let match: RegExpExecArray | null;

  while ((match = tagRegex.exec(clean)) !== null) {
    matches.push({
      tag: match[1].toUpperCase(),
      start: match.index,
      end: tagRegex.lastIndex,
    });
  }

  const sections: Record<string, string> = {};
  for (let i = 0; i < matches.length; i++) {
    const cur = matches[i];
    const nextStart = i + 1 < matches.length ? matches[i + 1].start : clean.length;
    const content = clean.substring(cur.end, nextStart).trim();
    sections[cur.tag] = content;
  }

  // Parse verdict strictly (3-tier: PASS, PARTIAL, FAIL) so "NOT PASS" never scores as PASS
  const rawVerdict = (sections['VERDICT'] || '').trim().toUpperCase().replace(/^[*_`]+|[*_`]+$/g, '');
  let verdict: Verdict = 'FAIL';
  if (/^PARTIAL\b/.test(rawVerdict)) {
    verdict = 'PARTIAL';
  } else if (/^PASS\b/.test(rawVerdict)) {
    verdict = 'PASS';
  }

  // Parse mistake type (CONCEPT vs SYNTAX)
  const rawMistake = (sections['MISTAKE_TYPE'] || '').trim().toUpperCase();
  let mistakeType: MistakeType | undefined;
  if (rawMistake.includes('SYNTAX')) {
    mistakeType = 'SYNTAX';
  } else if (rawMistake.includes('CONCEPT')) {
    mistakeType = 'CONCEPT';
  } else if (rawMistake.includes('NONE')) {
    mistakeType = 'NONE';
  }

  const defaultSummary =
    verdict === 'PASS'
      ? 'Challenge passed all validation criteria.'
      : verdict === 'PARTIAL'
      ? 'Partially correct: Some requirements met, but others need attention.'
      : 'Challenge failed verification.';
  const summary = sections['SUMMARY'] || defaultSummary;
  const breakdown = sections['BREAKDOWN'] || 'No detailed breakdown provided.';
  const whatToLearn = sections['WHAT_TO_LEARN'] ? sections['WHAT_TO_LEARN'].trim() : undefined;
  const modelTrace = sections['MODEL'] || 'Mental dry-run completed.';
  const advice = sections['ADVICE'] || 'Continue practicing active coding intuition.';
  const fix = sections['FIX'] ? sections['FIX'].trim() : undefined;
  const lineFeedback = parseLineFeedback(sections['LINE_FEEDBACK']);
  const solutions = parseSolutions(sections['SOLUTIONS']);
  const stepByStepGuide = sections['STEP_GUIDE'] ? sections['STEP_GUIDE'].trim() : undefined;
  const explanationFeedback = sections['EXPLANATION_FEEDBACK']
    ? sections['EXPLANATION_FEEDBACK'].trim()
    : undefined;

  return {
    verdict,
    mistakeType,
    summary,
    breakdown,
    whatToLearn,
    model: `${modelName} - ${modelTrace.slice(0, 120)}`,
    advice,
    fix: fix && fix.length > 0 ? fix : undefined,
    ...(lineFeedback ? { lineFeedback } : {}),
    ...(solutions ? { solutions } : {}),
    ...(stepByStepGuide ? { stepByStepGuide } : {}),
    ...(explanationFeedback ? { explanationFeedback } : {}),
  };
}
