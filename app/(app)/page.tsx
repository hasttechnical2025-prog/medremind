import { createClient } from "@/lib/supabase/server";
import { getMyProfile } from "@/lib/data/profile";
import { getViewablePeople } from "@/lib/data/people";
import { getTodayDoses } from "@/lib/data/doses";
import TodayView from "./TodayView";
import styles from "./ui.module.css";

export const dynamic = "force-dynamic";

export default async function TodayPage({
  searchParams,
}: {
  searchParams: Promise<{ p?: string }>;
}) {
  const sp = await searchParams;
  const supabase = await createClient();
  const profile = await getMyProfile(supabase);
  if (!profile) return null;

  const people = await getViewablePeople(supabase);
  if (!people.length) {
    return (
      <p className={styles.note}>
        Chưa có người dùng thuốc nào. Admin thêm giúp bạn.
      </p>
    );
  }

  const person = people.find((p) => p.id === sp.p) ?? people[0];
  const doses = await getTodayDoses(supabase, person.id);
  const canConfirm = profile.role === "user" || profile.role === "admin";
  const showName = profile.role !== "user" || people.length > 1;

  return (
    <TodayView
      key={person.id}
      personName={person.display_name}
      showName={showName}
      canConfirm={canConfirm}
      isFollower={profile.role === "follower"}
      myId={profile.id}
      initialDoses={doses}
    />
  );
}
