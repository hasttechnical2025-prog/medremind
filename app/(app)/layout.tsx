import { redirect } from "next/navigation";
import { getMyProfile } from "@/lib/data/profile";
import { getViewablePeople } from "@/lib/data/people";
import AppShell from "./AppShell";
import ApplyLargeText from "./ApplyLargeText";
import IntroGate from "./IntroGate";
import LockedScreen from "./LockedScreen";
import RegisterSW from "./RegisterSW";

export const dynamic = "force-dynamic";

export default async function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const profile = await getMyProfile();
  if (!profile) redirect("/login");
  if (!profile.active) {
    return (
      <>
        <ApplyLargeText value={false} />
        <LockedScreen />
      </>
    );
  }

  const people = await getViewablePeople();

  return (
    <>
      <ApplyLargeText value={profile.large_text} />
      <RegisterSW />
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
