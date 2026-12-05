import { GraduationCap, Search, X } from "lucide-react";
import PageHeader from "@/shared/components/ui/PageHeader";
import EmptyState from "@/shared/components/ui/EmptyState";
import { GUIDES } from "@/shared/constants/guides";
import ProfilePreviewModal from "@/features/profile/components/ProfilePreviewModal";
import MentorCard from "@/features/mentors/components/MentorCard";
import { useMentorDirectory } from "@/features/mentors/hooks/useMentorDirectory";

// Trang Mentor (sinh viên): danh sách mentor của học kỳ để tìm người hướng dẫn và nhắn tin trao đổi trước khi chọn đề tài.
// Logic: useMentorDirectory.

const FIELD = "field-input";

function GridSkeleton() {
  return (
    <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4" aria-busy="true">
      {[0, 1, 2, 3, 4, 5].map((i) => (
        <div key={i} className="space-y-3 card-raised p-5">
          <span className="block h-12 w-12 animate-pulse rounded-full bg-sunken" />
          <span className="block h-4 w-1/2 animate-pulse rounded-full bg-sunken" />
          <span className="block h-3 w-full animate-pulse rounded-full bg-sunken" />
          <span className="block h-3 w-5/6 animate-pulse rounded-full bg-sunken" />
        </div>
      ))}
    </div>
  );
}

export default function MentorDirectoryPage() {
  const page = useMentorDirectory();
  const preview = page.previewMentor;

  return (
    <div className="mx-auto">
      <PageHeader
        eyebrow="Mentor"
        title="Tìm người hướng dẫn"
        description={`${page.mentors.length} mentor · ${page.availableCount} người còn nhận nhóm`}
        guide={GUIDES.mentors}
      />

      <div className="mb-5 flex flex-wrap items-center gap-3">
        <div className="relative min-w-64 flex-1 sm:max-w-sm">
          <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-faint" />
          <input
            className={`${FIELD} pl-9`}
            placeholder="Tên, lĩnh vực, bộ môn hoặc đề tài..."
            value={page.query}
            onChange={(e) => page.setQuery(e.target.value)}
          />
        </div>
        <select className={`${FIELD} w-auto`} value={page.majorId} onChange={(e) => page.setMajorId(e.target.value)} aria-label="Chuyên ngành">
          <option value="">Mọi chuyên ngành</option>
          {page.majors.map((m) => (
            <option key={m.majorId} value={m.majorId}>
              {m.majorName}
            </option>
          ))}
        </select>
        <label className="flex cursor-pointer items-center gap-2 text-sm font-medium text-ink-soft">
          <input type="checkbox" checked={page.availableOnly} onChange={(e) => page.setAvailableOnly(e.target.checked)} className="h-4 w-4 accent-brand-500" />
          Chỉ mentor còn nhận nhóm
        </label>
        {page.filtering && (
          <button type="button" onClick={page.resetFilters} className="flex items-center gap-1 text-sm font-semibold text-brand-700 hover:underline dark:text-brand-300">
            <X size={14} /> Xóa bộ lọc
          </button>
        )}
      </div>

      {page.loading && page.mentors.length === 0 ? (
        <GridSkeleton />
      ) : page.error ? (
        <EmptyState
          icon={<GraduationCap size={22} />}
          title="Không tải được danh sách mentor"
          action={
            <button type="button" onClick={page.reload} className="btn-outline px-4 py-2 text-sm">
              Thử lại
            </button>
          }
        />
      ) : page.mentors.length === 0 ? (
        <EmptyState
          icon={<GraduationCap size={22} />}
          title={page.filtering ? "Không có mentor phù hợp" : "Chưa có mentor trong học kỳ"}
          description={page.filtering ? "Thử bỏ bớt bộ lọc hoặc tìm bằng từ khác." : undefined}
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
          {page.mentors.map((mentor) => (
            <MentorCard
              key={mentor.mentorId}
              mentor={mentor}
              onPreview={page.openPreview}
              onMessage={page.messageMentor}
              onBook={page.canBook(mentor) ? page.bookMentor : undefined}
            />
          ))}
        </div>
      )}

      <ProfilePreviewModal
        open={Boolean(preview)}
        userId={preview?.mentorId}
        onClose={page.closePreview}
        fallback={{ name: preview?.displayName, avatarUrl: preview?.avatarUrl }}
        actions={
          preview && (
            <>
              <button type="button" onClick={page.closePreview} className="btn-ghost px-4 py-2 text-sm">
                Đóng
              </button>
              <button type="button" onClick={() => page.messageMentor(preview)} className="btn-primary px-4 py-2 text-sm">
                Nhắn tin với lời chào soạn sẵn
              </button>
            </>
          )
        }
      />
    </div>
  );
}
