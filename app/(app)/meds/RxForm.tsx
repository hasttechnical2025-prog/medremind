"use client";

import { useActionState, useRef, useState } from "react";
import { savePrescription, type FormState } from "./actions";
import type { Prescription } from "@/lib/types";
import DatePicker from "../DatePicker";
import Icon from "../Icon";
import { Button, StickyFooter } from "../ui";
import s from "./meds.module.css";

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
  const formRef = useRef<HTMLFormElement>(null);
  const [issued, setIssued] = useState(rx?.issued_on ?? defaultIssued);
  const [state, formAction, pending] = useActionState<FormState, FormData>(
    savePrescription,
    { error: null },
  );

  // rx === null là màn Modal Form (/meds/rx/new, đã ẩn BottomNav) -> dùng StickyFooter cố định đáy.
  // rx != null nằm trong <details> ở /meds/rx/[id] (có BottomNav) -> nút inline.
  const isStandalone = rx === null;

  return (
    <div className={s.stack}>
      <form ref={formRef} id="rx-form" action={formAction} className={s.formCard}>
        {rx ? <input type="hidden" name="id" value={rx.id} /> : null}
        <input type="hidden" name="person_id" value={personId} />
        <input type="hidden" name="issued_on" value={issued} />

        <label className={s.field}>
          <span className={s.fieldLabel}>Tiêu đề đơn</span>
          <input
            className={s.inp}
            name="title"
            defaultValue={rx?.title ?? defaultTitle}
            required
          />
          <span className={s.fieldHint}>Không ghi tên bệnh.</span>
        </label>

        <div className={s.field}>
          <span className={s.fieldLabel}>Ngày cấp</span>
          <DatePicker
            value={issued}
            onChange={setIssued}
            title="Chọn ngày cấp đơn"
          />
        </div>

        <label className={s.field}>
          <span className={s.fieldLabel}>Nơi cấp / bác sĩ</span>
          <input
            className={s.inp}
            name="issuer"
            placeholder="(không bắt buộc)"
            defaultValue={rx?.issuer ?? ""}
          />
        </label>

        <label className={s.field}>
          <span className={s.fieldLabel}>Ghi chú</span>
          <textarea
            className={s.inp}
            name="notes"
            rows={2}
            placeholder="(không bắt buộc, không ghi tên bệnh)"
            defaultValue={rx?.notes ?? ""}
          />
        </label>

        {state.error ? (
          <p className={s.errBox} role="alert">
            {state.error}
          </p>
        ) : null}

        {!isStandalone ? (
          <div className={s.inlineBtnRow}>
            <Button
              type="button"
              variant="secondary"
              onClick={() => {
                formRef.current?.closest("details")?.removeAttribute("open");
              }}
            >
              Đóng
            </Button>
            <Button
              type="submit"
              variant="primary"
              icon={<Icon name="check" />}
              disabled={pending}
            >
              {pending ? "Đang lưu…" : "Lưu đơn"}
            </Button>
          </div>
        ) : null}
      </form>

      {isStandalone ? (
        <StickyFooter>
          <Button variant="secondary" href={`/meds?p=${personId}`} prefetch>
            Hủy
          </Button>
          <Button
            type="submit"
            form="rx-form"
            variant="primary"
            icon={<Icon name="check" />}
            disabled={pending}
          >
            {pending ? "Đang tạo…" : "Tạo đơn"}
          </Button>
        </StickyFooter>
      ) : null}
    </div>
  );
}
