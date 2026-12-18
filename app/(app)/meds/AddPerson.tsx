"use client";

import { useActionState, useState } from "react";
import { addPerson, type FormState } from "./actions";
import Icon from "../Icon";
import Sheet from "../Sheet";
import { Button } from "../ui";
import s from "./meds.module.css";

const INIT: FormState = { error: null };

/** Nút "Thêm người uống thuốc" ở màn hub: bấm -> mở Bottom Sheet nhập tên -> tạo và mở trang người đó. */
export default function AddPerson() {
  const [open, setOpen] = useState(false);
  const [state, formAction, pending] = useActionState(addPerson, INIT);

  return (
    <>
      <Button
        variant="primary"
        icon={<Icon name="personPlus" />}
        onClick={() => setOpen(true)}
      >
        Thêm người uống thuốc
      </Button>

      <Sheet
        open={open}
        onClose={() => {
          if (!pending) setOpen(false);
        }}
        title="Thêm người uống thuốc"
      >
        <form action={formAction} className={s.stack}>
          <label className={s.field}>
            <span className={s.fieldLabel}>Tên hiển thị</span>
            <input
              className={s.inp}
              name="name"
              placeholder="Ví dụ: Mẹ, Bố, Bé Na"
              required
              autoFocus
            />
          </label>
          {state.error ? (
            <p className={s.errBox} role="alert">
              {state.error}
            </p>
          ) : null}
          <div className={s.inlineBtnRow}>
            <Button
              variant="secondary"
              disabled={pending}
              onClick={() => setOpen(false)}
            >
              Hủy
            </Button>
            <Button type="submit" variant="primary" disabled={pending}>
              {pending ? "Đang thêm…" : "Thêm và mở"}
            </Button>
          </div>
        </form>
      </Sheet>
    </>
  );
}
