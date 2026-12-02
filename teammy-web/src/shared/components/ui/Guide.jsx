import { useGuide } from "@/shared/hooks/useGuide";
import { ChevronDown, Lightbulb, LifeBuoy } from "lucide-react";

// Hướng dẫn sử dụng (HDSD) cho các luồng phức tạp: bấm nút "HDSD" thì một khung hướng dẫn trượt xuống.
// Nội dung hướng dẫn đặt tập trung ở shared/constants/guides.js để dễ sửa câu chữ.
//
// guide: { title, intro?, steps: (string | { title, text })[], tip? }
//
// Hai cách dùng:
// - <Guide guide={...} />: nút và khung xếp dọc, dùng trong một khu vực hoặc hộp thoại.
// - useGuide() (shared/hooks/useGuide.js) + <GuideButton> + <GuidePanel>: khi nút nằm ở chỗ khác với khung (vd. PageHeader để nút cạnh
//   tiêu đề, khung trải hết chiều ngang bên dưới).

export function GuideButton({ guide, className = "" }) {
  return (
    <button
      type="button"
      onClick={guide.toggle}
      aria-expanded={guide.open}
      aria-controls={guide.panelId}
      className={`btn-base gap-1.5 border px-3 py-1.5 text-xs font-bold tracking-wide transition-colors ${
        guide.open
          ? "border-brand-300 bg-brand-50 text-brand-700 dark:border-brand-500/40 dark:bg-brand-500/15 dark:text-brand-300"
          : "border border-line-strong bg-surface text-ink-soft hover:border-brand-300 hover:text-brand-700 dark:hover:text-brand-300"
      } ${className}`}
    >
      <LifeBuoy aria-hidden="true" size={14} />
      HDSD
      <ChevronDown aria-hidden="true" size={14} className={`transition-transform ${guide.open ? "rotate-180" : ""}`} />
    </button>
  );
}

/** content: một mục hướng dẫn hoặc mảng nhiều mục (gộp vào một khung, ngăn bằng đường kẻ). */
export function GuidePanel({ guide, content, className = "" }) {
  const blocks = (Array.isArray(content) ? content : [content]).filter(Boolean);
  return (
    // Lưới 0fr → 1fr để khung mở ra mượt theo chiều cao thật của nội dung.
    <div
      id={guide.panelId}
      role="region"
      aria-label={blocks[0]?.title || "Hướng dẫn sử dụng"}
      aria-hidden={!guide.open}
      className={`grid transition-[grid-template-rows,visibility] duration-200 ${guide.open ? "visible grid-rows-[1fr]" : "invisible grid-rows-[0fr]"} ${className}`}
    >
      <div className="overflow-hidden">
        <div className="divide-y divide-brand-200 rounded-3xl border border-brand-200 bg-brand-50/70 px-5 dark:divide-brand-500/25 dark:border-brand-500/25 dark:bg-brand-500/10 sm:px-6">
          {blocks.map((block, i) => (
            <GuideBlock key={block.title || i} block={block} />
          ))}
        </div>
      </div>
    </div>
  );
}

function GuideBlock({ block }) {
  const { title, intro, steps = [], tip } = block;
  return (
        <div className="py-5 sm:py-6">
          {title && <p className="font-display text-base font-bold text-ink">{title}</p>}
          {intro && <p className="mt-1 text-sm leading-6 text-ink-soft">{intro}</p>}

          {steps.length > 0 && (
            <ol className="mt-4 grid gap-3 sm:grid-cols-2">
              {steps.map((step, i) => {
                const item = typeof step === "string" ? { text: step } : step;
                return (
                  <li key={i} className="flex gap-3">
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-brand-500 text-xs font-bold text-white">
                      {i + 1}
                    </span>
                    <span className="min-w-0 text-sm leading-6 text-ink-soft">
                      {item.title && <span className="block font-semibold text-ink">{item.title}</span>}
                      {item.text}
                    </span>
                  </li>
                );
              })}
            </ol>
          )}

          {tip && (
            <p className="mt-4 flex gap-2 rounded-2xl bg-surface/80 px-4 py-3 text-sm leading-6 text-ink-soft dark:bg-surface/60">
              <Lightbulb aria-hidden="true" size={16} className="mt-1 shrink-0 text-amber-500" />
              <span>{tip}</span>
            </p>
          )}
        </div>
  );
}

/** Nút và khung hướng dẫn xếp dọc. align: vị trí nút ("start" | "end"). */
export default function Guide({ content, align = "end", className = "" }) {
  const guide = useGuide();
  return (
    <div className={className}>
      <div className={`flex ${align === "end" ? "justify-end" : "justify-start"}`}>
        <GuideButton guide={guide} />
      </div>
      <GuidePanel guide={guide} content={content} className={guide.open ? "mt-3" : ""} />
    </div>
  );
}
