import { renderToStaticMarkup } from 'react-dom/server';
import { TaskGuidePane, groupTaskLines, parseTaskSections } from '../TaskGuidePane';

function assert(condition: boolean, message: string) {
  if (!condition) {
    console.error(`[FAIL] ${message}`);
    throw new Error(message);
  }
  console.log(`[PASS] ${message}`);
}

// Python level 7 sample from docs/task-format-comparison.md
const task = [
  'LEARN FIRST:',
  '- dict as a memory = save a result by key, look it up before doing work again.',
  '    seen = {}',
  '    def square(n):',
  '        if n in seen: return seen[n]',
  '        seen[n] = n * n',
  '        return seen[n]',
  '    print(square(4), len(seen))  # prints: 16 1',
  '',
  'HINTS:',
  '- Hint 1, a small nudge: look up the key before anything else.',
].join('\n');

const expectedCode = [
  'seen = {}',
  'def square(n):',
  '    if n in seen: return seen[n]',
  '    seen[n] = n * n',
  '    return seen[n]',
  'print(square(4), len(seen))  # prints: 16 1',
].join('\n');

console.log('--- Verifying task code blocks ---');
const sections = parseTaskSections(task);
assert(sections.map((s) => s.title).join('|') === 'LEARN FIRST|HINTS', 'code lines do not become section headers');

const lines = groupTaskLines(sections[0].content);
assert(lines.length === 2 && lines[0].kind === 'text', 'bullet stays a text line');
assert(lines[1].kind === 'code' && lines[1].code === expectedCode, 'code lines group into one block with indentation kept');

const html = renderToStaticMarkup(<TaskGuidePane task={task} tests={[]} language="python" />);
assert(html.includes('<pre') && html.includes('overflow-x-auto'), 'code renders in a scrollable pre block');
assert(html.includes('def square(n):\n    if n in seen'), 'rendered code keeps nested indentation');

const gapped = groupTaskLines('- Example:\n    def f():\n        return 1\n\n    print(f())\n\n- After');
assert(gapped.length === 3 && gapped[1].kind === 'code' && gapped[1].code === 'def f():\n    return 1\n\nprint(f())', 'blank line inside code is kept, trailing blank dropped');

const testsHtml = renderToStaticMarkup(
  <TaskGuidePane
    task={task}
    tests={[
      {
        description: 'Handles long bearer token values cleanly',
        input: 'ParseBearerToken("Bearer eyJhbGciOiJIUzI1NiJ9")',
        expected: 'AuthHeaderResult{Valid: true, Token: "eyJhbGciOiJIUzI1NiJ9"}',
      },
    ]}
    language="go"
  />
);
assert(!testsHtml.includes('bg-[#88BDA4]/10'), 'acceptance tests avoid low-opacity tinted highlight wash');
assert(testsHtml.includes('<code class="block w-full'), 'acceptance test input/expected render in full-width block code containers');
