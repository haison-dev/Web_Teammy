import PageHeader from "@/shared/components/ui/PageHeader";
import { GUIDES } from "@/shared/constants/guides";
import WeekGrid from "@/features/meetings/components/WeekGrid";
import WeekToolbar from "@/features/meetings/components/WeekToolbar";
import MeetingList from "@/features/meetings/components/MeetingList";
import MeetingFormModal from "@/features/meetings/components/MeetingFormModal";
import RepeatAvailabilityModal from "@/features/meetings/components/RepeatAvailabilityModal";
import RescheduleBanner from "@/features/meetings/components/RescheduleBanner";
import { useMentorSchedule } from "@/features/meetings/hooks/useMentorSchedule";

// Lịch hẹn (mentor): đánh dấu giờ rảnh theo tuần và xử lý yêu cầu của nhóm. Logic: useMentorSchedule.
export default function MentorSchedulePage() {
  const page = useMentorSchedule();

  return (
    <div className="mx-auto">
      <PageHeader
        eyebrow="Mentor"
        title="Lịch hẹn"
        description={`${page.freeCount} giờ rảnh trong tuần · ${page.pendingCount} yêu cầu chờ xác nhận`}
        guide={GUIDES.mentorSchedule}
      />
      <WeekToolbar week={page.week}>
        {page.dirty && (
          <button type="button" className="btn-ghost" onClick={page.discard}>
            Bỏ thay đổi
          </button>
        )}
        <button type="button" className="btn-outline" disabled={!page.canRepeat} title={page.canRepeat ? undefined : "Lưu giờ rảnh của tuần này trước khi lặp lại"} onClick={page.openRepeat}>
          Lặp lại các tuần sau
        </button>
        <button type="button" className="btn-primary" disabled={!page.dirty || page.saving} onClick={page.save}>
          Lưu giờ rảnh
        </button>
      </WeekToolbar>
      <RescheduleBanner actions={page.actions} />
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_22rem]">
        <WeekGrid weekStart={page.week.weekStart} cellFor={page.cellFor} onDayClick={page.actions.rescheduling ? undefined : page.toggleDay} />
        <div className="space-y-6">
          <section>
            <h2 className="mb-3 font-display text-lg font-bold text-ink">Lịch hẹn sắp tới</h2>
            <MeetingList meetings={page.upcoming} actions={page.actions} mentor emptyText="Chưa có lịch hẹn sắp tới." />
          </section>
          <section>
            <h2 className="mb-3 font-display text-lg font-bold text-ink">Trong tuần đang xem</h2>
            <MeetingList meetings={page.meetings} actions={page.actions} mentor />
          </section>
        </div>
      </div>
      <MeetingFormModal actions={page.actions} onSubmit={() => page.actions.submit()} />
      <RepeatAvailabilityModal repeat={page.repeat} />
    </div>
  );
}
