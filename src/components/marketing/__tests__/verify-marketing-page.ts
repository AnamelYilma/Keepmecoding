import fs from 'fs';
import path from 'path';
import { TRACK_DEFINITIONS } from '@/lib/prompts/master-prompt';
import { createSupabaseBrowserClient } from '@/lib/supabase/client';

function assert(condition: boolean, message: string) {
  if (!condition) {
    console.error(`[FAIL] ${message}`);
    throw new Error(message);
  }
  console.log(`[PASS] ${message}`);
}

console.log('--- Verifying KeepCoding Minimalist Landing Page ---');

const marketingDir = path.resolve(__dirname, '..');
const requiredFiles = [
  'MarketingNav.tsx',
  'HeroSection.tsx',
  'ValuePillars.tsx',
  'StudioFeatureSection.tsx',
  'StudioCodeBox.tsx',
  'PromptCreatorSection.tsx',
  'McpFeatureSection.tsx',
  'InvitesFeatureSection.tsx',
  'TrackGrid.tsx',
  'DeliberatePracticeCTA.tsx',
  'MarketingFooter.tsx',
];

for (const file of requiredFiles) {
  const fullPath = path.join(marketingDir, file);
  assert(fs.existsSync(fullPath), `Marketing file exists: ${file}`);
}

// Verify artificial code box and legacy images are removed
assert(
  !fs.existsSync(path.join(marketingDir, 'InteractiveHeroWorkbench.tsx')),
  'Removed artificial hero code box component (InteractiveHeroWorkbench.tsx)'
);
assert(
  !fs.existsSync(path.join(marketingDir, 'VisualShowcase.tsx')),
  'Removed verbose VisualShowcase.tsx section'
);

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
  assert(!content.includes('hero-climber'), `Retired legacy climber image in ${file}`);
  assert(!content.includes('taking-control'), `Retired mismatched cartoon image in ${file}`);
}

const heroContent = fs.readFileSync(path.join(marketingDir, 'HeroSection.tsx'), 'utf8');
assert(!heroContent.includes('clipPath'), 'HeroSection does not use rigid SVG clipPath notches');
assert(!heroContent.includes('InteractiveHeroWorkbench'), 'HeroSection has no artificial code box');
assert(!heroContent.includes('StudioCodeBox'), 'HeroSection keeps code box out of the hero');
assert(/\bCode<\/span>\s*<span[^>]*>by<\/span>\s*<span[^>]*>hand\./.test(heroContent), 'HeroSection keeps the Code by hand brand line');
assert(heroContent.includes('/signup') && heroContent.includes('You need an account'), 'HeroSection pairs one start action with the sign-in requirement');

assert(heroContent.includes('/images/coder-keycap.png'), 'Hero keeps the keycap scene');
assert(!heroContent.includes('<svg') && !heroContent.includes('Daily coding practice'), 'Hero omits the underline and badge');
assert(heroContent.includes('/challenges') && heroContent.includes('{drillCount}'), 'Browse shows the live drill count');

const studioContent = fs.readFileSync(path.join(marketingDir, 'StudioFeatureSection.tsx'), 'utf8');
assert(studioContent.includes('StudioCodeBox'), 'StudioFeatureSection includes StudioCodeBox after Section 02');

const navContent = fs.readFileSync(path.join(marketingDir, 'MarketingNav.tsx'), 'utf8');
assert(!navContent.includes("minWidth: '240px'"), 'MarketingNav removes colliding 240px minWidth lock');
assert(navContent.includes('lg:hidden') && navContent.includes('lg:flex'), 'MarketingNav uses lg breakpoint for mobile/compact viewports');

const trackContent = fs.readFileSync(path.join(marketingDir, 'TrackGrid.tsx'), 'utf8');
assert(trackContent.includes('TRACK_DEFINITIONS'), 'TrackGrid sources all 10 tracks from TRACK_DEFINITIONS');
assert(Object.keys(TRACK_DEFINITIONS).length === 10, 'TRACK_DEFINITIONS defines all 10 engineering tracks');
assert(trackContent.includes('aria-live="polite"'), 'TrackGrid exposes aria-live="polite" filter count');

const ctaContent = fs.readFileSync(path.join(marketingDir, 'DeliberatePracticeCTA.tsx'), 'utf8');
assert(!ctaContent.includes('No account required'), 'DeliberatePracticeCTA avoids inaccurate no-account claim');
assert(!ctaContent.includes('ambient-glow'), 'DeliberatePracticeCTA avoids blurry glow blobs');

const pagePath = path.resolve(__dirname, '../../../app/page.tsx');
assert(fs.existsSync(pagePath), 'src/app/page.tsx exists');
const pageContent = fs.readFileSync(pagePath, 'utf8');
assert(!pageContent.includes('\u2014'), 'Zero em dashes in src/app/page.tsx');
assert(pageContent.includes('MarketingNav'), 'src/app/page.tsx includes MarketingNav');
assert(pageContent.includes('HeroSection'), 'src/app/page.tsx includes HeroSection');
assert(pageContent.includes('ValuePillars'), 'src/app/page.tsx includes ValuePillars');
assert(pageContent.includes('StudioFeatureSection'), 'src/app/page.tsx includes StudioFeatureSection');
assert(pageContent.includes('PromptCreatorSection'), 'src/app/page.tsx includes PromptCreatorSection');
assert(pageContent.includes('McpFeatureSection'), 'src/app/page.tsx includes McpFeatureSection');
assert(pageContent.includes('InvitesFeatureSection'), 'src/app/page.tsx includes InvitesFeatureSection');
assert(pageContent.includes('TrackGrid'), 'src/app/page.tsx includes TrackGrid');

const order = ['MarketingNav', 'HeroSection', 'ValuePillars', 'StudioFeatureSection', 'PromptCreatorSection',
  'McpFeatureSection', 'InvitesFeatureSection', 'TrackGrid', 'DeliberatePracticeCTA', 'MarketingFooter'];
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

console.log('--- Minimalist Landing Page Verification: All checks passed! ---');
