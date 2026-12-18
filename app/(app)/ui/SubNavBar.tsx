"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import kit from "./ui-kit.module.css";

function BackIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2.4}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M15 18l-6-6 6-6" />
    </svg>
  );
}

/**
 * Top Navigation Bar 1 tầng chuẩn native cho màn con & form (UIDesignSpec §3, §5).
 * Hỗ trợ back qua href (<Link>) hoặc onBack (<button>).
 */
export default function SubNavBar({
  backLabel = "Quay lại",
  backHref,
  onBack,
  title,
  right,
}: {
  backLabel?: string;
  backHref?: string;
  onBack?: () => void;
  title: string;
  right?: ReactNode;
}) {
  return (
    <header className={kit.subNav}>
      <div className={kit.subNavLeft}>
        {backHref ? (
          <Link href={backHref} prefetch className={kit.subBack}>
            <BackIcon />
            <span>{backLabel}</span>
          </Link>
        ) : (
          <button type="button" className={kit.subBack} onClick={onBack}>
            <BackIcon />
            <span>{backLabel}</span>
          </button>
        )}
      </div>
      <h1 className={kit.subTitle}>{title}</h1>
      <div className={kit.subNavRight}>{right}</div>
    </header>
  );
}
