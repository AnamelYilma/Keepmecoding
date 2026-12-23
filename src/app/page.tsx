import { Suspense } from 'react';
import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import MarketingNav from '@/components/marketing/MarketingNav';
import ThinkHero from '@/components/marketing/ThinkHero';
import HowItWorks from '@/components/marketing/HowItWorks';
import BlackHole from '@/components/marketing/BlackHole';
import FixTheBug from '@/components/marketing/FixTheBug';
import JudgeDemo from '@/components/marketing/JudgeDemo';
import LanguageStack from '@/components/marketing/LanguageStack';
import McpSection from '@/components/marketing/McpSection';
import MarketingFooter from '@/components/marketing/MarketingFooter';
import styles from '@/components/marketing/landing.module.css';
import { getServerUser } from '@/lib/supabase/server';
import { SAMPLE_CHALLENGES } from '@/lib/sample-challenges';

export const metadata: Metadata = {
  title: 'Keep Me Coding | Code By Hand',
  description:
    'Short coding challenges you solve by hand, checked by tests. 10 tracks and 5 languages, with no AI suggestions in the editor.',
};

async function SignedInRedirect() {
  const currentUser = await getServerUser();
  if (currentUser) {
    redirect('/challenges');
  }
  return null;
}

export default function HomePage() {
  return (
    <div className={`kmc ${styles.landing}`} id="top">
      <Suspense fallback={null}>
        <SignedInRedirect />
      </Suspense>
      <MarketingNav drillCount={SAMPLE_CHALLENGES.length} />
      <main>
        <ThinkHero />
        <HowItWorks />
        <BlackHole />
        <FixTheBug />
        <JudgeDemo />
        <LanguageStack
          drillCount={SAMPLE_CHALLENGES.length}
          availableTracks={Array.from(new Set(SAMPLE_CHALLENGES.map((c) => c.track)))}
        />
        <McpSection />
      </main>
      <MarketingFooter />
    </div>
  );
}
