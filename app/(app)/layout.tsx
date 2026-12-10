import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getMyProfile } from "@/lib/data/profile";
import { getViewablePeople } from "@/lib/data/people";
import AppShell from "./AppShell";
import ApplyLargeText from "./ApplyLargeText";
import IntroGate from "./IntroGate";
import LockedScreen from "./LockedScreen";

export const dynamic = "force-dynamic";

export default async function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const supabase = await createClient();
  const profile = await getMyProfile(supabase);
  if (!profile) redirect("/login");
  if (!profile.active) {
    return (
      <>
        <ApplyLargeText value={false} />
        <LockedScreen />
      </>
    );
  }

  const people = await getViewablePeople(supabase);

  return (
    <>
      <ApplyLargeText value={profile.large_text} />
      <AppShell
        profile={{ display_name: profile.display_name, role: profile.role }}
        people={people}
      >
        {children}
      </AppShell>
      {profile.onboarded_at ? null : <IntroGate />}
    </>
  );
}
