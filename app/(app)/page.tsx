import { createClient } from "@/lib/supabase/server";
import { getMyProfile } from "@/lib/data/profile";
import { getViewablePeople } from "@/lib/data/people";
import { getTodayDosesByPeople } from "@/lib/data/doses";
import { getSettings } from "@/lib/data/settings";
import TodayRoster, { type RosterPerson } from "./TodayRoster";
import styles from "./ui.module.css";

export const dynamic = "force-dynamic";

export default async function TodayPage() {
  const supabase = await createClient();
  const profile = await getMyProfile();
  if (!profile) return null;

  const people = await getViewablePeople();
  if (!people.length) {
    return (
      <p className={styles.note}>
        Chưa có người dùng thuốc nào. Admin thêm giúp bạn.
      </p>
    );
  }

  const [dosesByPerson, settings] = await Promise.all([
    getTodayDosesByPeople(
      supabase,
      people.map((p) => p.id),
    ),
    getSettings(supabase),
  ]);
  const rosterPeople: RosterPerson[] = people.map((p) => ({
    id: p.id,
    name: p.display_name,
    doses: dosesByPerson[p.id] ?? [],
  }));

  const canConfirm = profile.role === "user" || profile.role === "admin";

  return (
    <TodayRoster
      people={rosterPeople}
      canConfirm={canConfirm}
      isFollower={profile.role === "follower"}
      myId={profile.id}
      alertAfterMinutes={settings?.alert_after_minutes ?? 30}
      missedAfterMinutes={settings?.missed_after_minutes ?? 120}
    />
  );
}
