import styles from "../ui.module.css";

// Avatar chữ-cái-tên dùng chung (UIDesignSpec §5, Nhóm 2).
function initialsOf(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .map((w) => w[0] ?? "")
    .slice(0, 2)
    .join("")
    .toUpperCase();
}

export default function Avatar({
  name,
  muted,
  className,
}: {
  name: string;
  muted?: boolean;
  className?: string;
}) {
  return (
    <span
      className={[styles.avatar, className].filter(Boolean).join(" ")}
      style={muted ? { background: "var(--sec-bg)", color: "var(--mute)" } : undefined}
      aria-hidden
    >
      {initialsOf(name)}
    </span>
  );
}
