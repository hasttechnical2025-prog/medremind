import styles from "../ui.module.css";
import kit from "./ui-kit.module.css";

export type AvatarTone = "acc" | "mute" | "warn" | "bad";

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

const TONE_CLASS: Record<AvatarTone, string> = {
  acc: "",
  mute: kit.avaMute,
  warn: kit.avaWarn,
  bad: kit.avaBad,
};

export default function Avatar({
  name,
  muted,
  tone,
  className,
}: {
  name: string;
  muted?: boolean;
  tone?: AvatarTone;
  className?: string;
}) {
  const effectiveTone: AvatarTone = tone ?? (muted ? "mute" : "acc");
  return (
    <span
      className={[styles.avatar, TONE_CLASS[effectiveTone], className]
        .filter(Boolean)
        .join(" ")}
      aria-hidden
    >
      {initialsOf(name)}
    </span>
  );
}
