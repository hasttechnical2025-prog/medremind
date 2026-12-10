import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getMyProfile } from "@/lib/data/profile";
import { getViewablePeople } from "@/lib/data/people";
import { getPrescriptionsForPerson } from "@/lib/data/meds";
import MedForm from "../MedForm";
import styles from "../../ui.module.css";

export const dynamic = "force-dynamic";

export default async function NewMedPage({
  searchParams,
}: {
  searchParams: Promise<{ p?: string; rx?: string }>;
}) {
  const supabase = await createClient();
  const profile = await getMyProfile(supabase);
  if (!profile) return null;
  if (profile.role !== "admin") redirect("/");

  const { p, rx } = await searchParams;
  const people = await getViewablePeople(supabase);
  const personId = p && people.some((x) => x.id === p) ? p : people[0]?.id;
  if (!personId) return <p className={styles.note}>Chưa có người dùng thuốc.</p>;

  const prescriptions = await getPrescriptionsForPerson(supabase, personId);
  const personName = people.find((x) => x.id === personId)?.display_name;
  return (
    <MedForm
      personId={personId}
      personName={personName}
      med={null}
      prescriptions={prescriptions}
      defaultRxId={rx}
    />
  );
}
