import { createClient } from "@/lib/supabase/server";
import { getMyProfile } from "@/lib/data/profile";
import { getViewablePeople } from "@/lib/data/people";
import { getHistoryByPeople } from "@/lib/data/doses";
import HistoryRoster, { type HistoryPerson } from "./HistoryRoster";
import styles from "../ui.module.css";

export const dynamic = "force-dynamic";

export default async function HistoryPage() {
  const supabase = await createClient();
  const profile = await getMyProfile();
  if (!profile) return null;

  const people = await getViewablePeople();
  if (!people.length) {
    return <p className={styles.note}>Chưa có lần uống nào.</p>;
  }

  const byPerson = await getHistoryByPeople(
    supabase,
    people.map((p) => p.id),
  );
  const rosterPeople: HistoryPerson[] = people.map((p) => ({
    id: p.id,
    name: p.display_name,
    doses: byPerson[p.id] ?? [],
  }));

  return (
    <HistoryRoster people={rosterPeople} isAdmin={profile.role === "admin"} />
  );
}
