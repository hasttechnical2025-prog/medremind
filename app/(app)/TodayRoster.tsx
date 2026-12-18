"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/browser";
import { getDosesByIds } from "@/lib/data/doses";
import { markStale } from "@/lib/clientCache";
import type { AsNeededMed, DoseEvent } from "@/lib/types";
import {
  personTodayStatus,
  slotConfirmState,
  buoiInfo,
  type BuoiKey,
  type TodayLevel,
} from "@/lib/doseStatus";
import { formatNumber, formatTime } from "@/lib/format";
import TodayView, { type ConfirmSlotRequest } from "./TodayView";
import Icon from "./Icon";
import {
  Avatar,
  InsetGroup,
  InsetRow,
  ProgressBar,
  SlideView,
  useToast,
  type AvatarTone,
} from "./ui";
import s from "./today.module.css";

export type RosterPerson = {
  id: string;
  name: string;
  doses: DoseEvent[];
  asNeeded: AsNeededMed[];
};

const TONE: Record<
  TodayLevel,
  { color: string; sub: string; ava: AvatarTone }
> = {
  late: { color: "var(--bad)", sub: "var(--bad)", ava: "bad" },
  due: { color: "var(--warn)", sub: "var(--warn)", ava: "warn" },
  upcoming: { color: "var(--mute)", sub: "var(--mute)", ava: "mute" },
  done: { color: "var(--acc)", sub: "var(--mute)", ava: "acc" },
};
const RANK: Record<TodayLevel, number> = {
  late: 0,
  due: 1,
  upcoming: 2,
  done: 3,
};

function mapRpcError(message: string): string {
  switch (message) {
    case "forbidden":
      return "Bạn không có quyền xác nhận.";
    case "taken_at_in_future":
      return "Giờ uống không thể ở tương lai.";
    case "taken_at_too_old":
      return "Giờ uống quá cũ. Nhờ quản trị viên ghi giúp.";
    case "not_authenticated":
      return "Phiên đăng nhập đã hết. Vui lòng đăng nhập lại.";
    default:
      return "Chưa lưu được. Kiểm tra mạng và thử lại.";
  }
}

type HeroPick = {
  personId: string;
  personName: string;
  timeKey: string;
  buoiKey: BuoiKey;
  buoiLabel: string;
  medName: string;
  extra: number;
  isNow: boolean;
};

/** Tìm liều kế tiếp cần chú ý (ưu tiên muộn > đến giờ > sắp tới) để hiện DueHero. */
function pickNextDue(
  people: RosterPerson[],
  now: Date,
  missedAfterMin: number,
): HeroPick | null {
  let best: { sev: number; at: string; pick: HeroPick } | null = null;
  for (const p of people) {
    const slots = new Map<string, DoseEvent[]>();
    for (const d of p.doses) {
      const k = formatTime(d.scheduled_at);
      const arr = slots.get(k);
      if (arr) arr.push(d);
      else slots.set(k, [d]);
    }
    for (const [k, ds] of slots) {
      const at = ds[0].scheduled_at;
      const st = slotConfirmState(at, ds, now, missedAfterMin);
      if (st === "done" || st === "missed") continue;
      const sev = st === "late" ? 0 : st === "due" ? 1 : 2;
      const pending = ds.filter((d) => d.status !== "taken");
      const first = pending[0] ?? ds[0];
      const b = buoiInfo(Number(k.slice(0, 2)));
      const pick: HeroPick = {
        personId: p.id,
        personName: p.name,
        timeKey: k,
        buoiKey: b.key,
        buoiLabel: b.label.toLowerCase(),
        medName: first.medication.name,
        extra: Math.max(0, pending.length - 1),
        isNow: st === "due" || st === "late",
      };
      if (!best || sev < best.sev || (sev === best.sev && at < best.at)) {
        best = { sev, at, pick };
      }
    }
  }
  return best?.pick ?? null;
}

/**
 * Tab Hôm nay chuẩn App Native (UIDesignSpec §4, §5):
 * - 1 người (bố/mẹ tự dùng): vào thẳng chi tiết các buổi uống.
 * - Nhiều người: DueHero + Grouped Inset List phẳng -> bấm người trượt ngang 0ms (SlideView).
 */
export default function TodayRoster({
  people,
  recentTakenByMed = {},
  canConfirm,
  isAdmin = false,
  isFollower,
  myId,
  alertAfterMinutes,
  missedAfterMinutes,
}: {
  people: RosterPerson[];
  recentTakenByMed?: Record<string, string[]>;
  canConfirm: boolean;
  isAdmin?: boolean;
  isFollower: boolean;
  myId: string;
  alertAfterMinutes: number;
  missedAfterMinutes: number;
}) {
  const [peopleState, setPeopleState] = useState<RosterPerson[]>(people);
  const [takenMap, setTakenMap] =
    useState<Record<string, string[]>>(recentTakenByMed);
  const [now, setNow] = useState(() => new Date());
  const [activeSlide, setActiveSlide] = useState<{
    personId: string;
    focusBuoi: BuoiKey | null;
  } | null>(null);
  const [busyByPerson, setBusyByPerson] = useState<Record<string, string | null>>({});
  const [errorsByPerson, setErrorsByPerson] = useState<
    Record<string, Record<string, string>>
  >({});
  const [confirmerNames, setConfirmerNames] = useState<Record<string, string>>({});

  const peopleRef = useRef(peopleState);
  peopleRef.current = peopleState;
  const namesRef = useRef(confirmerNames);
  namesRef.current = confirmerNames;

  const router = useRouter();
  const { showToast } = useToast();

  // Đồng bộ khi server refresh trả dữ liệu mới.
  useEffect(() => {
    setPeopleState(people);
  }, [people]);
  useEffect(() => {
    setTakenMap(recentTakenByMed);
  }, [recentTakenByMed]);

  // Làm tươi mốc thời gian mỗi 30 giây để trạng thái "Sắp tới -> Đến giờ" tự chuyển.
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 30_000);
    return () => clearInterval(id);
  }, []);

  const updatePersonDoses = useCallback(
    (personId: string, updater: (prev: DoseEvent[]) => DoseEvent[]) => {
      setPeopleState((list) =>
        list.map((p) => (p.id === personId ? { ...p, doses: updater(p.doses) } : p)),
      );
    },
    [],
  );

  const handleAsNeededLogged = useCallback(
    (personId: string, medId: string, takenISO: string) => {
      setPeopleState((list) =>
        list.map((p) =>
          p.id === personId
            ? {
                ...p,
                asNeeded: p.asNeeded.map((m) =>
                  m.id === medId
                    ? { ...m, recent_taken: [takenISO, ...m.recent_taken] }
                    : m,
                ),
              }
            : p,
        ),
      );
      setTakenMap((cur) => ({
        ...cur,
        [medId]: [takenISO, ...(cur[medId] ?? [])],
      }));
    },
    [],
  );

  // Ghi xác nhận lên Supabase + đối chiếu trạng thái thật ở nền (A5 chống xác nhận hai lần).
  const commitConfirm = useCallback(
    async (
      personId: string,
      slotKey: string,
      ids: string[],
      takenAtISO: string,
      snapshot: DoseEvent[],
    ) => {
      setBusyByPerson((b) => ({ ...b, [personId]: slotKey }));
      try {
        const supabase = createClient();
        const { data: updatedCount, error } = await supabase.rpc(
          "mr_confirm_doses",
          {
            p_event_ids: ids,
            p_taken_at: takenAtISO,
          },
        );
        if (error) {
          updatePersonDoses(personId, () => snapshot);
          const msg = mapRpcError(error.message);
          setErrorsByPerson((e) => ({
            ...e,
            [personId]: { ...(e[personId] ?? {}), [slotKey]: msg },
          }));
          showToast(msg);
          setBusyByPerson((b) => ({ ...b, [personId]: null }));
          return;
        }

        const reloaded = await getDosesByIds(supabase, ids);
        const byId = new Map(reloaded.map((d) => [d.id, d]));
        updatePersonDoses(personId, (prev) =>
          prev.map((d) => byId.get(d.id) ?? d),
        );

        // Tìm tên người xác nhận khác (nếu có) để hiển thị rõ khi A5 phát hiện đã xác nhận trước đó.
        const unknown = reloaded
          .map((d) => d.confirmed_by)
          .filter((id): id is string => !!id && id !== myId && !namesRef.current[id]);
        const freshNames: Record<string, string> = { ...namesRef.current };
        if (unknown.length) {
          const { data } = await supabase
            .from("mr_profiles")
            .select("id, display_name")
            .in("id", Array.from(new Set(unknown)));
          if (data) {
            for (const row of data as { id: string; display_name: string }[]) {
              freshNames[row.id] = row.display_name;
            }
            setConfirmerNames(freshNames);
          }
        }

        // A5: nếu số dòng cập nhật < số liều gửi lên -> đã được máy khác xác nhận trước đó.
        if (typeof updatedCount === "number" && updatedCount < ids.length) {
          const already = reloaded.find((d) => d.status === "taken");
          if (already) {
            const when = already.taken_at ? formatTime(already.taken_at) : "";
            const who =
              already.confirmed_by && already.confirmed_by !== myId
                ? freshNames[already.confirmed_by]
                : "";
            showToast(
              who
                ? `Đã được xác nhận lúc ${when} bởi ${who}`
                : `Đã được xác nhận lúc ${when}`,
            );
          }
        }

        markStale("tab:history");
        markStale("tab:stock");
        setBusyByPerson((b) => ({ ...b, [personId]: null }));
        router.refresh();
      } catch {
        updatePersonDoses(personId, () => snapshot);
        const msg = "Chưa lưu được. Kiểm tra mạng và thử lại.";
        setErrorsByPerson((e) => ({
          ...e,
          [personId]: { ...(e[personId] ?? {}), [slotKey]: msg },
        }));
        showToast(msg);
        setBusyByPerson((b) => ({ ...b, [personId]: null }));
      }
    },
    [myId, router, showToast, updatePersonDoses],
  );

  const handleConfirmSlot = useCallback(
    (personId: string, req: ConfirmSlotRequest) => {
      const person = peopleRef.current.find((p) => p.id === personId);
      if (!person) return;
      const snapshot = person.doses;
      const idSet = new Set(req.ids);

      // Xóa lỗi cũ của khung giờ này & cập nhật lạc quan ngay tức thì.
      setErrorsByPerson((e) => ({
        ...e,
        [personId]: { ...(e[personId] ?? {}), [req.slotKey]: "" },
      }));
      updatePersonDoses(personId, (prev) =>
        prev.map((d) =>
          idSet.has(d.id)
            ? {
                ...d,
                status: "taken",
                taken_at: req.takenAtISO,
                confirmed_by: myId,
              }
            : d,
        ),
      );
      // Cập nhật takenMap để cảnh báo C8 nhận biết ngay các liều vừa xác nhận.
      const confirmedMedIds = person.doses
        .filter((d) => idSet.has(d.id))
        .map((d) => d.medication.id);
      if (confirmedMedIds.length) {
        setTakenMap((cur) => {
          const next = { ...cur };
          for (const mid of confirmedMedIds) {
            next[mid] = [req.takenAtISO, ...(next[mid] ?? [])];
          }
          return next;
        });
      }

      if (typeof navigator !== "undefined" && "vibrate" in navigator) {
        try {
          navigator.vibrate(15);
        } catch {
          // Bỏ qua nếu thiết bị không hỗ trợ rung
        }
      }

      if (req.withUndo) {
        showToast({
          message: `Đã ghi uống lúc ${req.takenHHmm}`,
          undoLabel: "Hoàn tác",
          undoSeconds: 5,
          onUndo: () => {
            updatePersonDoses(personId, () => snapshot);
          },
          onCommit: () => {
            void commitConfirm(
              personId,
              req.slotKey,
              req.ids,
              req.takenAtISO,
              snapshot,
            );
          },
        });
      } else {
        showToast(`Đã ghi uống lúc ${req.takenHHmm}`);
        void commitConfirm(
          personId,
          req.slotKey,
          req.ids,
          req.takenAtISO,
          snapshot,
        );
      }
    },
    [commitConfirm, myId, showToast, updatePersonDoses],
  );

  const rows = useMemo(
    () =>
      peopleState
        .map((p) => ({ ...p, status: personTodayStatus(p.doses, now) }))
        .sort((a, b) => RANK[a.status.level] - RANK[b.status.level]),
    [peopleState, now],
  );

  const hero = useMemo(
    () => (canConfirm ? pickNextDue(peopleState, now, missedAfterMinutes) : null),
    [peopleState, now, canConfirm, missedAfterMinutes],
  );

  const activePerson = activeSlide
    ? peopleState.find((p) => p.id === activeSlide.personId) ?? null
    : null;

  // Chế độ 1 người (bố/mẹ tự dùng): vào thẳng chi tiết các buổi uống, không qua danh sách.
  if (peopleState.length === 1) {
    const only = peopleState[0];
    return (
      <div className={s.stack}>
        <TodayView
          personName={only.name}
          canConfirm={canConfirm}
          isAdmin={isAdmin}
          isFollower={isFollower}
          myId={myId}
          doses={only.doses}
          asNeeded={only.asNeeded}
          recentTakenByMed={takenMap}
          now={now}
          alertAfterMinutes={alertAfterMinutes}
          missedAfterMinutes={missedAfterMinutes}
          singleMode
          busySlot={busyByPerson[only.id] ?? null}
          slotErrors={errorsByPerson[only.id]}
          confirmerNames={confirmerNames}
          onConfirmSlot={(req) => handleConfirmSlot(only.id, req)}
          onAsNeededLogged={(medId, takenISO) =>
            handleAsNeededLogged(only.id, medId, takenISO)
          }
        />
        <p className={s.clinNote}>
          <Icon name="info" />
          <span>
            App chỉ nhắc và ghi lại. App không thay lời dặn của bác{"\u00A0"}sĩ hoặc dược{"\u00A0"}sĩ.
          </span>
        </p>
      </div>
    );
  }

  const backLabel = isFollower ? "Theo dõi" : "Hôm nay";

  return (
    <div className={s.stack}>
      {hero ? (
        <button
          type="button"
          className={s.dueHero}
          onClick={() =>
            setActiveSlide({ personId: hero.personId, focusBuoi: hero.buoiKey })
          }
          aria-label={`Mở ${hero.personName} để xem và xác nhận liều ${hero.timeKey}`}
        >
          <div className={s.dhLead}>
            <Icon name="bell" />
            <span>
              {hero.isNow ? "Đến giờ uống" : "Cần uống tiếp theo"} — {hero.timeKey}
            </span>
          </div>
          <div className={s.dhTitle}>
            {hero.personName} · {hero.medName}
            {hero.extra > 0 ? ` +${formatNumber(hero.extra)} loại` : ""}
          </div>
          <div className={s.dhSub}>Cữ {hero.buoiLabel}</div>
          <div className={s.dhCta}>
            <span>Bấm để mở và xác nhận</span>
            <svg
              className={s.dhArrow}
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth={2.2}
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M9 6l6 6-6 6" />
            </svg>
          </div>
        </button>
      ) : null}

      {isFollower ? (
        <div className={s.roBanner}>
          <Icon name="eye" />
          <span>
            Chế độ theo dõi (chỉ xem). Chạm vào từng người để xem chi tiết cữ uống hôm
            nay.
          </span>
        </div>
      ) : null}

      <div className={s.secTitle}>Theo dõi trong ngày</div>

      <InsetGroup>
        {rows.map((r) => {
          const tone = TONE[r.status.level];
          const hasTotal = r.status.total > 0;
          const pct = hasTotal
            ? Math.round((r.status.done / r.status.total) * 100)
            : 0;
          return (
            <InsetRow
              key={r.id}
              statusColor={hasTotal ? tone.color : "var(--sec-bd)"}
              leading={<Avatar name={r.name} tone={hasTotal ? tone.ava : "mute"} />}
              title={r.name}
              subtitle={
                <span style={{ color: hasTotal ? tone.sub : "var(--mute)" }}>
                  {hasTotal
                    ? r.status.label
                    : r.asNeeded.length > 0
                      ? `Không có lịch cố định · ${formatNumber(r.asNeeded.length)} thuốc khi cần`
                      : r.status.label}
                </span>
              }
              extra={
                hasTotal ? (
                  <div className={s.progWrap}>
                    <ProgressBar
                      value={pct}
                      color={
                        r.status.level === "late"
                          ? "var(--bad)"
                          : r.status.level === "due"
                            ? "var(--warn)"
                            : "var(--acc)"
                      }
                    />
                  </div>
                ) : null
              }
              trailing={
                hasTotal ? (
                  <span className={s.countLabel} style={{ color: tone.color }}>
                    {formatNumber(r.status.done)}/{formatNumber(r.status.total)}
                  </span>
                ) : null
              }
              chevron
              onClick={() => setActiveSlide({ personId: r.id, focusBuoi: null })}
            />
          );
        })}
      </InsetGroup>

      <p className={s.clinNote}>
        <Icon name="info" />
        <span>
          App chỉ nhắc và ghi lại. App không thay lời dặn của bác sĩ hoặc dược sĩ.
        </span>
      </p>

      <SlideView
        open={activePerson != null}
        onClose={() => setActiveSlide(null)}
        backLabel={backLabel}
        title={activePerson?.name ?? ""}
      >
        {activePerson ? (
          <div className={s.stack}>
            <TodayView
              key={activePerson.id}
              personName={activePerson.name}
              canConfirm={canConfirm}
              isAdmin={isAdmin}
              isFollower={isFollower}
              myId={myId}
              doses={activePerson.doses}
              asNeeded={activePerson.asNeeded}
              recentTakenByMed={takenMap}
              now={now}
              alertAfterMinutes={alertAfterMinutes}
              missedAfterMinutes={missedAfterMinutes}
              focusBuoi={activeSlide?.focusBuoi ?? null}
              busySlot={busyByPerson[activePerson.id] ?? null}
              slotErrors={errorsByPerson[activePerson.id]}
              confirmerNames={confirmerNames}
              onConfirmSlot={(req) => handleConfirmSlot(activePerson.id, req)}
              onAsNeededLogged={(medId, takenISO) =>
                handleAsNeededLogged(activePerson.id, medId, takenISO)
              }
            />
            <p className={s.clinNote}>
              <Icon name="info" />
              <span>
                App chỉ nhắc và ghi lại. App không thay lời dặn của bác{"\u00A0"}sĩ hoặc dược{"\u00A0"}sĩ.
              </span>
            </p>
          </div>
        ) : null}
      </SlideView>
    </div>
  );
}
