import { createClient } from "@/lib/supabase/server";
import { getMyProfile } from "@/lib/data/profile";
import { getViewablePeople } from "@/lib/data/people";
import { getTodayDosesByPeople, getRecentTakenByPeople } from "@/lib/data/doses";
import { getAsNeededByPeople } from "@/lib/data/meds";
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

  const personIds = people.map((p) => p.id);
  const [dosesByPerson, asNeededByPerson, recentTakenByMed, settings] =
    await Promise.all([
      getTodayDosesByPeople(supabase, personIds),
      getAsNeededByPeople(supabase, personIds),
      getRecentTakenByPeople(supabase, personIds),
      getSettings(supabase),
    ]);

  const rosterPeople: RosterPerson[] = people.map((p) => ({
    id: p.id,
    name: p.display_name,
    // Liều có lịch nằm ở các buổi Sáng/Trưa/Chiều/Tối; liều dùng khi cần nằm ở khối riêng (M2).
    doses: (dosesByPerson[p.id] ?? []).filter((d) => !d.medication?.as_needed),
    asNeeded: asNeededByPerson[p.id] ?? [],
  }));

  const canConfirm = profile.role === "user" || profile.role === "admin";

  return (
    <TodayRoster
      people={rosterPeople}
      recentTakenByMed={recentTakenByMed}
      canConfirm={canConfirm}
      isAdmin={profile.role === "admin"}
      isFollower={profile.role === "follower"}
      myId={profile.id}
      alertAfterMinutes={settings?.alert_after_minutes ?? 30}
      missedAfterMinutes={settings?.missed_after_minutes ?? 120}
    />
  );
}
