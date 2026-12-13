import { redirect } from "next/navigation";
import { getMyProfile } from "@/lib/data/profile";
import AppShell from "./AppShell";
import ApplyLargeText from "./ApplyLargeText";
import IntroGate from "./IntroGate";
import LockedScreen from "./LockedScreen";
import RegisterSW from "./RegisterSW";
import ScrollTop from "./ScrollTop";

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

  return (
    <>
      <ApplyLargeText value={profile.large_text} />
      <RegisterSW />
      <ScrollTop />
      <AppShell
        profile={{ display_name: profile.display_name, role: profile.role }}
      >
        {children}
      </AppShell>
      {profile.onboarded_at ? null : <IntroGate />}
    </>
  );
}
