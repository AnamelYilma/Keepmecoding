import fs from 'fs';
import path from 'path';
import { TRACK_DEFINITIONS } from '@/lib/prompts/master-prompt';
import { SAMPLE_CHALLENGES } from '@/lib/sample-challenges';
import { judgeSlogan } from '../sloganJudge';
import { PORTRAIT } from '../portrait';
import { createSupabaseBrowserClient } from '@/lib/supabase/client';

function assert(condition: boolean, message: string) {
  if (!condition) {
    console.error(`[FAIL] ${message}`);
    throw new Error(message);
  }
  console.log(`[PASS] ${message}`);
}

console.log('--- Verifying Keep Me Coding Landing Page ---');

const marketingDir = path.resolve(__dirname, '..');
const requiredFiles = [
  'MarketingNav.tsx',
  'ThinkHero.tsx',
  'BlackHole.tsx',
  'FixTheBug.tsx',
  'JudgeDemo.tsx',
  'LanguageStack.tsx',
  'McpSection.tsx',
  'MarketingFooter.tsx',
];

for (const file of requiredFiles) {
  const fullPath = path.join(marketingDir, file);
  assert(fs.existsSync(fullPath), `Marketing file exists: ${file}`);
}

for (const file of requiredFiles) {
  const fullPath = path.join(marketingDir, file);
  const content = fs.readFileSync(fullPath, 'utf8');

  assert(!content.includes('\u2014'), `Zero em dashes in ${file}`);
  assert(!content.includes('Sparkles'), `No Sparkles icon in ${file}`);
  assert(!content.includes('Zap'), `No Zap icon in ${file}`);
  assert(!content.includes('Wand2'), `No Wand2 icon in ${file}`);
  assert(!content.toLowerCase().includes('supercharge'), `No 'supercharge' buzzword in ${file}`);
  assert(!content.toLowerCase().includes('revolutionary'), `No 'revolutionary' buzzword in ${file}`);
  assert(!content.toLowerCase().includes('seamlessly'), `No 'seamlessly' buzzword in ${file}`);
}

const read = (file: string) => fs.readFileSync(path.join(marketingDir, file), 'utf8');

const heroContent = read('ThinkHero.tsx');
assert(!heroContent.includes('<textPath') && heroContent.includes('<canvas'), 'Hero uses one code layer without oversized placeholder text');
assert(
  /document\.fonts\.ready\.then\([\s\S]*?fit\(\);\s*canvas\.dataset\.ready[\s\S]*?eye\.observe\(canvas\)/.test(heroContent) &&
    !heroContent.includes('img.decode()'),
  'Hero draws the first frame with loaded fonts before revealing and animating it, independent of image decoding',
);
assert(read('HowItWorks.tsx').includes('There is no AI autocomplete, on purpose.'), 'Landing says that people write the code by hand');
assert(heroContent.includes('/images/thinker.webp') && heroContent.includes('alt="Marble statue'), 'Hero shows the thinker with alt text');
for (const file of ['ThinkHero.tsx', 'BlackHole.tsx', 'JudgeDemo.tsx', 'LanguagePile.tsx']) {
  assert(read(file).includes('prefers-reduced-motion'), `${file} respects reduced motion`);
}

const navContent = read('MarketingNav.tsx');
assert(navContent.includes('lg:hidden') && navContent.includes('lg:flex'), 'MarketingNav uses lg breakpoint for mobile/compact viewports');
assert(navContent.includes('/login') && navContent.includes('/signup'), 'MarketingNav links to log in and sign up');

const footerContent = read('MarketingFooter.tsx');
for (const href of ['/prompt', '/about', '/privacy', '/mcp']) {
  assert(footerContent.includes(href), `MarketingFooter links to ${href}`);
}

const mcpContent = read('McpSection.tsx');
assert(mcpContent.includes('href="/mcp"') && mcpContent.includes('create_challenge'), 'McpSection explains MCP and links to /mcp');

const stackContent = read('LanguageStack.tsx');
assert(stackContent.includes('TRACK_DEFINITIONS') && stackContent.includes('{drillCount}'), 'LanguageStack shows live tracks and challenge count');
assert(Object.keys(TRACK_DEFINITIONS).length === 10, 'TRACK_DEFINITIONS defines all 10 engineering tracks');
const builtInLanguages = new Set(SAMPLE_CHALLENGES.map((c) => c.language));
const shownLanguages = Array.from((/LANGUAGES = \[(.*?)\]/.exec(stackContent)?.[1] ?? '').matchAll(/'(\w+)'/g), (m) => m[1]);
assert(
  shownLanguages.length === builtInLanguages.size && shownLanguages.every((l) => builtInLanguages.has(l as never)),
  'LanguageStack shows exactly the languages with built-in challenges'
);

// The bug demo accepts a real fix and rejects a hard-coded one
assert(!judgeSlogan({ out: 'Code by ', other: 'keep it in your ' }).won, 'Bug demo starts broken');
assert(judgeSlogan({ out: 'Code by hand ', other: 'keep it in your head ' }).won, 'Bug demo accepts a real fix');
assert(!judgeSlogan({ out: 'Code by hand', other: 'Code by hand' }).won, 'Bug demo rejects a hard-coded answer');
assert(judgeSlogan({ err: 'x is not defined' }).say === 'x is not defined', 'Bug demo shows the real error');
assert(PORTRAIT.length === 150 * 86, 'Portrait data matches its grid');

const pagePath = path.resolve(__dirname, '../../../app/page.tsx');
assert(fs.existsSync(pagePath), 'src/app/page.tsx exists');
const pageContent = fs.readFileSync(pagePath, 'utf8');
assert(!pageContent.includes('\u2014'), 'Zero em dashes in src/app/page.tsx');
const order = ['MarketingNav', 'ThinkHero', 'BlackHole', 'FixTheBug', 'JudgeDemo', 'LanguageStack', 'McpSection', 'MarketingFooter'];
let previous = -1;
for (const component of order) {
  const position = pageContent.indexOf(`<${component}`);
  assert(position > previous, `Landing order includes ${component} in sequence`);
  previous = position;
}

// Regression check: browser client returns null safely when NEXT_PUBLIC_SUPABASE_* is absent
const prevUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const prevPub = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
const prevAnon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
try {
  delete process.env.NEXT_PUBLIC_SUPABASE_URL;
  delete process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  delete process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  assert(
    createSupabaseBrowserClient() === null,
    'createSupabaseBrowserClient returns null safely when NEXT_PUBLIC_SUPABASE_* vars are absent'
  );
} finally {
  if (prevUrl !== undefined) process.env.NEXT_PUBLIC_SUPABASE_URL = prevUrl;
  if (prevPub !== undefined) process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = prevPub;
  if (prevAnon !== undefined) process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = prevAnon;
}

console.log('--- Landing Page Verification: All checks passed! ---');
