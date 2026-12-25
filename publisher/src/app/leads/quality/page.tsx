import Link from "next/link";
import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { memberAccess } from "@/lib/supabase/access";
import { Nav } from "@/components/Nav";
import { LeadQualityReport } from "@/components/LeadQualityReport";
import { loadQuality } from "@/lib/leads/quality";

export const dynamic = "force-dynamic";

// Lead quality (founder, 2026-12-18; migration 0043): what "update leads" reports in chat, for owners at any time.
export default async function LeadQualityPage({ searchParams }: { searchParams: { source?: string | string[] } }) {
  const supabase = createSupabaseServerClient();
  const access = await memberAccess(supabase);
  if (!access.inbox) redirect("/");
  const data = await loadQuality(supabase, new Date());

  return (
    <>
      <Nav current="leads" ads={access.ads} inbox />
      <main className="mx-auto max-w-5xl px-4 pb-16 pt-8">
        <p className="mb-2 text-sm"><Link className="link" href="/leads">&larr; Leads list</Link></p>
        <LeadQualityReport data={data} asked={typeof searchParams.source === "string" ? searchParams.source : ""}
          path="/leads/quality" audience="Only owners and people with the shared link can see these numbers." />
      </main>
    </>
  );
}
