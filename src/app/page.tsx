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
    'Isolated multi-file coding drills with zero autocomplete across 10 engineering tracks and 5 languages.',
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
    <div className="min-h-screen bg-[#090A0F] text-[#F4F4F5] flex flex-col font-sans selection:bg-[#88BDA4]/25" id="top">
      <Suspense fallback={null}>
        <SignedInRedirect />
      </Suspense>
      <MarketingNav />
      <main className="flex-1">
        <HeroSection />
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
