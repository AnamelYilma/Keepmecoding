import { Suspense } from 'react';
import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import MarketingNav from '@/components/marketing/MarketingNav';
import HeroSection from '@/components/marketing/HeroSection';
import ValuePillars from '@/components/marketing/ValuePillars';
import StudioFeatureSection from '@/components/marketing/StudioFeatureSection';
import PromptCreatorSection from '@/components/marketing/PromptCreatorSection';
import McpFeatureSection from '@/components/marketing/McpFeatureSection';
import InvitesFeatureSection from '@/components/marketing/InvitesFeatureSection';
import TrackGrid from '@/components/marketing/TrackGrid';
import DeliberatePracticeCTA from '@/components/marketing/DeliberatePracticeCTA';
import MarketingFooter from '@/components/marketing/MarketingFooter';
import { getServerUser } from '@/lib/supabase/server';
import { SAMPLE_CHALLENGES } from '@/lib/sample-challenges';

export const metadata: Metadata = {
  title: 'KeepCoding | Code By Hand',
  description:
    'Short multi-file coding drills you solve by hand, checked by tests. 10 tracks and 5 languages, with no AI suggestions in the editor.',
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
    <div className="flex min-h-dvh flex-col bg-canvas font-sans text-foreground" id="top">
      <Suspense fallback={null}>
        <SignedInRedirect />
      </Suspense>
      <MarketingNav drillCount={SAMPLE_CHALLENGES.length} />
      <main className="flex-1">
        <HeroSection drillCount={SAMPLE_CHALLENGES.length} />
        <ValuePillars />
        <StudioFeatureSection />
        <PromptCreatorSection />
        <McpFeatureSection />
        <InvitesFeatureSection />
        <TrackGrid availableTracks={Array.from(new Set(SAMPLE_CHALLENGES.map((c) => c.track)))} />
        <DeliberatePracticeCTA />
      </main>
      <MarketingFooter />
    </div>
  );
}
