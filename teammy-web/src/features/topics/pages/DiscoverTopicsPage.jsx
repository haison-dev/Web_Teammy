import { BookOpen, GraduationCap, Search, X } from "lucide-react";
import { useDiscoverTopics } from "@/features/topics/hooks/useDiscoverTopics";
import TopicCard from "@/features/topics/components/TopicCard";
import { majorTone } from "@/features/topics/utils/topicUtils";
import { TopicDetailModal, TopicInviteModal } from "@/features/topics/components/TopicModals";
import { FilterPanel, FilterRow, MajorChips, MajorDot } from "@/shared/components/FilterPanel";

// Trang Chủ đề (sinh viên): đề tài đồ án của học kỳ, lọc theo chuyên ngành (cột trái), tìm kiếm, lưới thẻ trải hết chiều ngang.
// Chỉ trưởng nhóm mới chọn được đề tài; người khác xem chi tiết. Logic: useDiscoverTopics.

function GridSkeleton() {
  return (
    <div className="grid gap-4 md:grid-cols-2 2xl:grid-cols-3" aria-busy="true">
      {[0, 1, 2, 3, 4, 5].map((i) => (
        <div key={i} className="space-y-3 rounded-3xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <span className="block h-4 w-28 animate-pulse rounded-full bg-slate-200 dark:bg-slate-800" />
          <span className="block h-4 w-3/4 animate-pulse rounded-full bg-slate-200 dark:bg-slate-800" />
          <span className="block h-3 w-full animate-pulse rounded-full bg-slate-200 dark:bg-slate-800" />
          <span className="block h-3 w-5/6 animate-pulse rounded-full bg-slate-200 dark:bg-slate-800" />
        </div>
      ))}
    </div>
  );
}

export default function DiscoverTopicsPage() {
  const page = useDiscoverTopics();
  const isLeader = page.membership.status === "leader";
  const myMajor = page.majors.find((m) => m.majorId === page.myMajorId);
  const activeMajor = page.majors.find((m) => m.majorId === page.majorFilter);
  const detailTopic = page.detail.topic;

  return (
    <div className="grid gap-6 lg:grid-cols-[17rem_minmax(0,1fr)] xl:grid-cols-[18rem_minmax(0,1fr)]">
      {/* Cột trái: lọc theo chuyên ngành */}
      <aside className="hidden lg:block">
        <div className="sticky top-32 max-h-[calc(100vh-9rem)] space-y-4 overflow-y-auto">
          <FilterPanel title="Chuyên ngành">
            <FilterRow
              active={page.majorFilter === "all"}
              onClick={() => page.setMajorFilter("all")}
              icon={<GraduationCap size={18} />}
              label="Tất cả chuyên ngành"
              count={page.majorCounts.all}
            />
            {myMajor && (
              <FilterRow
                active={page.majorFilter === myMajor.majorId}
                onClick={() => page.setMajorFilter(myMajor.majorId)}
                icon={<MajorDot mine />}
                label={`${myMajor.majorName} (của tôi)`}
                count={page.majorCounts[myMajor.majorId] || 0}
              />
            )}
            {page.majors
              .filter((m) => m.majorId !== page.myMajorId)
              .map((m) => (
                <FilterRow
                  key={m.majorId}
                  active={page.majorFilter === m.majorId}
                  onClick={() => page.setMajorFilter(m.majorId)}
                  icon={<MajorDot />}
                  label={m.majorName}
                  count={page.majorCounts[m.majorId] || 0}
                />
              ))}
          </FilterPanel>

          <FilterPanel title="Chọn đề tài">
            <p className="px-2 text-sm leading-6 text-slate-600 dark:text-slate-400">
              {isLeader
                ? page.hasGroupTopic
                  ? "Nhóm của bạn đã có đề tài."
                  : "Bạn là trưởng nhóm: chọn một đề tài để gửi lời mời tới mentor phụ trách."
                : page.membership.hasGroup
                  ? "Chỉ trưởng nhóm mới chọn được đề tài cho nhóm."
                  : "Bạn cần vào một nhóm trước khi chọn đề tài."}
            </p>
          </FilterPanel>
        </div>
      </aside>

      {/* Danh sách đề tài */}
      <section className="min-w-0">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="flex items-center gap-3 font-display text-2xl font-extrabold text-slate-900 dark:text-slate-100">
              <span className="icon-tile h-10 w-10 bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
                <BookOpen size={20} />
              </span>
              Đề tài đồ án
            </h1>
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
              {page.topics.length} / {page.totalTopics} đề tài
              {activeMajor ? ` · ${activeMajor.majorName}` : " · tất cả chuyên ngành"}
            </p>
          </div>

          <div className="relative w-full sm:w-80">
            <Search size={18} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={page.query}
              onChange={(e) => page.setQuery(e.target.value)}
              placeholder="Tìm theo tên, kỹ năng, mentor..."
              className="w-full rounded-2xl border border-slate-200 bg-white py-2.5 pl-11 pr-10 text-sm text-slate-900 outline-none placeholder:text-slate-400 focus:border-slate-400 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100 dark:focus:border-slate-600"
            />
            {page.query && (
              <button
                type="button"
                aria-label="Xóa tìm kiếm"
                onClick={() => page.setQuery("")}
                className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800"
              >
                <X size={16} />
              </button>
            )}
          </div>
        </div>

        {/* Lọc chuyên ngành trên màn hình hẹp */}
        <div className="mt-4 lg:hidden">
          <MajorChips majors={page.majors} value={page.majorFilter} onChange={page.setMajorFilter} allValue="all" />
        </div>

        <div className="mt-5">
          {page.isLoadingTopics ? (
            <GridSkeleton />
          ) : page.topics.length === 0 ? (
            <div className="rounded-3xl border border-dashed border-slate-300 px-6 py-16 text-center dark:border-slate-700">
              <p className="font-semibold text-slate-900 dark:text-slate-100">
                {page.totalTopics === 0 ? "Học kỳ này chưa có đề tài" : "Không có đề tài phù hợp"}
              </p>
              <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                {page.totalTopics === 0 ? "Đề tài sẽ xuất hiện khi mentor hoặc điều phối viên đăng lên." : "Thử chọn chuyên ngành khác hoặc đổi từ khóa."}
              </p>
            </div>
          ) : (
            <div className="grid gap-4 md:grid-cols-2 2xl:grid-cols-3">
              {page.topics.map((topic) => (
                <TopicCard
                  key={topic.topicId}
                  topic={topic}
                  tone={majorTone(page.majors, topic.majorId)}
                  selection={page.getSelectionState(topic)}
                  hasGroupTopic={page.hasGroupTopic}
                  canChoose={isLeader}
                  onOpen={() => page.openDetail(topic)}
                  onSelect={() => page.openInvite(topic)}
                />
              ))}
            </div>
          )}
        </div>
      </section>

      <TopicDetailModal
        detail={page.detail}
        tone={detailTopic ? majorTone(page.majors, detailTopic.majorId) : ""}
        selection={detailTopic ? page.getSelectionState(detailTopic) : null}
        hasGroupTopic={page.hasGroupTopic}
        canChoose={isLeader}
        onClose={page.closeDetail}
        onSelect={() => page.openInvite(detailTopic)}
      />
      <TopicInviteModal invite={page.invite} onMessage={page.setInviteMessage} onClose={page.closeInvite} onSubmit={page.submitInvite} />
    </div>
  );
}
