// Bộ component UI dùng chung chuẩn App Native (UIDesignSpec §5).
// Ráp mọi màn từ đây, không tự chế class/màu rời rạc.
export { default as Button, type ButtonVariant } from "./Button";
export { default as Badge, type BadgeTone } from "./Badge";
export { default as Avatar, type AvatarTone } from "./Avatar";
export { default as ProgressBar } from "./ProgressBar";
export { default as Switch } from "./Switch";
export { default as InsetGroup } from "./InsetGroup";
export { default as InsetRow, type InsetRowProps, type IconBoxTone } from "./InsetRow";
export { default as SubNavBar } from "./SubNavBar";
export { default as SlideView } from "./SlideView";
export { default as MultiTimeSheet } from "./MultiTimeSheet";
export { default as StickyFooter } from "./StickyFooter";
export { ToastProvider, useToast, type ToastOptions } from "./ToastProvider";
