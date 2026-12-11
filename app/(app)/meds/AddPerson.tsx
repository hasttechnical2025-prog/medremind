"use client";

import { useActionState, useState } from "react";
import { addPerson, type FormState } from "./actions";
import Icon from "../Icon";
import styles from "../ui.module.css";

const INIT: FormState = { error: null };

/** Nút "+ Thêm người uống thuốc" ở màn hub: bấm -> nhập tên -> tạo rồi mở trang người đó. */
export default function AddPerson() {
  const [open, setOpen] = useState(false);
  const [state, formAction, pending] = useActionState(addPerson, INIT);

  if (!open) {
    return (
      <button type="button" className={styles.go} onClick={() => setOpen(true)}>
        <Icon name="personPlus" />
        Thêm người uống thuốc
      </button>
    );
  }

  return (
    <form action={formAction} className={styles.subPanel}>
      <label className={styles.field}>
        <span className={styles.flabel}>Tên người uống thuốc</span>
        <input className={styles.inp} name="name" placeholder="vd: Mẹ, Bố, Bé Na" autoFocus />
      </label>
      {state.error ? <p className={styles.errRow}>{state.error}</p> : null}
      <div className={styles.btnRow}>
        <button type="button" className={styles.sec} onClick={() => setOpen(false)}>
          Hủy
        </button>
        <button type="submit" className={styles.go} disabled={pending}>
          {pending ? "Đang thêm…" : "Thêm và mở"}
        </button>
      </div>
    </form>
  );
}
