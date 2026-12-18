import Link from "next/link";
import type { ReactNode } from "react";
import kit from "./ui-kit.module.css";

export type IconBoxTone = "acc" | "mute" | "warn" | "bad";

const ICON_TONE: Record<IconBoxTone, string> = {
  acc: kit.iconBox,
  mute: `${kit.iconBox} ${kit.iconBoxMute}`,
  warn: `${kit.iconBox} ${kit.iconBoxWarn}`,
  bad: `${kit.iconBox} ${kit.iconBoxBad}`,
};

function ChevRight() {
  return (
    <span className={kit.chev} aria-hidden="true">
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth={2.1}
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M9 6l6 6-6 6" />
      </svg>
    </span>
  );
}

export type InsetRowProps = {
  /** Phần tử trái tùy biến (ví dụ <Avatar />) — ưu tiên hơn icon. */
  leading?: ReactNode;
  /** Icon SVG đặt trong hộp bo góc 34×34. */
  icon?: ReactNode;
  iconTone?: IconBoxTone;
  /** Dải màu mỏng 4px mép trái theo trạng thái. */
  statusColor?: string;
  title: ReactNode;
  subtitle?: ReactNode;
  /** Nội dung phụ dưới subtitle (ví dụ <ProgressBar />). */
  extra?: ReactNode;
  /** Phần tử bên phải (badge, số đếm, Switch…). */
  trailing?: ReactNode;
  /** Hiện mũi tên `›` ở cuối dòng. */
  chevron?: boolean;
  /** Nếu có href => <Link>; có onClick => <button>; không => <div>. */
  href?: string;
  prefetch?: boolean;
  onClick?: () => void;
  className?: string;
  "aria-label"?: string;
};

/** Một dòng trong Grouped Inset List (UIDesignSpec §5, Nhóm 3). */
export default function InsetRow({
  leading,
  icon,
  iconTone = "acc",
  statusColor,
  title,
  subtitle,
  extra,
  trailing,
  chevron,
  href,
  prefetch,
  onClick,
  className,
  ...aria
}: InsetRowProps) {
  const hasLead = Boolean(leading || icon);
  const interactive = Boolean(href || onClick);
  const cn = [
    kit.insetRow,
    !hasLead ? kit.insetRowNoLead : "",
    statusColor ? kit.insetRowWithEdge : "",
    interactive ? kit.insetRowInteractive : "",
    className,
  ]
    .filter(Boolean)
    .join(" ");

  const content = (
    <>
      {statusColor ? (
        <span
          className={kit.statusEdge}
          style={{ background: statusColor }}
          aria-hidden="true"
        />
      ) : null}
      {leading ? leading : icon ? <span className={ICON_TONE[iconTone]}>{icon}</span> : null}
      <span className={kit.rowMid}>
        <span className={kit.rowTitle}>{title}</span>
        {subtitle ? <span className={kit.rowSub}>{subtitle}</span> : null}
        {extra}
      </span>
      {trailing || chevron ? (
        <span className={kit.rowRight}>
          {trailing}
          {chevron ? <ChevRight /> : null}
        </span>
      ) : null}
    </>
  );

  if (href) {
    return (
      <Link href={href} prefetch={prefetch} className={cn} onClick={onClick} {...aria}>
        {content}
      </Link>
    );
  }
  if (onClick) {
    return (
      <button type="button" className={cn} onClick={onClick} {...aria}>
        {content}
      </button>
    );
  }
  return (
    <div className={cn} {...aria}>
      {content}
    </div>
  );
}
