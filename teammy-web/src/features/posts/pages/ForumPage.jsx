import PageHeader from "@/shared/components/ui/PageHeader";
import { GUIDES } from "@/shared/constants/guides";
import Avatar from "@/shared/components/Avatar";
import { Pencil, Search, X } from "lucide-react";
import { useForum } from "@/features/posts/hooks/useForum";
import { useAuthStore } from "@/features/auth/store/authStore";
import PostCard from "@/features/posts/components/PostCard";
import { ApplyModal, ProfilePostModal, RecruitmentPostModal } from "@/features/posts/components/PostFormModals";
import { ForumAside, ForumFilters, ForumFiltersCompact } from "@/features/posts/components/ForumSidebars";
import RecommendedPosts from "@/features/posts/components/RecommendedPosts";

// Diễn đàn theo phong cách Threads, trải hết chiều ngang: cột lọc (trái), danh sách bài (giữa), nhóm của tôi và kỹ năng nổi bật (phải).
// Màn hình hẹp chỉ còn cột giữa, bộ lọc thu thành tab + thẻ chuyên ngành.
// Toàn bộ logic nằm trong useForum.

const PAGE_STEP = 6;

/** Ô đăng bài trên cùng: avatar + dòng gợi ý + nút Đăng. Ai được đăng loại bài nào do useForum quyết định. */
function Composer({ forum, userInfo }) {
  const name = userInfo?.displayName || userInfo?.email || "";
  const open = forum.canCreateRecruitmentPost ? forum.openCreateRecruitment : forum.canCreateProfilePost ? forum.openCreateProfile : null;
  const prompt = forum.canCreateRecruitmentPost
    ? "Nhóm bạn đang cần tuyển thêm ai?"
    : forum.canCreateProfilePost
      ? "Giới thiệu bản thân để nhóm tìm thấy bạn..."
      : null;

  if (!open) {
    return (
      <div className="px-5 py-4 text-sm text-ink-faint sm:px-6 dark:text-ink-faint">
        {forum.membership.hasGroup
          ? "Bạn đã có nhóm. Trưởng nhóm có thể đăng bài tuyển khi nhóm còn thiếu người."
          : "Bạn chưa thể đăng bài lúc này."}
      </div>
    );
  }

  return (
    <div className="flex items-center gap-3 bg-brand-50 px-5 py-4 sm:px-6 dark:bg-brand-500/15">
      <Avatar name={name} url={userInfo?.photoURL || userInfo?.avatarUrl} size="lg" />
      <button type="button" onClick={open} className="flex-1 rounded-full border border-line bg-surface px-4 py-2.5 text-left text-[15px] text-ink-faint hover:border-brand-200 dark:text-ink-faint">
        {prompt}
      </button>
      <button
        type="button"
        onClick={open}
        className="btn-primary shrink-0 px-4 py-1.5 text-sm"
      >
        <Pencil aria-hidden="true" size={15} />
        Đăng
      </button>
    </div>
  );
}

function FeedSkeleton() {
  return (
    <div className="divide-y divide-line dark:divide-line" aria-busy="true">
      {[0, 1, 2].map((i) => (
        <div key={i} className="flex gap-3 px-6 py-5">
          <span className="h-10 w-10 shrink-0 animate-pulse rounded-full bg-sunken" />
          <div className="flex-1 space-y-2.5 pt-1">
            <span className="block h-3 w-32 animate-pulse rounded-full bg-sunken" />
            <span className="block h-3 w-full animate-pulse rounded-full bg-sunken" />
            <span className="block h-3 w-2/3 animate-pulse rounded-full bg-sunken" />
          </div>
        </div>
      ))}
    </div>
  );
}

export default function ForumPage() {
  const forum = useForum();
  const userInfo = useAuthStore((state) => state.userInfo);
  const shown = forum.posts.length;
  const hasMore = forum.page * forum.pageSize < forum.total;
  const activeMajor = forum.majors.find((m) => m.majorId === forum.majorFilter);

  return (
    <div className="grid gap-6 lg:grid-cols-[17rem_minmax(0,1fr)] xl:grid-cols-[18rem_minmax(0,1fr)_20rem] 2xl:grid-cols-[minmax(18rem,1fr)_minmax(0,46rem)_minmax(18rem,1fr)] 2xl:gap-8">
      <PageHeader title="Diễn đàn" guide={GUIDES.forum} className="col-span-full mb-0" />
      {/* Cột trái: bộ lọc */}
      <aside className="hidden w-full max-w-[19rem] justify-self-start lg:block">
        <div className="sticky top-32 max-h-[calc(100vh-9rem)] overflow-y-auto">
          <ForumFilters forum={forum} />
        </div>
      </aside>

      {/* Cột giữa: danh sách bài */}
      <section className="min-w-0">
        <ForumFiltersCompact forum={forum} />

        {/* Tìm kiếm */}
        <div className="relative mt-4 lg:mt-0">
          <Search size={18} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-brand-700 dark:text-brand-300" />
          <input
            type="search"
            value={forum.query}
            onChange={(e) => forum.setQuery(e.target.value)}
            placeholder="Tìm theo kỹ năng, nhóm, đề tài..."
            className="w-full rounded-2xl border border-line bg-surface py-3 pl-11 pr-10 text-sm text-ink outline-none placeholder:text-ink-faint focus:border-brand-400 focus:ring-2 focus:ring-brand-200 dark:focus:border-brand-400"
          />
          {forum.query && (
            <button
              type="button"
              aria-label="Xóa tìm kiếm"
              onClick={() => forum.setQuery("")}
              className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full p-1 text-ink-faint hover:bg-sunken hover:text-ink-soft"
            >
              <X size={16} />
            </button>
          )}
        </div>

        {/* Bộ lọc đang áp dụng */}
        {activeMajor && (
          <div className="mt-3 flex items-center gap-2 text-sm text-ink-faint dark:text-ink-faint">
            Đang lọc:
            <button
              type="button"
              onClick={() => forum.setMajorFilter("")}
              className="flex items-center gap-1 rounded-full border border-emerald-300 bg-emerald-50 py-0.5 pl-3 pr-1.5 font-medium text-emerald-800 hover:bg-emerald-100 dark:border-emerald-800 dark:bg-emerald-950 dark:text-emerald-300"
            >
              {activeMajor.majorName}
              <X size={14} />
            </button>
          </div>
        )}

        <RecommendedPosts forum={forum} currentUserId={userInfo?.userId} />

        <div className="card-raised mt-4 overflow-hidden">
          <Composer forum={forum} userInfo={userInfo} />
          <div className="border-t border-line">
            {forum.isLoadingPosts ? (
              <FeedSkeleton />
            ) : shown === 0 ? (
              <div className="px-6 py-16 text-center">
                <p className="font-semibold text-ink">
                  {forum.query || forum.majorFilter ? "Không tìm thấy bài phù hợp" : "Chưa có bài đăng nào"}
                </p>
                <p className="mt-1 text-sm text-ink-faint dark:text-ink-faint">
                  {forum.query || forum.majorFilter
                    ? "Thử bỏ bớt bộ lọc hoặc dùng từ khóa khác, ví dụ react, java..."
                    : "Hãy là người đầu tiên đăng bài trong mục này."}
                </p>
              </div>
            ) : (
              <div className="divide-y divide-line dark:divide-line">
                {forum.posts.map((post) => (
                  <PostCard key={post.id} post={post} forum={forum} currentUserId={userInfo?.userId} />
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Tải thêm: tăng số bài trên một trang thay cho phân trang số */}
        {!forum.isLoadingPosts && hasMore && (
          <div className="mt-6 text-center">
            <button
              type="button"
              onClick={() => forum.setPageSize(forum.pageSize + PAGE_STEP)}
              className="btn-outline px-5 py-2 text-sm"
            >
              Xem thêm bài viết
            </button>
          </div>
        )}
        {!forum.isLoadingPosts && shown > 0 && !hasMore && (
          <p className="mt-6 text-center text-sm text-ink-faint dark:text-ink-faint">Bạn đã xem hết bài viết.</p>
        )}
      </section>

      {/* Cột phải: nhóm của tôi, kỹ năng nổi bật */}
      <aside className="hidden w-full max-w-[21rem] justify-self-end xl:block">
        <div className="sticky top-32 max-h-[calc(100vh-9rem)] overflow-y-auto">
          <ForumAside forum={forum} />
        </div>
      </aside>

      {/* Hộp thoại */}
      <RecruitmentPostModal
        open={forum.modal === "createRecruitment" || forum.modal === "editRecruitment"}
        post={forum.modal === "editRecruitment" ? forum.editingPost : null}
        groupId={forum.membership.groupId}
        onClose={forum.closeModal}
        onSaved={forum.reload}
      />
      <ProfilePostModal
        open={forum.modal === "createProfile" || forum.modal === "editProfile"}
        post={forum.modal === "editProfile" ? forum.editingPost : null}
        currentUserName={userInfo?.displayName}
        onClose={forum.closeModal}
        onSaved={forum.reload}
      />
      <ApplyModal post={forum.applyPost} loading={Boolean(forum.applyLoadingId)} onClose={forum.closeApply} onSubmit={forum.submitApply} />
    </div>
  );
}
