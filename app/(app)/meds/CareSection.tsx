"use client";

import { useActionState, useState } from "react";
import { useFormStatus } from "react-dom";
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

/** Nút submit có trạng thái "đang lưu" (dùng cho form chọn chủ xác nhận có sẵn). */
function SubmitPending({ label }: { label: string }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" className={styles.go} disabled={pending}>
      {pending ? "Đang lưu…" : label}
    </button>
  );
}

/** Form chọn một tài khoản có sẵn (dùng cho chủ xác nhận). */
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
        <SubmitPending label={submitLabel} />
      </div>
    </form>
  );
}

/** Nội dung một hàng công tắc theo dõi (phải nằm trong <form> để dùng useFormStatus). */
function FollowerToggleRow({
  profile,
  following,
}: {
  profile: CareAccount;
  following: boolean;
}) {
  const { pending } = useFormStatus();
  return (
    <>
      <div className={styles.togMeta}>
        <div className={styles.togName}>{profile.display_name}</div>
        <div className={styles.togUser}>
          @{profile.username}
          {profile.active ? "" : " · đã khóa"}
        </div>
        {pending ? (
          <div className={styles.togSaving}>
            <span className={styles.spin} aria-hidden="true" />
            Đang lưu…
          </div>
        ) : (
          <div className={`${styles.togStat} ${following ? styles.togStatOn : styles.togStatOff}`}>
            {following ? "Đang theo dõi" : "Chưa theo dõi"}
          </div>
        )}
      </div>
      <label className={`${styles.sw} ${pending ? styles.swBusy : ""}`}>
        <input
          type="checkbox"
          defaultChecked={following}
          disabled={pending}
          onChange={(e) => e.currentTarget.form?.requestSubmit()}
          aria-label={
            following
              ? `Bỏ theo dõi ${profile.display_name}`
              : `Cho ${profile.display_name} theo dõi`
          }
        />
        <span className={styles.swTrack} aria-hidden="true" />
        <span className={styles.swKnob} aria-hidden="true" />
      </label>
    </>
  );
}

/** Một hàng công tắc = một form; bật = cho theo dõi, tắt = bỏ. Gạt công tắc tự submit. */
function FollowerToggleForm({
  personId,
  profile,
  following,
}: {
  personId: string;
  profile: CareAccount;
  following: boolean;
}) {
  return (
    <form
      action={following ? removeFollower : addFollowerExisting}
      className={`${styles.togRow} ${following ? styles.togRowOn : ""}`}
    >
      <input type="hidden" name="person_id" value={personId} />
      <input type="hidden" name="profile_id" value={profile.id} />
      <FollowerToggleRow profile={profile} following={following} />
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
  // Cả khối thu gọn mặc định; bấm mới bung ra quản lý.
  const [expanded, setExpanded] = useState(false);
  // Người xác nhận: một nút mở panel; trong panel chọn Tạo mới / Dùng có sẵn.
  const [ownerOpen, setOwnerOpen] = useState(false);
  const [ownerKind, setOwnerKind] = useState<"create" | "pick">("create");
  // Người theo dõi: panel "Thêm" (chọn người chưa theo dõi) + cờ đang tạo tài khoản mới.
  const [followerOpen, setFollowerOpen] = useState(false);
  const [followerCreating, setFollowerCreating] = useState(false);

  const followerIds = new Set(care.followers.map((f) => f.id));
  const ownerCandidates = candidates.filter(
    (c) => c.role === "user" && c.id !== care.owner?.id,
  );
  const followerCandidates = candidates.filter(
    (c) => c.role === "follower" && !followerIds.has(c.id),
  );

  // Dòng tóm tắt khi thu gọn (chỉ nêu tình trạng, không phán xét).
  const ownerText = care.owner
    ? `${care.owner.display_name} xác nhận`
    : "Admin đang xác nhận";
  const followerText =
    care.followers.length > 0
      ? `${care.followers.length} người theo dõi`
      : "Chưa có người theo dõi";
  const summary = `${ownerText} · ${followerText}`;

  if (!expanded) {
    return (
      <div className={styles.adminWrap}>
        <button
          type="button"
          className={styles.careFold}
          onClick={() => setExpanded(true)}
          aria-expanded={false}
        >
          <Icon name="heart" className={`${styles.icoAcc} ${styles.careFoldIco}`} />
          <span className={styles.careFoldMeta}>
            <span className={styles.careFoldTtl}>Ai lo thuốc cho {personName}</span>
            <span className={styles.careFoldSub}>{summary}</span>
          </span>
          <span className={styles.careChev}>
            <Icon name="chevron" className={styles.icoPlain} />
          </span>
        </button>
      </div>
    );
  }

  return (
    <div className={styles.adminWrap}>
      <button
        type="button"
        className={styles.careHdToggle}
        onClick={() => setExpanded(false)}
        aria-expanded
      >
        <span className={styles.sectionTitle}>
          <Icon name="heart" className={styles.icoAcc} />
          Ai lo thuốc cho {personName}
        </span>
        <span className={styles.careChevOpen}>
          <Icon name="chevron" className={styles.icoPlain} />
        </span>
      </button>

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
            <p className={styles.careNote}>Chưa có — admin đang xác nhận giúp.</p>
            <div className={styles.careBody}>
              {!ownerOpen ? (
                <button
                  type="button"
                  className={styles.careBtn}
                  onClick={() => {
                    setOwnerKind("create");
                    setOwnerOpen(true);
                  }}
                >
                  <Icon name="plus" className={styles.icoPlain} />
                  Giao người xác nhận
                </button>
              ) : (
                <>
                  {ownerCandidates.length ? (
                    <div className={styles.apChoice}>
                      <button
                        type="button"
                        className={`${styles.apSeg} ${ownerKind === "create" ? styles.apSegOn : ""}`}
                        onClick={() => setOwnerKind("create")}
                      >
                        Tạo tài khoản mới
                      </button>
                      <button
                        type="button"
                        className={`${styles.apSeg} ${ownerKind === "pick" ? styles.apSegOn : ""}`}
                        onClick={() => setOwnerKind("pick")}
                      >
                        Dùng tài khoản có sẵn
                      </button>
                    </div>
                  ) : null}
                  {ownerKind === "create" ? (
                    <CreateAccountForm
                      personId={personId}
                      relation="owner"
                      defaultName={personName}
                      onDone={() => {
                        setOwnerOpen(false);
                        router.refresh();
                      }}
                    />
                  ) : (
                    <PickExistingForm
                      personId={personId}
                      action={setOwnerExisting}
                      candidates={ownerCandidates}
                      submitLabel="Giao xác nhận"
                      onDone={() => setOwnerOpen(false)}
                    />
                  )}
                </>
              )}
            </div>
          </>
        )}
      </div>

      {/* Người theo dõi — chỉ hiện người ĐANG theo dõi; người chưa theo dõi nằm trong panel "Thêm". */}
      <div className={styles.careGrp}>
        <div className={styles.flabel}>
          <Icon name="eye" className={styles.icoAcc} />
          Người theo dõi (chỉ xem + nhận nhắc)
        </div>
        {care.followers.length === 0 && !followerOpen ? (
          <p className={styles.careNote}>Chưa có ai theo dõi.</p>
        ) : null}
        <div className={styles.careBody}>
          {care.followers.length ? (
            <div className={styles.togList}>
              {care.followers.map((f) => (
                <FollowerToggleForm key={f.id} personId={personId} profile={f} following />
              ))}
            </div>
          ) : null}

          {!followerOpen ? (
            <button
              type="button"
              className={styles.careBtn}
              onClick={() => {
                setFollowerCreating(false);
                setFollowerOpen(true);
              }}
            >
              <Icon name="plus" className={styles.icoPlain} />
              Thêm người theo dõi
            </button>
          ) : followerCreating ? (
            <CreateAccountForm
              personId={personId}
              relation="follower"
              onDone={() => {
                setFollowerCreating(false);
                setFollowerOpen(false);
                router.refresh();
              }}
            />
          ) : (
            <div className={styles.addPanel}>
              <div className={styles.addHd}>
                <span className={styles.addTtl}>Bật công tắc để cho theo dõi</span>
                <button
                  type="button"
                  className={styles.addX}
                  onClick={() => setFollowerOpen(false)}
                >
                  Đóng
                </button>
              </div>
              {followerCandidates.length ? (
                <div className={styles.togList}>
                  {followerCandidates.map((c) => (
                    <FollowerToggleForm
                      key={c.id}
                      personId={personId}
                      profile={c}
                      following={false}
                    />
                  ))}
                </div>
              ) : (
                <p className={styles.addTtl} style={{ fontWeight: 400 }}>
                  Chưa có tài khoản theo dõi nào để bật — tạo mới bên dưới.
                </p>
              )}
              <hr className={styles.addDiv} />
              <button
                type="button"
                className={styles.newBtn}
                onClick={() => setFollowerCreating(true)}
              >
                <Icon name="plus" className={styles.icoPlain} />
                Tạo người theo dõi mới
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
