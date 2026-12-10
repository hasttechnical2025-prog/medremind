"use client";

import { useRouter } from "next/navigation";
import type { Person } from "@/lib/types";
import styles from "../ui.module.css";

/** Luôn hiện rõ đang thao tác thuốc cho AI. Nhiều người -> chọn được (đổi ?p=). */
export default function PersonSelect({
  people,
  selected,
}: {
  people: Person[];
  selected: string;
}) {
  const router = useRouter();
  const current = people.find((p) => p.id === selected);
  return (
    <div className={styles.personBar}>
      <span className={styles.personBarLabel}>Người uống thuốc</span>
      {people.length > 1 ? (
        <select
          className={styles.personSelect}
          value={selected}
          aria-label="Chọn người uống thuốc"
          onChange={(e) => router.push(`/meds?p=${e.target.value}`)}
        >
          {people.map((p) => (
            <option key={p.id} value={p.id}>
              {p.display_name}
            </option>
          ))}
        </select>
      ) : (
        <span className={styles.personName}>{current?.display_name ?? "—"}</span>
      )}
    </div>
  );
}
