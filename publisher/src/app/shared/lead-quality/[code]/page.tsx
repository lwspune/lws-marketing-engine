import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { LeadQualityReport } from "@/components/LeadQualityReport";
import { shareCodeMatches } from "@/lib/domain/qualityShare";
import { loadQuality } from "@/lib/leads/quality";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Lead quality · LWS Pune",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

// The lead quality page for people without a GoPost login (founder, 2026-12-25). Nobody is signed in, so it reads as the
// service role: the code is checked first, and only the report's counts are loaded (LWS Pune is the only organisation; the
// report's functions take none, so a second one needs an org filter here first).
export default async function SharedLeadQualityPage({ params, searchParams }: { params: { code: string }; searchParams: { source?: string | string[] } }) {
  if (!shareCodeMatches(params.code, process.env.QUALITY_SHARE_CODE)) notFound();
  const data = await loadQuality(createSupabaseAdminClient(), new Date());

  return (
    <main className="mx-auto max-w-5xl px-4 pb-16 pt-8">
      <LeadQualityReport data={data} asked={typeof searchParams.source === "string" ? searchParams.source : ""}
        path={`/shared/lead-quality/${params.code}`} audience="Anyone with this link can see this page, so please don’t pass it on." />
    </main>
  );
}
