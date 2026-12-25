import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getMyProfile } from "@/lib/data/profile";
import { getViewablePeople } from "@/lib/data/people";
import { getFamilyMedNames, getPrescriptionsForPerson } from "@/lib/data/meds";
import { resolveMedReturnTo } from "@/lib/nav";
import MedForm from "../MedForm";
import styles from "../../ui.module.css";

export const dynamic = "force-dynamic";

export default async function NewMedPage({
  searchParams,
}: {
  searchParams: Promise<{ p?: string; rx?: string }>;
}) {
  const supabase = await createClient();
  const profile = await getMyProfile();
  if (!profile) return null;
  if (profile.role !== "admin") redirect("/");

  const { p, rx } = await searchParams;
  const people = await getViewablePeople();
  const personId = p && people.some((x) => x.id === p) ? p : people[0]?.id;
  if (!personId) return <p className={styles.note}>Chưa có người dùng thuốc.</p>;

  const [prescriptions, knownMedNames] = await Promise.all([
    getPrescriptionsForPerson(supabase, personId),
    getFamilyMedNames(supabase),
  ]);
  const personName = people.find((x) => x.id === personId)?.display_name;
  const returnTo = resolveMedReturnTo({ p: personId, rx }, { personId });
  return (
    <MedForm
      personId={personId}
      personName={personName}
      med={null}
      prescriptions={prescriptions}
      defaultRxId={rx}
      returnTo={returnTo}
      knownMedNames={knownMedNames}
    />
  );
}
