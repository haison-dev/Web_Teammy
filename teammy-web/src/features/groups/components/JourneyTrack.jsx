import { Check } from "lucide-react";

// Thanh lộ trình của nhóm (kết quả getGroupJourney). layout: "horizontal" (mặc định) | "vertical".
export default function JourneyTrack({ journey, layout = "horizontal", className = "" }) {
  const { steps, currentIndex } = journey;

  if (layout === "vertical") {
    return (
      <ol className={`space-y-0 ${className}`}>
        {steps.map((step, i) => {
          const current = i === currentIndex && !step.done;
          return (
            <li key={step.key} className="flex gap-3">
              <div className="flex flex-col items-center">
                <Dot done={step.done} current={current} index={i} small />
                {i < steps.length - 1 && <span className={`w-0.5 flex-1 ${step.done ? "bg-emerald-400" : "bg-line"}`} />}
              </div>
              <p className={`pb-3 text-sm leading-6 ${current ? "font-semibold text-ink" : step.done ? "text-ink-soft" : "text-ink-faint"}`}>
                {step.label}
                {current && <span className="ml-2 text-xs font-medium text-brand-600 dark:text-brand-300">← bước hiện tại</span>}
              </p>
            </li>
          );
        })}
      </ol>
    );
  }

  return (
    <ol className={`flex items-start ${className}`}>
      {steps.map((step, i) => {
        const current = i === currentIndex && !step.done;
        return (
          <li key={step.key} className="flex min-w-0 flex-1 flex-col items-center text-center">
            <div className="flex w-full items-center">
              <span className={`h-0.5 flex-1 ${i === 0 ? "invisible" : steps[i - 1].done ? "bg-emerald-400" : "bg-line"}`} />
              <Dot done={step.done} current={current} index={i} />
              <span className={`h-0.5 flex-1 ${i === steps.length - 1 ? "invisible" : step.done ? "bg-emerald-400" : "bg-line"}`} />
            </div>
            <span className={`mt-2 px-1 text-xs leading-4 ${current ? "font-bold text-ink" : step.done ? "text-ink-soft" : "text-ink-faint"}`}>
              {step.label}
            </span>
          </li>
        );
      })}
    </ol>
  );
}

function Dot({ done, current, index, small = false }) {
  const size = small ? "h-6 w-6 text-[11px]" : "h-8 w-8 text-xs";
  if (done) {
    return (
      <span className={`flex ${size} shrink-0 items-center justify-center rounded-full bg-emerald-500 text-white`}>
        <Check size={small ? 13 : 15} strokeWidth={3} />
      </span>
    );
  }
  return (
    <span
      className={`flex ${size} shrink-0 items-center justify-center rounded-full font-bold ${
        current ? "bg-brand-500 text-white ring-4 ring-brand-100 dark:ring-brand-500/25" : "border-2 border-line-strong text-ink-faint"
      }`}
    >
      {index + 1}
    </span>
  );
}
