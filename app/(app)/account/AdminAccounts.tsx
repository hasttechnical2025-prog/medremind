"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { AccountRow, Person, Role } from "@/lib/types";
import Icon from "../Icon";
import styles from "../ui.module.css";

type PersonRow = Person & { owner_profile_id: string | null };

const ROLE_LABEL: Record<Role, string> = {
  admin: "Quản trị",
  user: "Người dùng thuốc",
  follower: "Người theo dõi",
};

// Chip vai trò tô màu riêng để dễ nhận biết: Quản trị teal, Người dùng thuốc xanh dương,
// Người theo dõi hổ phách (tài khoản bị khóa dùng chip xám .badge, xử lý nơi hiển thị).
const ROLE_CHIP: Record<Role, string> = {
  admin: styles.accRl,
  user: `${styles.accRl} ${styles.chipUser}`,
  follower: `${styles.accRl} ${styles.chipFollower}`,
};

async function postJSON(url: string, body: unknown, method = "POST") {
  const res = await fetch(url, {
    method,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error ?? "Có lỗi xảy ra.");
  return data;
}

function CredCard({
  cred,
  onDone,
}: {
  cred: { username: string; password: string };
  onDone: () => void;
}) {
  return (
    <div className={styles.cred}>
      <div className={styles.credTitle}>
        <Icon name="key" />
        Ghi lại mật khẩu tạm (chỉ hiện một lần)
      </div>
      <div className={styles.credRow}>
        <span>Tên đăng nhập</span>
        <strong>{cred.username}</strong>
      </div>
      <div className={styles.credRow}>
        <span>Mật khẩu tạm</span>
        <strong>{cred.password}</strong>
      </div>
      <button type="button" className={styles.go} onClick={onDone}>
        <Icon name="check" />
        Đã ghi lại
      </button>
    </div>
  );
}

export default function AdminAccounts({
  accounts,
  people,
  callerId,
}: {
  accounts: AccountRow[];
  people: PersonRow[];
  callerId: string;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [cred, setCred] = useState<{ username: string; password: string } | null>(null);
  // Khóa/mở khóa dạng công tắc, lạc quan: gạt là đổi NGAY (không chờ Tokyo), lỗi mới hoàn lại.
  const [optLock, setOptLock] = useState<Record<string, boolean>>({});
  const [lockBusy, setLockBusy] = useState<string | null>(null);
  const isActive = (a: AccountRow) => (a.id in optLock ? optLock[a.id] : a.active);

  // Gập/mở từng thẻ tài khoản: chỉ MỘT thẻ mở một lúc (đỡ ngốt).
  const [openAccId, setOpenAccId] = useState<string | null>(null);

  // form tạo tài khoản
  const [open, setOpen] = useState(false);
  const [displayName, setDisplayName] = useState("");
  const [username, setUsername] = useState("");
  const [role, setRole] = useState<Role>("user");
  const [newPerson, setNewPerson] = useState("");
  const [picked, setPicked] = useState<string[]>([]);

  // panel phụ theo dòng
  const [viewersFor, setViewersFor] = useState<string | null>(null);
  const [viewerPick, setViewerPick] = useState<string[]>([]);
  const [addPersonFor, setAddPersonFor] = useState<string | null>(null);
  const [addPersonName, setAddPersonName] = useState("");
  const [addPersonPick, setAddPersonPick] = useState<string[]>([]);
  const [deleteFor, setDeleteFor] = useState<string | null>(null);
  const [deleteTyped, setDeleteTyped] = useState("");
  const [resetFor, setResetFor] = useState<string | null>(null);

  function togglePick(list: string[], setList: (v: string[]) => void, id: string) {
    setList(list.includes(id) ? list.filter((x) => x !== id) : [...list, id]);
  }

  async function run(fn: () => Promise<void>) {
    setBusy(true);
    setError(null);
    try {
      await fn();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Có lỗi xảy ra.");
    } finally {
      setBusy(false);
    }
  }

  async function createAccount() {
    await run(async () => {
      const data = await postJSON("/api/admin/accounts", {
        display_name: displayName,
        username,
        role,
        new_person_name: role === "user" ? newPerson : "",
        person_ids: role === "admin" ? [] : picked,
      });
      setCred({ username: data.username, password: data.password });
      setOpen(false);
      setDisplayName("");
      setUsername("");
      setRole("user");
      setNewPerson("");
      setPicked([]);
      router.refresh();
    });
  }

  async function toggleLock(a: AccountRow) {
    const next = !isActive(a); // trạng thái hoạt động mới (true = cho đăng nhập)
    setOptLock((m) => ({ ...m, [a.id]: next })); // gạt công tắc đổi ngay
    setLockBusy(a.id);
    setError(null);
    try {
      await postJSON(`/api/admin/accounts/${a.id}`, { action: next ? "unlock" : "lock" }, "PATCH");
      router.refresh();
    } catch (e) {
      setOptLock((m) => {
        const n = { ...m };
        delete n[a.id]; // hoàn lại trạng thái cũ
        return n;
      });
      setError(e instanceof Error ? e.message : "Có lỗi xảy ra.");
    }
    setLockBusy(null);
  }

  async function resetPassword(a: AccountRow) {
    await run(async () => {
      const data = await postJSON(`/api/admin/accounts/${a.id}/reset-password`, {});
      setCred({ username: a.username, password: data.password });
      setResetFor(null);
      router.refresh();
    });
  }

  async function saveViewers(a: AccountRow) {
    await run(async () => {
      await postJSON(`/api/admin/accounts/${a.id}`, { action: "set_viewers", person_ids: viewerPick }, "PATCH");
      setViewersFor(null);
      router.refresh();
    });
  }

  async function addPerson(a: AccountRow) {
    await run(async () => {
      await postJSON(`/api/admin/accounts/${a.id}`, { action: "add_person", name: addPersonName }, "PATCH");
      setAddPersonFor(null);
      setAddPersonName("");
      setAddPersonPick([]);
      router.refresh();
    });
  }

  // Giao người ĐÃ TẠO (chưa có chủ) cho tài khoản này xác nhận — không tạo người mới.
  async function attachPeople(a: AccountRow) {
    await run(async () => {
      await postJSON(
        `/api/admin/accounts/${a.id}`,
        { action: "attach_people", person_ids: addPersonPick },
        "PATCH",
      );
      setAddPersonFor(null);
      setAddPersonName("");
      setAddPersonPick([]);
      router.refresh();
    });
  }

  async function deleteAccount(a: AccountRow) {
    await run(async () => {
      await postJSON(`/api/admin/accounts/${a.id}`, {}, "DELETE");
      setDeleteFor(null);
      setDeleteTyped("");
      router.refresh();
    });
  }

  const unowned = people.filter((p) => p.owner_profile_id === null);

  return (
    <>
      {error ? <p className={styles.errRow}>{error}</p> : null}

      {accounts.map((a) => {
        // PA3 "thẻ lật": sau khi cấp lại / tạo tài khoản, thẻ của đúng tài khoản đó
        // tạm đổi thành ô mật khẩu tạm (ẩn các nút), bấm "Đã ghi lại" thì trả về như cũ.
        // Khớp theo username (duy nhất) nên dùng được cho cả cấp lại lẫn tạo mới.
        const showCred = cred?.username === a.username;
        // Thẻ mở khi: người dùng bấm mở, hoặc đang có panel con (mật khẩu tạm / cấp lại / quyền xem / thêm người / xóa).
        const subActive =
          showCred ||
          resetFor === a.id ||
          viewersFor === a.id ||
          addPersonFor === a.id ||
          deleteFor === a.id;
        const expanded = openAccId === a.id || subActive;
        return (
        <div key={a.id} className={styles.cardGroup} style={{ marginBottom: "0.625rem" }}>
          <button
            type="button"
            className={expanded ? `${styles.accHdBtn} ${styles.accHdOpen}` : styles.accHdBtn}
            aria-expanded={expanded}
            onClick={() => {
              // Chuyển thẻ: đóng mọi panel con để chỉ một thẻ mở một lúc.
              setResetFor(null);
              setViewersFor(null);
              setAddPersonFor(null);
              setDeleteFor(null);
              setOpenAccId((cur) => (cur === a.id ? null : a.id));
            }}
          >
            <Icon
              name={a.role === "admin" ? "shield" : a.role === "follower" ? "eye" : "person"}
              className={styles.icoAcc}
            />
            <span className={styles.accMid}>
              <span className={styles.accNmRow}>
                <span className={styles.accNm}>{a.display_name}</span>
                <span className={isActive(a) ? ROLE_CHIP[a.role] : styles.badge}>
                  {isActive(a) ? ROLE_LABEL[a.role] : "Đã khóa"}
                </span>
              </span>
              <span className={styles.accLine}>
                Đăng nhập: {a.username}
                {a.owns.length ? ` · Chủ của: ${a.owns.map((o) => o.display_name).join(", ")}` : ""}
                {a.views.length ? ` · Theo dõi: ${a.views.map((o) => o.display_name).join(", ")}` : ""}
              </span>
            </span>
            <span
              className={expanded ? `${styles.accChev} ${styles.accChevOpen}` : styles.accChev}
              aria-hidden="true"
            >
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth={2.2}
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="m9 6 6 6-6 6" />
              </svg>
            </span>
          </button>

          {expanded ? (
            <div className={styles.accBody}>
          {showCred ? (
            <div className={styles.credInset}>
              <CredCard cred={cred!} onDone={() => setCred(null)} />
            </div>
          ) : resetFor === a.id ? (
            // Bước xác nhận cũng lật thẻ (ẩn các nút), không rơi xuống cuối thẻ.
            <div className={styles.credInset}>
              <div className={styles.dngBox}>
                <div className={styles.dngMsg}>
                  Cấp lại mật khẩu cho “{a.username}”? Mật khẩu cũ sẽ hết hiệu lực ngay. Mật
                  khẩu mới chỉ hiện MỘT LẦN — hãy ghi lại ngay.
                  {a.id === callerId
                    ? " Đây là tài khoản bạn đang đăng nhập: lần mở app sau bạn phải nhập mật khẩu mới này."
                    : ""}
                </div>
                <div className={styles.dngRow}>
                  <button
                    type="button"
                    className={styles.dngGo}
                    disabled={busy}
                    onClick={() => resetPassword(a)}
                  >
                    {busy ? "Đang cấp…" : "Cấp lại mật khẩu"}
                  </button>
                  <button type="button" className={styles.sec} onClick={() => setResetFor(null)}>
                    Không
                  </button>
                </div>
              </div>
            </div>
          ) : viewersFor === a.id ? (
            <div className={styles.credInset}>
              <div className={styles.subPanel}>
                <div className={styles.flabel}>Chọn người được xem:</div>
                <div className={styles.chks}>
                  {people.map((p) => (
                    <label key={p.id} className={styles.chk}>
                      <input
                        type="checkbox"
                        checked={viewerPick.includes(p.id)}
                        onChange={() => togglePick(viewerPick, setViewerPick, p.id)}
                      />
                      {p.display_name}
                    </label>
                  ))}
                </div>
                <div className={styles.dngRow}>
                  <button type="button" className={styles.go} disabled={busy} onClick={() => saveViewers(a)}>
                    Lưu quyền xem
                  </button>
                  <button type="button" className={styles.sec} onClick={() => setViewersFor(null)}>
                    Hủy
                  </button>
                </div>
              </div>
            </div>
          ) : addPersonFor === a.id ? (
            <div className={styles.credInset}>
              <div className={styles.subPanel}>
                <div className={styles.flabel}>Thêm người cho “{a.username}” xác nhận:</div>
                {unowned.length ? (
                  <>
                    <div className={styles.subLbl}>Chọn người đã tạo (chưa có người xác nhận):</div>
                    <div className={styles.chks}>
                      {unowned.map((p) => (
                        <label key={p.id} className={styles.chk}>
                          <input
                            type="checkbox"
                            checked={addPersonPick.includes(p.id)}
                            onChange={() => togglePick(addPersonPick, setAddPersonPick, p.id)}
                          />
                          {p.display_name}
                        </label>
                      ))}
                    </div>
                    <button
                      type="button"
                      className={styles.go}
                      disabled={busy || addPersonPick.length === 0}
                      onClick={() => attachPeople(a)}
                    >
                      {busy ? "Đang giao…" : "Giao người đã chọn"}
                    </button>
                    <div className={styles.orDiv}>hoặc</div>
                  </>
                ) : null}
                <div className={styles.subLbl}>Tạo người mới:</div>
                <input
                  className={styles.inp}
                  placeholder="Tên người dùng thuốc"
                  value={addPersonName}
                  onChange={(e) => setAddPersonName(e.target.value)}
                />
                <div className={styles.dngRow}>
                  <button
                    type="button"
                    className={styles.go}
                    disabled={busy || !addPersonName.trim()}
                    onClick={() => addPerson(a)}
                  >
                    {busy ? "Đang tạo…" : "Tạo & giao"}
                  </button>
                  <button
                    type="button"
                    className={styles.sec}
                    onClick={() => {
                      setAddPersonFor(null);
                      setAddPersonName("");
                      setAddPersonPick([]);
                    }}
                  >
                    Hủy
                  </button>
                </div>
              </div>
            </div>
          ) : deleteFor === a.id ? (
            <div className={styles.credInset}>
              <div className={styles.dngBox}>
                <div className={styles.dngMsg}>
                  Xóa hẳn tài khoản “{a.username}”? Tài khoản sẽ không đăng nhập được nữa.
                  {a.owns.length
                    ? " Người họ đang quản sẽ thành “chưa có chủ” (không bị xóa)."
                    : ""}{" "}
                  Không thể hoàn tác. Gõ đúng tên đăng nhập để xác nhận.
                </div>
                <input
                  className={styles.inp}
                  placeholder={`Gõ đúng: ${a.username}`}
                  value={deleteTyped}
                  onChange={(e) => setDeleteTyped(e.target.value)}
                  autoCapitalize="none"
                />
                <div className={styles.dngRow}>
                  <button
                    type="button"
                    className={styles.dngGo}
                    disabled={busy || deleteTyped.trim() !== a.username}
                    onClick={() => deleteAccount(a)}
                  >
                    {busy ? "Đang xóa…" : "Xóa hẳn tài khoản"}
                  </button>
                  <button
                    type="button"
                    className={styles.sec}
                    onClick={() => {
                      setDeleteFor(null);
                      setDeleteTyped("");
                    }}
                  >
                    Hủy
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <>
          <button
            type="button"
            className={styles.rowBtn}
            disabled={busy}
            onClick={() => setResetFor(resetFor === a.id ? null : a.id)}
          >
            <div className={styles.setRow}>
              <Icon name="key" className={styles.rowIco} />
              <span className={styles.setLead}>
                <span className={styles.setT}>Cấp lại mật khẩu</span>
              </span>
              <span className={styles.chev}>›</span>
            </div>
          </button>
          {a.role === "follower" ? (
            <button
              type="button"
              className={styles.rowBtn}
              disabled={busy}
              onClick={() => {
                setViewersFor(viewersFor === a.id ? null : a.id);
                setViewerPick(a.views.map((v) => v.id));
              }}
            >
              <div className={styles.setRow}>
                <Icon name="eye" className={styles.rowIco} />
                <span className={styles.setLead}>
                  <span className={styles.setT}>Sửa quyền xem</span>
                </span>
                <span className={styles.chev}>›</span>
              </div>
            </button>
          ) : null}
          {a.role === "user" ? (
            <button
              type="button"
              className={styles.rowBtn}
              disabled={busy}
              onClick={() => {
                setAddPersonFor(addPersonFor === a.id ? null : a.id);
                setAddPersonName("");
                setAddPersonPick([]);
              }}
            >
              <div className={styles.setRow}>
                <Icon name="personPlus" className={styles.rowIco} />
                <span className={styles.setLead}>
                  <span className={styles.setT}>Thêm người dùng thuốc</span>
                </span>
                <span className={styles.chev}>›</span>
              </div>
            </button>
          ) : null}
          {a.id === callerId ? null : (
            <>
              <label className={styles.rowBtn} style={{ cursor: "pointer" }}>
                <div className={isActive(a) ? styles.setRow : `${styles.setRow} ${styles.rowDanger}`}>
                  <Icon name="lock" className={styles.rowIco} />
                  <span className={styles.setLead}>
                    <span className={styles.setT}>Khóa tài khoản</span>
                    <span className={styles.setS}>
                      {isActive(a) ? "Đang cho đăng nhập" : "Đã khóa — không đăng nhập được"}
                    </span>
                  </span>
                  <input
                    type="checkbox"
                    checked={!isActive(a)}
                    disabled={lockBusy === a.id}
                    onChange={() => toggleLock(a)}
                  />
                  <span
                    className={
                      !isActive(a)
                        ? `${styles.switch} ${styles.switchOn} ${styles.switchBad}`
                        : styles.switch
                    }
                    aria-hidden="true"
                  />
                </div>
              </label>
              <button
                type="button"
                className={styles.rowBtn}
                disabled={busy}
                onClick={() => {
                  setDeleteFor(deleteFor === a.id ? null : a.id);
                  setDeleteTyped("");
                }}
              >
                <div className={`${styles.setRow} ${styles.rowDanger}`}>
                  <Icon name="trash" className={styles.rowIco} />
                  <span className={styles.setLead}>
                    <span className={styles.setT}>Xóa tài khoản</span>
                  </span>
                </div>
              </button>
            </>
          )}

            </>
          )}
            </div>
          ) : null}
        </div>
        );
      })}

      {open ? (
        <div className={styles.subPanel}>
          <div className={styles.sectionTitle}>
            <Icon name="personPlus" className={styles.icoAcc} />
            Tạo tài khoản
          </div>
          <label className={styles.field}>
            <span className={styles.flabel}>Tên hiển thị</span>
            <input className={styles.inp} value={displayName} onChange={(e) => setDisplayName(e.target.value)} />
          </label>
          <label className={styles.field}>
            <span className={styles.flabel}>Tên đăng nhập</span>
            <input className={styles.inp} value={username} onChange={(e) => setUsername(e.target.value)} autoCapitalize="none" />
          </label>
          <label className={styles.field}>
            <span className={styles.flabel}>Vai trò</span>
            <select className={styles.inp} value={role} onChange={(e) => setRole(e.target.value as Role)}>
              <option value="user">Người dùng thuốc</option>
              <option value="follower">Người theo dõi</option>
              <option value="admin">Quản trị</option>
            </select>
          </label>

          {role === "user" ? (
            <>
              <label className={styles.field}>
                <span className={styles.flabel}>Tên người dùng thuốc</span>
                <input className={styles.inp} value={newPerson} onChange={(e) => setNewPerson(e.target.value)} />
                <span className={styles.hint}>
                  Để trống và không gán ai bên dưới thì dùng chính tên hiển thị của tài khoản.
                </span>
              </label>
              {unowned.length ? (
                <div className={styles.field}>
                  <span className={styles.flabel}>Hoặc gán người chưa có chủ:</span>
                  <div className={styles.chks}>
                    {unowned.map((p) => (
                      <label key={p.id} className={styles.chk}>
                        <input
                          type="checkbox"
                          checked={picked.includes(p.id)}
                          onChange={() => togglePick(picked, setPicked, p.id)}
                        />
                        {p.display_name}
                      </label>
                    ))}
                  </div>
                </div>
              ) : null}
            </>
          ) : null}

          {role === "follower" ? (
            <div className={styles.field}>
              <span className={styles.flabel}>Người được xem:</span>
              <div className={styles.chks}>
                {people.map((p) => (
                  <label key={p.id} className={styles.chk}>
                    <input
                      type="checkbox"
                      checked={picked.includes(p.id)}
                      onChange={() => togglePick(picked, setPicked, p.id)}
                    />
                    {p.display_name}
                  </label>
                ))}
              </div>
            </div>
          ) : null}

          <div className={styles.btnRow}>
            <button type="button" className={styles.sec} onClick={() => setOpen(false)}>
              Hủy
            </button>
            <button type="button" className={styles.go} disabled={busy} onClick={createAccount}>
              <Icon name="personPlus" />
              {busy ? "Đang tạo…" : "Tạo tài khoản"}
            </button>
          </div>
        </div>
      ) : (
        <button
          type="button"
          className={styles.ghostBtn}
          style={{ width: "100%", marginTop: "0.25rem" }}
          onClick={() => setOpen(true)}
        >
          <Icon name="personPlus" />
          Tạo tài khoản mới
        </button>
      )}
    </>
  );
}
