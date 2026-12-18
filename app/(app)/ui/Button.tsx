import Link from "next/link";
import type { ReactNode } from "react";
import styles from "../ui.module.css";

// Component Button dùng chung (UIDesignSpec §5, Nhóm 2). Tái dùng class sẵn có
// trong ui.module.css — KHÔNG đổi giao diện; chỉ gom cách ráp về một nơi.
export type ButtonVariant = "primary" | "secondary" | "danger" | "ghost";

const variantClass: Record<ButtonVariant, string> = {
  primary: styles.go,
  secondary: styles.sec,
  danger: `${styles.sec} ${styles.secDng}`,
  ghost: styles.ghostBtn,
};

type Props = {
  variant?: ButtonVariant;
  icon?: ReactNode;
  children: ReactNode;
  className?: string;
  /** Có href => render thành <Link>; không có => <button>. */
  href?: string;
  prefetch?: boolean;
  type?: "button" | "submit" | "reset";
  form?: string;
  disabled?: boolean;
  onClick?: () => void;
  "aria-label"?: string;
};

export default function Button({
  variant = "primary",
  icon,
  children,
  className,
  href,
  prefetch,
  type = "button",
  form,
  disabled,
  onClick,
  ...aria
}: Props) {
  const cn = [variantClass[variant], className].filter(Boolean).join(" ");
  if (href) {
    return (
      <Link href={href} prefetch={prefetch} className={cn} onClick={onClick} {...aria}>
        {icon}
        {children}
      </Link>
    );
  }
  return (
    <button
      className={cn}
      type={type}
      form={form}
      disabled={disabled}
      onClick={onClick}
      {...aria}
    >
      {icon}
      {children}
    </button>
  );
}
