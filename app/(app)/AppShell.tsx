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
      { href: "/meds", label: "Người uống" },
      { href: "/account", label: "Tài khoản" },
      { href: "/history", label: "Lịch sử" },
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
      : pathname.startsWith("/meds")
        ? "Người uống thuốc"
        : (TITLE[pathname] ?? "");
  const showChips =
    people.length > 1 && (pathname === "/" || pathname === "/history");
  const pq = selected ? `?p=${selected}` : "";

  return (
    <div className={styles.shell}>
      <header className={styles.header}>
        <div>
          <div className={styles.date}>{formatLongDate(new Date())}</div>
          <h1 className={styles.ttl}>{title}</h1>
        </div>
        <span className={styles.roleBadge}>
          {profile.display_name} · {ROLE_LABEL[profile.role]}
        </span>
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
            t.href === "/account" || t.href === "/meds" ? t.href : `${t.href}${pq}`;
          return (
            <Link
              key={t.href}
              href={href}
              className={on ? `${styles.navBtn} ${styles.navOn}` : styles.navBtn}
            >
              {t.label}
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
