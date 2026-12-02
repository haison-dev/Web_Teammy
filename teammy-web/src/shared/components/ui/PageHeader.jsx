import { GuideButton, GuidePanel } from "./Guide";
import { useGuide } from "@/shared/hooks/useGuide";

// Đầu trang chung: dòng nhỏ phía trên (eyebrow), tiêu đề, mô tả, nút hành động và nút HDSD (nếu có).
// guide: nội dung hướng dẫn (shared/constants/guides.js); khung hướng dẫn mở ra ngay dưới đầu trang.
export default function PageHeader({ eyebrow, title, description, actions, guide: content, className = "" }) {
  const guide = useGuide();
  return (
    <header className={`mb-8 ${className}`}>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          {eyebrow && <p className="text-sm font-semibold text-brand-600 dark:text-brand-300">{eyebrow}</p>}
          <h1 className="mt-1 font-display text-3xl font-extrabold tracking-tight text-ink sm:text-[2.125rem]">{title}</h1>
          {description && <p className="mt-2 max-w-2xl text-[15px] leading-7 text-ink-soft">{description}</p>}
        </div>
        {(actions || content) && (
          <div className="flex flex-wrap items-center gap-2">
            {content && <GuideButton guide={guide} />}
            {actions}
          </div>
        )}
      </div>
      {content && <GuidePanel guide={guide} content={content} className={guide.open ? "mt-5" : ""} />}
    </header>
  );
}
