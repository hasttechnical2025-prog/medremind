"use client";

import { useActionState, useState } from "react";
import { useRouter } from "next/navigation";
import type { CareAccount, PersonCare } from "@/lib/types";
import {
  addCareAccount,
  addFollowerExisting,
  removeFollower,
  setOwnerExisting,
  unlinkOwner,
  type CareState,
} from "./actions";
import Icon from "../Icon";
import styles from "../ui.module.css";

const INIT: CareState = { error: null, cred: null };

function CredCard({ cred }: { cred: { username: string; password: string } }) {
  return (
    <div className={styles.cred}>
      <div className={styles.credTitle}>Ghi lại mật khẩu tạm (chỉ hiện một lần)</div>
      <div className={styles.credRow}>
        <span>Tên đăng nhập</span>
        <strong>{cred.username}</strong>
      </div>
      <div className={styles.credRow}>
        <span>Mật khẩu tạm</span>
        <strong>{cred.password}</strong>
      </div>
      <div className={styles.hint}>Đưa cho họ để đăng nhập, rồi họ tự đổi mật khẩu.</div>
    </div>
  );
}

/** Form tạo tài khoản mới (chủ xác nhận hoặc người theo dõi). */
function CreateAccountForm({
  personId,
  relation,
  defaultName,
  onDone,
}: {
  personId: string;
  relation: "owner" | "follower";
  defaultName?: string;
  onDone: () => void;
}) {
  const [state, formAction, pending] = useActionState(addCareAccount, INIT);
  if (state.cred) {
    return (
      <div className={styles.subPanel}>
        <CredCard cred={state.cred} />
        <button type="button" className={styles.go} onClick={onDone}>
          Đã ghi lại
        </button>
      </div>
    );
  }
  return (
    <form action={formAction} className={styles.subPanel}>
      <input type="hidden" name="person_id" value={personId} />
      <input type="hidden" name="relation" value={relation} />
      <label className={styles.field}>
        <span className={styles.flabel}>Tên hiển thị</span>
        <input className={styles.inp} name="display_name" defaultValue={defaultName ?? ""} />
      </label>
      <label className={styles.field}>
        <span className={styles.flabel}>Tên đăng nhập</span>
        <input className={styles.inp} name="username" autoCapitalize="none" placeholder="vd: me, bo, kien" />
      </label>
      {state.error ? <p className={styles.errRow}>{state.error}</p> : null}
      <div className={styles.btnRow}>
        <button type="button" className={styles.sec} onClick={onDone}>
          Hủy
        </button>
        <button type="submit" className={styles.go} disabled={pending}>
          {pending ? "Đang tạo…" : "Tạo tài khoản"}
        </button>
      </div>
    </form>
  );
}

/** Form chọn một tài khoản có sẵn. */
function PickExistingForm({
  personId,
  action,
  candidates,
  submitLabel,
  onDone,
}: {
  personId: string;
  action: (fd: FormData) => Promise<void>;
  candidates: CareAccount[];
  submitLabel: string;
  onDone: () => void;
}) {
  if (!candidates.length) {
    return (
      <div className={styles.subPanel}>
        <p className={styles.hint}>Chưa có tài khoản phù hợp. Hãy tạo tài khoản mới.</p>
        <button type="button" className={`${styles.sec} ${styles.block}`} onClick={onDone}>
          Đóng
        </button>
      </div>
    );
  }
  return (
    <form action={action} className={styles.subPanel}>
      <input type="hidden" name="person_id" value={personId} />
      <label className={styles.field}>
        <span className={styles.flabel}>Chọn tài khoản</span>
        <select className={styles.inp} name="profile_id" defaultValue={candidates[0].id}>
          {candidates.map((c) => (
            <option key={c.id} value={c.id}>
              {c.display_name} (@{c.username})
            </option>
          ))}
        </select>
      </label>
      <div className={styles.btnRow}>
        <button type="button" className={styles.sec} onClick={onDone}>
          Hủy
        </button>
        <button type="submit" className={styles.go}>
          {submitLabel}
        </button>
      </div>
    </form>
  );
}

export default function CareSection({
  personId,
  personName,
  care,
  candidates,
}: {
  personId: string;
  personName: string;
  care: PersonCare;
  candidates: CareAccount[];
}) {
  const router = useRouter();
  const [ownerMode, setOwnerMode] = useState<null | "create" | "pick">(null);
  const [followerMode, setFollowerMode] = useState<null | "create" | "pick">(null);

  const followerIds = new Set(care.followers.map((f) => f.id));
  const ownerCandidates = candidates.filter(
    (c) => c.role === "user" && c.id !== care.owner?.id,
  );
  const followerCandidates = candidates.filter(
    (c) => c.role === "follower" && !followerIds.has(c.id),
  );

  return (
    <div className={styles.adminWrap}>
      <div className={styles.sectionTitle}>
        <Icon name="heart" className={styles.icoAcc} />
        Ai lo thuốc cho {personName}
      </div>

      {/* Người xác nhận (chủ) */}
      <div className={styles.careGrp}>
        <div className={styles.flabel}>
          <Icon name="userCheck" className={styles.icoAcc} />
          Người xác nhận đã uống
        </div>
        {care.owner ? (
          <div className={styles.careBody}>
            <div className={styles.acc}>
              <div className={styles.accTop}>
                <div>
                  <div className={styles.mn}>
                    {care.owner.display_name}
                    <span className={`${styles.badge} ${styles.ok}`} style={{ marginLeft: "0.5rem" }}>
                      {care.owner.active ? "Đã bật" : "Đã khóa"}
                    </span>
                  </div>
                  <div className={styles.md}>Đăng nhập: @{care.owner.username}</div>
                </div>
              </div>
              <form action={unlinkOwner} className={styles.accActions}>
                <input type="hidden" name="person_id" value={personId} />
                <button type="submit" className={`${styles.sec} ${styles.secDng}`}>
                  Gỡ tài khoản xác nhận
                </button>
              </form>
            </div>
          </div>
        ) : (
          <>
            <p className={styles.careNote}>
              Chưa có. Hiện admin xác nhận giúp. Cấp tài khoản để {personName} tự xác nhận, hoặc giao cho người nhà.
            </p>
            <div className={styles.careBody}>
              {ownerMode === null ? (
                <div className={styles.accActions}>
                  <button type="button" className={styles.sec} onClick={() => setOwnerMode("create")}>
                    <Icon name="personPlus" />
                    Cho {personName} tự đăng nhập
                  </button>
                  {ownerCandidates.length ? (
                    <button type="button" className={styles.sec} onClick={() => setOwnerMode("pick")}>
                      <Icon name="person" />
                      Giao cho tài khoản có sẵn
                    </button>
                  ) : null}
                </div>
              ) : null}
              {ownerMode === "create" ? (
                <CreateAccountForm
                  personId={personId}
                  relation="owner"
                  defaultName={personName}
                  onDone={() => {
                    setOwnerMode(null);
                    router.refresh();
                  }}
                />
              ) : null}
              {ownerMode === "pick" ? (
                <PickExistingForm
                  personId={personId}
                  action={setOwnerExisting}
                  candidates={ownerCandidates}
                  submitLabel="Giao xác nhận"
                  onDone={() => setOwnerMode(null)}
                />
              ) : null}
            </div>
          </>
        )}
      </div>

      {/* Người theo dõi */}
      <div className={styles.careGrp}>
        <div className={styles.flabel}>
          <Icon name="eye" className={styles.icoAcc} />
          Người theo dõi (chỉ xem + nhận nhắc)
        </div>
        {care.followers.length ? null : (
          <p className={styles.careNote}>Chưa có người theo dõi.</p>
        )}
        <div className={styles.careBody}>
          {care.followers.map((f) => (
            <div key={f.id} className={styles.acc}>
              <div className={styles.accTop}>
                <div>
                  <div className={styles.mn}>{f.display_name}</div>
                  <div className={styles.md}>
                    Đăng nhập: @{f.username}
                    {f.active ? "" : " · đã khóa"}
                  </div>
                </div>
              </div>
              <form action={removeFollower} className={styles.accActions}>
                <input type="hidden" name="person_id" value={personId} />
                <input type="hidden" name="profile_id" value={f.id} />
                <button type="submit" className={`${styles.sec} ${styles.secDng}`}>
                  Bỏ theo dõi
                </button>
              </form>
            </div>
          ))}
          {followerMode === null ? (
            <div className={styles.accActions}>
              <button type="button" className={styles.sec} onClick={() => setFollowerMode("create")}>
                <Icon name="personPlus" />
                Tạo người theo dõi mới
              </button>
              {followerCandidates.length ? (
                <button type="button" className={styles.sec} onClick={() => setFollowerMode("pick")}>
                  <Icon name="eye" />
                  Chọn người theo dõi có sẵn
                </button>
              ) : null}
            </div>
          ) : null}
          {followerMode === "create" ? (
            <CreateAccountForm
              personId={personId}
              relation="follower"
              onDone={() => {
                setFollowerMode(null);
                router.refresh();
              }}
            />
          ) : null}
          {followerMode === "pick" ? (
            <PickExistingForm
              personId={personId}
              action={addFollowerExisting}
              candidates={followerCandidates}
              submitLabel="Cho theo dõi"
              onDone={() => setFollowerMode(null)}
            />
          ) : null}
        </div>
      </div>
    </div>
  );
}
