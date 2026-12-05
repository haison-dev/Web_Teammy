import { GraduationCap, Search, X } from "lucide-react";
import PageHeader from "@/shared/components/ui/PageHeader";
import EmptyState from "@/shared/components/ui/EmptyState";
import { GUIDES } from "@/shared/constants/guides";
import { useDiscoverTopics } from "@/features/topics/hooks/useDiscoverTopics";
import TopicCard from "@/features/topics/components/TopicCard";
import { majorTone } from "@/features/topics/utils/topicUtils";
import { TopicDetailModal, TopicInviteModal } from "@/features/topics/components/TopicModals";
import { FilterPanel, FilterRow, MajorChips, MajorDot } from "@/shared/components/FilterPanel";

// Trang Đề tài (sinh viên): đề tài đồ án của học kỳ, lọc theo chuyên ngành (cột trái), tìm kiếm, lưới thẻ trải hết chiều ngang.
// Chỉ trưởng nhóm mới chọn được đề tài; người khác xem chi tiết. Logic: useDiscoverTopics.

function GridSkeleton() {
  return (
    <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4" aria-busy="true">
      {[0, 1, 2, 3, 4, 5].map((i) => (
        <div key={i} className="space-y-3 card-raised p-5">
          <span className="block h-4 w-28 animate-pulse rounded-full bg-sunken" />
          <span className="block h-4 w-3/4 animate-pulse rounded-full bg-sunken" />
          <span className="block h-3 w-full animate-pulse rounded-full bg-sunken" />
          <span className="block h-3 w-5/6 animate-pulse rounded-full bg-sunken" />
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
    <div className="mx-auto">
      <PageHeader
        eyebrow="Đề tài"
        title="Kho đề tài của học kỳ"
        description={`${page.topics.length} / ${page.totalTopics} đề tài${activeMajor ? ` · ${activeMajor.majorName}` : " · tất cả chuyên ngành"}`}
        guide={GUIDES.chooseTopic}
      />
    <div className="grid gap-6 lg:grid-cols-[16rem_minmax(0,1fr)]">
      {/* Cột trái: lọc theo chuyên ngành */}
      <aside className="hidden lg:block">
        <div className="sticky top-24 max-h-[calc(100vh-7rem)] space-y-4 overflow-y-auto">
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
            <p className="px-3 pb-2 text-sm leading-6 text-ink-soft">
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
        <div className="relative w-full">
          <Search size={18} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-ink-faint" />
          <input
            type="search"
            value={page.query}
            onChange={(e) => page.setQuery(e.target.value)}
            placeholder="Tìm theo tên đề tài, kỹ năng, mentor..."
            className="field-input rounded-full py-3 pl-11 pr-10"
          />
          {page.query && (
            <button type="button" aria-label="Xóa tìm kiếm" onClick={() => page.setQuery("")} className="btn-icon absolute right-2 top-1/2 size-8 -translate-y-1/2">
              <X size={16} />
            </button>
          )}
        </div>

        {/* Lọc chuyên ngành trên màn hình hẹp */}
        <div className="mt-4 lg:hidden">
          <MajorChips majors={page.majors} value={page.majorFilter} onChange={page.setMajorFilter} allValue="all" />
        </div>

        {page.hasMatches && (
          <label className="mt-4 flex items-center gap-2 text-sm text-ink-soft">
            <input type="checkbox" checked={page.sortByMatch} onChange={(e) => page.setSortByMatch(e.target.checked)} />
            Ưu tiên đề tài phù hợp kỹ năng nhóm
          </label>
        )}

        <div className="mt-5">
          {page.isLoadingTopics ? (
            <GridSkeleton />
          ) : page.topics.length === 0 ? (
            <EmptyState
              title={page.totalTopics === 0 ? "Học kỳ này chưa có đề tài" : "Không có đề tài phù hợp"}
              description={page.totalTopics === 0 ? "Đề tài sẽ xuất hiện khi mentor hoặc điều phối viên đăng lên." : "Thử chọn chuyên ngành khác hoặc đổi từ khóa."}
            />
          ) : (
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
              {page.topics.map((topic) => (
                <TopicCard
                  key={topic.topicId}
                  topic={topic}
                  tone={majorTone(page.majors, topic.majorId)}
                  selection={page.getSelectionState(topic)}
                  hasGroupTopic={page.hasGroupTopic}
                  canChoose={isLeader}
                  match={page.matchFor(topic)}
                  onOpen={() => page.openDetail(topic)}
                  onSelect={() => page.openInvite(topic)}
                />
              ))}
            </div>
          )}
        </div>
      </section>
    </div>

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
