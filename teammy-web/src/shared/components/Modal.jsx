import { useEffect } from "react";
import { X } from "lucide-react";
import { GuideButton, GuidePanel } from "./ui/Guide";
import { useGuide } from "@/shared/hooks/useGuide";

// Hộp thoại dùng chung: nền mờ, đóng bằng Esc / nút X / bấm ra ngoài, khóa cuộn trang phía sau.
// description: dòng mô tả dưới tiêu đề. footer: các nút hành động ở cuối hộp thoại.
// guide: nội dung HDSD (shared/constants/guides.js); nút HDSD nằm cạnh nút đóng, khung mở ngay dưới tiêu đề.
export default function Modal({ open, onClose, title, description, children, footer, guide: guideContent, size = "max-w-lg" }) {
  const guide = useGuide();

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => e.key === "Escape" && onClose?.();
    document.addEventListener("keydown", onKey);
    const { overflow } = document.body.style;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = overflow;
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-ink/40 p-0 backdrop-blur-[2px] sm:items-center sm:p-4 dark:bg-black/60"
      onMouseDown={(e) => e.target === e.currentTarget && onClose?.()}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={`flex max-h-[92vh] w-full ${size} animate-pop-in flex-col overflow-hidden rounded-t-[2rem] border border-line bg-surface shadow-pop sm:rounded-[2rem]`}
      >
        <div className="px-6 pb-2 pt-6 sm:px-7">
          <div className="flex items-start justify-between gap-4">
            <div className="min-w-0">
              <h2 className="font-display text-xl font-bold text-ink">{title}</h2>
              {description && <p className="mt-1 text-sm leading-6 text-ink-soft">{description}</p>}
            </div>
            <div className="flex shrink-0 items-center gap-1.5">
              {guideContent && <GuideButton guide={guide} />}
              <button type="button" onClick={onClose} aria-label="Đóng" className="btn-icon size-9">
                <X size={18} />
              </button>
            </div>
          </div>
          {guideContent && <GuidePanel guide={guide} content={guideContent} className={guide.open ? "mt-4" : ""} />}
        </div>
        <div className="overflow-y-auto px-6 py-4 sm:px-7">{children}</div>
        {footer && <div className="flex flex-wrap justify-end gap-2 border-t border-line bg-sunken/50 px-6 py-4 sm:px-7">{footer}</div>}
      </div>
    </div>
  );
}

/** Kiểu nút dùng trong footer của Modal. */
export const BUTTON_PRIMARY = "btn-primary px-5 py-2.5 text-sm";
export const BUTTON_SECONDARY = "btn-ghost px-5 py-2.5 text-sm";

/** Kiểu ô nhập dùng trong form (giữ khoảng cách trên cho nhãn kiểu cũ). */
export const INPUT_CLASS = "field-input mt-1.5";
