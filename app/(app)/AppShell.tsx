"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { formatLongDate } from "@/lib/format";
import type { Person, Role } from "@/lib/types";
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

export default function AppShell({
  profile,
  people,
  children,
}: {
  profile: { display_name: string; role: Role };
  people: Person[];
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const selected = searchParams.get("p") ?? people[0]?.id ?? "";
  const title =
    pathname === "/" && profile.role === "follower"
      ? "Theo dõi"
      : pathname.startsWith("/account/admin")
        ? "Quản trị gia đình"
        : pathname.startsWith("/meds")
          ? "Người uống thuốc"
          : (TITLE[pathname] ?? "");
  // Tab Hôm nay giờ dùng danh sách accordion (TodayRoster), không cần hàng chip.
  // Chỉ Lịch sử còn chọn người bằng chip.
  const showChips = people.length > 1 && pathname === "/history";
  const pq = selected ? `?p=${selected}` : "";

  return (
    <div className={styles.shell}>
      <header className={styles.header}>
        <div>
          <div className={styles.date}>{formatLongDate(new Date())}</div>
          <h1 className={styles.ttl}>{title}</h1>
        </div>
        <span className={styles.roleBadge}>{ROLE_LABEL[profile.role]}</span>
      </header>

      {showChips ? (
        <div className={styles.who} role="group" aria-label="Người dùng thuốc">
          {people.map((p) => {
            const on = p.id === selected;
            return (
              <Link
                key={p.id}
                href={`${pathname}?p=${p.id}`}
                className={on ? `${styles.chip} ${styles.chipOn}` : styles.chip}
                aria-pressed={on}
              >
                {p.display_name}
              </Link>
            );
          })}
        </div>
      ) : null}

      <main className={styles.main}>{children}</main>

      <nav className={styles.nav}>
        {tabsFor(profile.role).map((t) => {
          const on = t.href === "/" ? pathname === "/" : pathname.startsWith(t.href);
          const href =
            t.href === "/" || t.href === "/account" || t.href === "/meds"
              ? t.href
              : `${t.href}${pq}`;
          return (
            <Link
              key={t.href}
              href={href}
              className={on ? `${styles.navBtn} ${styles.navOn}` : styles.navBtn}
            >
              <NavIcon href={t.href} />
              <span>{t.label}</span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
