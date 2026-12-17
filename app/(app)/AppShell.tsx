"use client";

import Link, { useLinkStatus } from "next/link";
import { usePathname } from "next/navigation";
import { formatLongDate } from "@/lib/format";
import type { Role } from "@/lib/types";
import styles from "./ui.module.css";

const ROLE_LABEL: Record<Role, string> = {
  admin: "Quản trị",
  user: "Người dùng thuốc",
  follower: "Người theo dõi",
};

function tabsFor(role: Role): { href: string; label: string }[] {
  if (role === "admin") {
    return [
      { href: "/", label: "Hôm nay" },
      { href: "/history", label: "Lịch sử" },
      { href: "/meds", label: "Người uống" },
      { href: "/account", label: "Tài khoản" },
    ];
  }
  return [
    { href: "/", label: role === "follower" ? "Theo dõi" : "Hôm nay" },
    { href: "/history", label: "Lịch sử" },
    { href: "/account", label: "Tài khoản" },
  ];
}

const TITLE: Record<string, string> = {
  "/": "Hôm nay",
  "/history": "Lịch sử",
  "/account": "Tài khoản",
  "/meds": "Người uống thuốc",
};

/** Icon SVG inline cho thanh điều hướng (không dùng emoji, theo quy ước dự án). */
function NavIcon({ href }: { href: string }) {
  const p = {
    className: styles.navIcon,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.8,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    "aria-hidden": true,
  };
  if (href === "/meds") {
    return (
      <svg {...p}>
        <circle cx="9" cy="8.5" r="3" />
        <path d="M3.8 19a5.2 5.2 0 0 1 10.4 0" />
        <path d="M15.5 6.2a3 3 0 0 1 0 5.6" />
        <path d="M16.8 14.3a5 5 0 0 1 3.4 4.4" />
      </svg>
    );
  }
  if (href === "/account") {
    return (
      <svg {...p}>
        <path d="M4 7h7" />
        <path d="M15 7h5" />
        <circle cx="13" cy="7" r="2" />
        <path d="M4 17h5" />
        <path d="M13 17h7" />
        <circle cx="11" cy="17" r="2" />
      </svg>
    );
  }
  if (href === "/history") {
    return (
      <svg {...p}>
        <path d="M4 12a8 8 0 1 0 2.4-5.7" />
        <path d="M6.2 3.4v3.2h3.2" />
        <path d="M12 8v4.3l2.8 1.6" />
      </svg>
    );
  }
  return (
    <svg {...p}>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M8.2 12.2l2.6 2.6 5-5.4" />
    </svg>
  );
}

/**
 * Nội dung bên trong mỗi nút tab. Dùng useLinkStatus để biết tab vừa chạm có đang
 * chuyển trang không: nếu có thì hiện spinner + đánh dấu [data-pending] ngay lập tức,
 * để người dùng thấy phản hồi tức thì thay vì tưởng app treo trong lúc chờ dữ liệu.
 */
function NavStatus({ href, label }: { href: string; label: string }) {
  const { pending } = useLinkStatus();
  return (
    <>
      <span className={styles.navIconWrap}>
        <NavIcon href={href} />
        {pending ? <span className={styles.navSpin} aria-hidden="true" /> : null}
      </span>
      <span>{label}</span>
      {pending ? <span data-pending="true" aria-hidden="true" hidden /> : null}
    </>
  );
}

export default function AppShell({
  profile,
  children,
}: {
  profile: { display_name: string; role: Role };
  children: React.ReactNode;
}) {
  const pathname = usePathname();

  // Tab chính (title trùng nhãn tab) → header hiện DANH TÍNH: tên + vai trò, để mở app là
  // biết mình là ai. Trang con (title mang thông tin tab không ghi) → giữ tiêu đề, tên dồn
  // về huy hiệu góc phải. Xem design/header-identity-mockup.html.
  const isTopLevel =
    pathname === "/" ||
    pathname === "/history" ||
    pathname === "/account" ||
    pathname === "/meds";

  const subTitle = pathname.startsWith("/account/admin")
    ? "Quản trị gia đình"
    : pathname.startsWith("/meds")
      ? "Người uống thuốc"
      : (TITLE[pathname] ?? "");

  const name = profile.display_name.trim();
  const initial = (name[0] ?? "?").toUpperCase();

  // Tab đang chọn → pill nền trượt tới đó (translateX theo chỉ số). Trang con vẫn
  // thuộc tab gốc của nó (vd /meds/… → tab Người uống) nhờ startsWith.
  const tabs = tabsFor(profile.role);
  const isOn = (href: string) =>
    href === "/" ? pathname === "/" : pathname.startsWith(href);
  const activeIndex = Math.max(
    0,
    tabs.findIndex((t) => isOn(t.href)),
  );

  return (
    <div className={styles.shell}>
      {/* Thanh tiến trình mảnh trên đỉnh: tự hiện khi có tab đang chuyển trang
          (điều khiển bằng CSS :has([data-pending])), tắt khi xong. */}
      <div className={styles.progress} aria-hidden="true" />
      <header className={styles.header}>
        {isTopLevel ? (
          <div className={styles.idWrap}>
            <div className={styles.date}>{formatLongDate(new Date())}</div>
            <div className={styles.idRow}>
              <span className={styles.avatar} aria-hidden="true">
                {initial}
              </span>
              <div>
                <h1 className={styles.name}>{name}</h1>
                <div className={styles.subRole}>{ROLE_LABEL[profile.role]}</div>
              </div>
            </div>
          </div>
        ) : (
          <>
            <div>
              <div className={styles.date}>{formatLongDate(new Date())}</div>
              <h1 className={styles.ttl}>{subTitle}</h1>
            </div>
            <span className={styles.roleBadge}>{name}</span>
          </>
        )}
      </header>

      <main className={styles.main}>
        {/* Khóa theo pathname: mỗi lần đổi màn, khối này remount và chạy hoạt họa vào. */}
        <div key={pathname} className={styles.pageTrans}>
          {children}
        </div>
      </main>

      <nav
        className={styles.nav}
        style={
          { "--navn": tabs.length, "--navi": activeIndex } as React.CSSProperties
        }
      >
        <span className={styles.navPill} aria-hidden="true" />
        {tabs.map((t) => {
          const on = isOn(t.href);
          return (
            <Link
              key={t.href}
              href={t.href}
              aria-current={on ? "page" : undefined}
              className={on ? `${styles.navBtn} ${styles.navOn}` : styles.navBtn}
            >
              <NavStatus href={t.href} label={t.label} />
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
