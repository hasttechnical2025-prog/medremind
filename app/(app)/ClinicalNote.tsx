import Icon from "./Icon";
import s from "./clinicalNote.module.css";

/** Dòng tuyên bố giới hạn lâm sàng (A9) — vừa nhắc nhở, vừa cảnh báo nhẹ. */
export default function ClinicalNote() {
  return (
    <p className={s.note} role="note">
      <Icon name="alertTri" className={s.ico} />
      <span>
        App chỉ nhắc và ghi lại - <strong className={s.emph}>KHÔNG</strong> thay
        lời dặn của bác{"\u00A0"}sĩ hoặc dược{"\u00A0"}sĩ.
      </span>
    </p>
  );
}
