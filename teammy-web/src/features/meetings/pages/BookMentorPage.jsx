import { Link } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import PageHeader from "@/shared/components/ui/PageHeader";
import { GUIDES } from "@/shared/constants/guides";
import WeekGrid from "@/features/meetings/components/WeekGrid";
import WeekToolbar from "@/features/meetings/components/WeekToolbar";
import MeetingList from "@/features/meetings/components/MeetingList";
import MeetingFormModal from "@/features/meetings/components/MeetingFormModal";
import RescheduleBanner from "@/features/meetings/components/RescheduleBanner";
import { useBookMentor } from "@/features/meetings/hooks/useBookMentor";

// Đặt lịch hẹn với mentor (nhóm): bảng giờ rảnh của mentor theo tuần. Logic: useBookMentor.
export default function BookMentorPage() {
  const page = useBookMentor();

  return (
    <div className="mx-auto">
      <Link to={page.backPath} className="mb-3 inline-flex items-center gap-1.5 text-sm font-medium text-ink-soft hover:text-ink">
        <ArrowLeft size={15} /> {page.backLabel}
      </Link>
      <PageHeader
        eyebrow="Đặt lịch hẹn"
        title={page.mentorName ? `Lịch của ${page.mentorName}` : "Lịch của mentor"}
        description={page.canBook ? "Bấm vào ô xanh để chọn giờ họp." : "Chỉ trưởng nhóm được đặt lịch; bạn vẫn xem được lịch của nhóm."}
        guide={GUIDES.bookMentor}
      />
      <WeekToolbar week={page.week} />
      <RescheduleBanner actions={page.actions} />
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_22rem]">
        <WeekGrid weekStart={page.week.weekStart} cellFor={page.cellFor} />
        <div className="space-y-6">
          <section>
            <h2 className="mb-3 font-display text-lg font-bold text-ink">Lịch hẹn sắp tới</h2>
            <MeetingList meetings={page.upcoming} actions={page.actions} canManage={page.canBook} emptyText="Nhóm chưa có lịch hẹn sắp tới." />
          </section>
          <section>
            <h2 className="mb-3 font-display text-lg font-bold text-ink">Trong tuần đang xem</h2>
            <MeetingList meetings={page.meetings} actions={page.actions} canManage={page.canBook} />
          </section>
        </div>
      </div>
      <MeetingFormModal actions={page.actions} onSubmit={page.submit} />
    </div>
  );
}
