import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getMyProfile } from "@/lib/data/profile";
import { getMed, getPrescriptionsForPerson } from "@/lib/data/meds";
import MedForm from "../MedForm";

export const dynamic = "force-dynamic";

export default async function EditMedPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const supabase = await createClient();
  const profile = await getMyProfile(supabase);
  if (!profile) return null;
  if (profile.role !== "admin") redirect("/");

  const { id } = await params;
  const med = await getMed(supabase, id);
  if (!med) redirect("/meds");

  const prescriptions = await getPrescriptionsForPerson(supabase, med.person_id);
  return <MedForm personId={med.person_id} med={med} prescriptions={prescriptions} />;
}
