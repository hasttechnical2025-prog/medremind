"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { formatLongDate } from "@/lib/format";
import type { Role } from "@/lib/types";
import SubNavBar from "./ui/SubNavBar";
import { ToastProvider } from "./ui/ToastProvider";
import TabPrefetcher from "./TabPrefetcher";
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

function initialsOf(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .map((w) => w[0] ?? "")
    .slice(0, 2)
    .join("")
    .toUpperCase() || "?";
}

/** Icon SVG inline cho thanh điều hướng (không dùng emoji, theo quy ước dự án). */
function NavIcon({ href }: { href: string }) {
  const p = {
    className: styles.navIcon,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.9,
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

type SubNavConfig = {
  backLabel: string;
  backHref?: string;
  title: string;
};

function resolveSubNav(pathname: string, personParam: string | null): SubNavConfig {
  if (pathname === "/history/report") {
    return { backLabel: "Lịch sử", backHref: "/history", title: "Báo cáo tuân thủ" };
  }
  if (pathname === "/account/admin") {
    return { backLabel: "Tài khoản", backHref: "/account", title: "Quản trị gia đình" };
  }
  if (pathname === "/meds" && personParam) {
    return { backLabel: "Người uống", backHref: "/meds", title: "Hồ sơ thuốc" };
  }
  if (pathname === "/meds/stock") {
    return { backLabel: "Người uống", backHref: "/meds", title: "Theo dõi thuốc" };
  }
  if (pathname === "/meds/new") {
    return {
      backLabel: "Hủy",
      backHref: personParam ? `/meds?p=${personParam}` : "/meds",
      title: "Thêm thuốc",
    };
  }
  if (pathname === "/meds/rx/new") {
    return {
      backLabel: "Hủy",
      backHref: personParam ? `/meds?p=${personParam}` : "/meds",
      title: "Tạo đơn thuốc",
    };
  }
  if (pathname.startsWith("/meds/rx/")) {
    return { backLabel: "Người uống", title: "Chi tiết đơn" };
  }
  if (pathname.startsWith("/meds/")) {
    return { backLabel: "Quay lại", title: "Sửa thuốc" };
  }
  return { backLabel: "Quay lại", backHref: "/", title: "" };
}

function isFormPath(pathname: string): boolean {
  if (pathname === "/meds/new" || pathname === "/meds/rx/new") return true;
  if (/^\/meds\/[^/]+$/.test(pathname) && pathname !== "/meds/stock") return true;
  return false;
}

function AppShellInner({
  profile,
  children,
}: {
  profile: { display_name: string; role: Role };
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const router = useRouter();
  const [scrolled, setScrolled] = useState(false);

  const personParam = searchParams.get("p");
  const isRootTab =
    pathname === "/" ||
    pathname === "/history" ||
    pathname === "/account" ||
    (pathname === "/meds" && !personParam);
  // Phương án B (chốt 18/12/2026): ẩn BottomNav ở MỌI màn con, chỉ hiện ở đúng 4 tab gốc.
  const hideNav = !isRootTab;
  const hasStickyFooter = isFormPath(pathname);

  useEffect(() => {
    setScrolled(false);
    const onScroll = () => setScrolled(window.scrollY > 28);
    const raf = requestAnimationFrame(onScroll);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("scroll", onScroll);
    };
  }, [pathname]);

  const tabs = tabsFor(profile.role);
  const isOn = (href: string) =>
    href === "/" ? pathname === "/" : pathname.startsWith(href);
  const activeIndex = Math.max(
    0,
    tabs.findIndex((t) => isOn(t.href)),
  );

  // Tiêu đề & phụ đề cho tab gốc (Large Title chuẩn iOS/Android, không lặp tên user ở 4 tab).
  let rootTitle = profile.role === "follower" ? "Theo dõi" : "Hôm nay";
  let rootSub = formatLongDate(new Date());
  if (pathname === "/history") {
    rootTitle = "Lịch sử";
    rootSub = "30 ngày gần nhất";
  } else if (pathname === "/meds") {
    rootTitle = "Người uống";
    rootSub = "Quản lý thuốc & lịch nhắc";
  } else if (pathname === "/account") {
    rootTitle = "Tài khoản";
    rootSub = ROLE_LABEL[profile.role];
  }

  const subNav = !isRootTab ? resolveSubNav(pathname, personParam) : null;
  const initials = initialsOf(profile.display_name);

  return (
    <ToastProvider hideNav={hideNav}>
      <TabPrefetcher role={profile.role} />
      <div className={styles.shell}>
        {isRootTab ? (
          <>
            <div
              className={
                scrolled
                  ? `${styles.rootStickyBar} ${styles.rootStickyBarOn}`
                  : styles.rootStickyBar
              }
              aria-hidden={!scrolled}
            >
              <span className={styles.rootStickyTitle}>{rootTitle}</span>
            </div>
            <header className={styles.rootHeader}>
              <div className={styles.rootHeaderText}>
                <div className={styles.date}>{rootSub}</div>
                <h1 className={styles.rootTitle}>{rootTitle}</h1>
              </div>
              <Link
                href="/account"
                prefetch
                className={styles.headAva}
                aria-label={`Tài khoản của ${profile.display_name}`}
                title={profile.display_name}
              >
                {initials}
              </Link>
            </header>
          </>
        ) : subNav ? (
          <SubNavBar
            backLabel={subNav.backLabel}
            backHref={subNav.backHref}
            onBack={subNav.backHref ? undefined : () => router.back()}
            title={subNav.title}
          />
        ) : null}

        <main
          className={
            !hideNav
              ? styles.main
              : hasStickyFooter
                ? `${styles.main} ${styles.mainNoNav}`
                : `${styles.main} ${styles.mainSub}`
          }
        >
          <div key={pathname} className={styles.pageTrans}>
            {children}
          </div>
        </main>

        {!hideNav ? (
          <nav className={styles.nav} aria-label="Điều hướng chính">
            <div
              className={styles.navInner}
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
                    prefetch
                    aria-current={on ? "page" : undefined}
                    className={on ? `${styles.navBtn} ${styles.navOn}` : styles.navBtn}
                  >
                    <NavIcon href={t.href} />
                    <span>{t.label}</span>
                  </Link>
                );
              })}
            </div>
          </nav>
        ) : null}
      </div>
    </ToastProvider>
  );
}

export default function AppShell(props: {
  profile: { display_name: string; role: Role };
  children: React.ReactNode;
}) {
  return (
    <Suspense fallback={null}>
      <AppShellInner {...props} />
    </Suspense>
  );
}
