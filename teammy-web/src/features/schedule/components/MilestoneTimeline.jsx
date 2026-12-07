import Badge from "@/shared/components/ui/Badge";
import { MILESTONE_KINDS, MILESTONE_STATES, formatDateRange } from "@/features/schedule/utils/scheduleUtils";

// Dòng thời gian các mốc của học kỳ, đánh dấu mốc đã qua, đang diễn ra, sắp tới.
export default function MilestoneTimeline({ milestones }) {
  return (
    <ol className="relative space-y-4 border-l-2 border-line pl-6">
      {milestones.map((m) => {
        const state = MILESTONE_STATES[m.state];
        const kind = MILESTONE_KINDS[m.kind];
        return (
          <li key={m.milestoneId} className="relative">
            <span className={`absolute -left-[33px] top-1.5 h-4 w-4 rounded-full border-2 border-surface ${m.state === "current" ? "bg-emerald-500" : m.state === "past" ? "bg-line" : "bg-brand-500"}`} />
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-display font-bold text-ink">{m.name}</span>
              <Badge tone={kind.tone}>{kind.label}</Badge>
              <Badge tone={state.tone}>{state.label}</Badge>
            </div>
            <p className="mt-0.5 text-sm text-ink-soft">{formatDateRange(m)}</p>
            {m.description && <p className="mt-1 whitespace-pre-line text-sm text-ink-soft">{m.description}</p>}
          </li>
        );
      })}
    </ol>
  );
}
