"use client";

import { useActionState, useState } from "react";
import { useRouter } from "next/navigation";
import { savePrescription, type FormState } from "./actions";
import type { Prescription } from "@/lib/types";
import DatePicker from "../DatePicker";
import styles from "../ui.module.css";

export default function RxForm({
  personId,
  rx,
  defaultTitle,
  defaultIssued,
}: {
  personId: string;
  rx: Prescription | null;
  defaultTitle: string;
  defaultIssued: string;
}) {
  const router = useRouter();
  const [issued, setIssued] = useState(rx?.issued_on ?? defaultIssued);
  const [state, formAction, pending] = useActionState<FormState, FormData>(
    savePrescription,
    { error: null },
  );

  return (
    <form action={formAction} className={styles.form}>
      {rx ? <input type="hidden" name="id" value={rx.id} /> : null}
      <input type="hidden" name="person_id" value={personId} />

      <label className={styles.field}>
        <span className={styles.flabel}>Tiêu đề đơn</span>
        <input
          className={styles.inp}
          name="title"
          defaultValue={rx?.title ?? defaultTitle}
          required
        />
        <span className={styles.hint}>Không ghi tên bệnh.</span>
      </label>

      <div className={styles.field}>
        <span className={styles.flabel}>Ngày cấp</span>
        <input type="hidden" name="issued_on" value={issued} />
        <DatePicker value={issued} onChange={setIssued} title="Chọn ngày cấp đơn" />
      </div>

      <label className={styles.field}>
        <span className={styles.flabel}>Nơi cấp / bác sĩ</span>
        <input
          className={styles.inp}
          name="issuer"
          placeholder="(không bắt buộc)"
          defaultValue={rx?.issuer ?? ""}
        />
      </label>

      <label className={styles.field}>
        <span className={styles.flabel}>Ghi chú</span>
        <textarea
          className={styles.inp}
          name="notes"
          rows={2}
          placeholder="(không bắt buộc, không ghi tên bệnh)"
          defaultValue={rx?.notes ?? ""}
        />
      </label>

      {state.error ? <p className={styles.errRow}>{state.error}</p> : null}

      <div className={styles.btnRow}>
        <button
          type="button"
          className={styles.sec}
          onClick={() => router.push(`/meds?p=${personId}`)}
        >
          Hủy
        </button>
        <button type="submit" className={styles.go} disabled={pending}>
          {pending ? "Đang lưu…" : rx ? "Lưu đơn" : "Tạo đơn"}
        </button>
      </div>
    </form>
  );
}
