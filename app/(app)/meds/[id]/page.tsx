import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getMyProfile } from "@/lib/data/profile";
import { getFamilyMedNames, getMed, getPrescriptionsForPerson } from "@/lib/data/meds";
import { resolveMedReturnTo } from "@/lib/nav";
import MedForm from "../MedForm";

export const dynamic = "force-dynamic";

export default async function EditMedPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ p?: string; rx?: string; from?: string }>;
}) {
  const supabase = await createClient();
  const profile = await getMyProfile();
  if (!profile) return null;
  if (profile.role !== "admin") redirect("/");

  const [{ id }, query] = await Promise.all([params, searchParams]);
  const med = await getMed(supabase, id);
  if (!med) redirect("/meds");

  const [prescriptions, knownMedNames, personRes, takenRes] = await Promise.all([
    getPrescriptionsForPerson(supabase, med.person_id),
    getFamilyMedNames(supabase),
    supabase.from("mr_people").select("display_name").eq("id", med.person_id).maybeSingle(),
    supabase
      .from("mr_dose_events")
      .select("id", { count: "exact", head: true })
      .eq("medication_id", id)
      .eq("status", "taken"),
  ]);
  const personName = (personRes.data as { display_name: string } | null)?.display_name;
  // Chỉ cho "Xóa hẳn" khi chưa có liều đã uống; còn lại dùng "Ngừng thuốc" để giữ lịch sử.
  const canHardDelete = (takenRes.count ?? 0) === 0;
  const returnTo = resolveMedReturnTo(query, {
    personId: med.person_id,
    rxId: med.prescription_id,
  });

  return (
    <MedForm
      personId={med.person_id}
      personName={personName}
      med={med}
      prescriptions={prescriptions}
      returnTo={returnTo}
      canHardDelete={canHardDelete}
      knownMedNames={knownMedNames}
    />
  );
}
