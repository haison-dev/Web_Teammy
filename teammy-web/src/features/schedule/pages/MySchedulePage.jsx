import { CalendarRange } from "lucide-react";
import MilestoneTimeline from "@/features/schedule/components/MilestoneTimeline";
import SessionCard from "@/features/schedule/components/SessionCard";
import { useMySchedule } from "@/features/schedule/hooks/useMySchedule";
import { formatSessionTime } from "@/features/schedule/utils/scheduleUtils";
import PageHeader from "@/shared/components/ui/PageHeader";
import EmptyState from "@/shared/components/ui/EmptyState";
import Field from "@/shared/components/ui/Field";
import { GUIDES } from "@/shared/constants/guides";
import { countdownLabel } from "@/shared/utils/countdown";

// Lịch đồ án của sinh viên và mentor: các mốc của kỳ và các buổi liên quan. mentor: hiện tên nhóm ở từng buổi.
// Logic: useMySchedule.
export default function MySchedulePage({ mentor = false }) {
  const p = useMySchedule();

  return (
    <section className="space-y-6">
      <PageHeader
        title="Lịch đồ án"
        description={mentor
          ? "Các buổi review bạn tham gia và ngày, phòng bảo vệ của các nhóm bạn hướng dẫn."
          : "Các mốc review, bảo vệ của học kỳ và buổi của nhóm bạn."}
        guide={GUIDES.mySchedule}
      />
      {p.error && <p className="text-sm text-rose-700 dark:text-rose-300" role="alert">{p.error}</p>}
      {p.loading && <p className="text-sm text-ink-soft" role="status">Đang tải lịch…</p>}
      {!p.loading && !p.error && !p.hasSemester && (
        <EmptyState icon={<CalendarRange size={22} />} title="Chưa có học kỳ đang chạy" description="Lịch đồ án sẽ hiện khi học kỳ bắt đầu." />
      )}

      {p.hasSemester && (
        <div className="grid gap-6 lg:grid-cols-[minmax(0,22rem)_minmax(0,1fr)]">
          <aside className="space-y-6">
            {p.nextSession && (
              <div className="card-raised p-5">
                <p className="text-sm font-semibold text-brand-600 dark:text-brand-300">Buổi gần nhất</p>
                <p className="mt-1 font-display text-2xl font-bold text-ink">{countdownLabel(p.nextSession.startUtc)}</p>
                <p className="mt-1 text-sm text-ink-soft">
                  {p.nextSession.milestoneName}{mentor ? ` · Nhóm ${p.nextSession.groupName}` : ""}
                </p>
                <p className="text-sm text-ink-soft">{formatSessionTime(p.nextSession)} · Phòng {p.nextSession.room}</p>
              </div>
            )}
            <div className="card-raised p-5">
              <h2 className="mb-4 font-display text-[15px] font-bold text-ink">Các mốc của học kỳ</h2>
              {p.milestones.length === 0
                ? <p className="text-sm text-ink-soft">Nhà trường chưa công bố mốc nào.</p>
                : <MilestoneTimeline milestones={p.milestones} />}
            </div>
          </aside>

          <div className="card-raised space-y-4 p-5">
            <div className="flex flex-wrap items-end gap-3">
              <Field label="Mốc" className="min-w-48 flex-1">
                <select className="field-input" value={p.milestoneId} onChange={(e) => p.setMilestoneId(e.target.value)}>
                  <option value="">Tất cả mốc</option>
                  {p.milestones.map((m) => <option key={m.milestoneId} value={m.milestoneId}>{m.name}</option>)}
                </select>
              </Field>
              <Field label="Ngày" className="min-w-40">
                <input className="field-input" type="date" value={p.day} onChange={(e) => p.setDay(e.target.value)} />
              </Field>
              {(p.milestoneId || p.day) && <button type="button" className="btn-ghost" onClick={p.clearFilters}>Bỏ lọc</button>}
            </div>
            {p.totalSessions === 0 && <p className="text-sm text-ink-soft">Chưa có buổi nào được xếp cho bạn.</p>}
            {p.totalSessions > 0 && p.sessions.length === 0 && <p className="text-sm text-ink-soft">Không có buổi khớp bộ lọc.</p>}
            <div className="space-y-3">
              {p.sessions.map((session) => <SessionCard key={session.sessionId} session={session} showGroup={mentor} />)}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
