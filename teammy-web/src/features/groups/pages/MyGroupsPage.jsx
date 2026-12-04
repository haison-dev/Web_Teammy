import { useEffect } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { ArrowRight, BookOpen, Megaphone, Plus } from "lucide-react";
import { useMyGroupsPage } from "@/features/groups/hooks/useMyGroupsPage";
import { useCreateGroup } from "@/features/groups/hooks/useCreateGroup";
import { getGroupJourney } from "@/features/groups/utils/groupJourney";
import CreateGroupModal from "@/features/groups/components/CreateGroupModal";
import GroupCard from "@/features/groups/components/GroupCard";
import GroupRequests from "@/features/groups/components/GroupRequests";
import JourneyTrack from "@/features/groups/components/JourneyTrack";
import PageHeader from "@/shared/components/ui/PageHeader";
import { GUIDES } from "@/shared/constants/guides";

// Trang Nhóm của tôi: thẻ nhóm kèm lộ trình (cột trái), đơn ứng tuyển và lời mời cho trưởng nhóm (cột phải).
// Chưa có nhóm: hai lối bắt đầu. ?create=1 mở sẵn hộp thoại tạo nhóm (từ trang Việc cần làm).
// Logic: useMyGroupsPage, useCreateGroup.

const EMPTY_JOURNEY = getGroupJourney({ status: "", members: 0, maxMembers: 1 });

function GroupSkeleton() {
  return (
    <div className="card-raised space-y-5 p-7" aria-busy="true">
      <div className="flex gap-4">
        <span className="h-14 w-14 animate-pulse rounded-2xl bg-sunken" />
        <div className="flex-1 space-y-2 pt-1">
          <span className="block h-5 w-56 animate-pulse rounded-full bg-sunken" />
          <span className="block h-3 w-32 animate-pulse rounded-full bg-sunken" />
        </div>
      </div>
      <span className="block h-24 animate-pulse rounded-3xl bg-sunken" />
    </div>
  );
}

/** Chưa có nhóm: lộ trình mẫu và hai lối đi tiếp. */
function NoGroup({ onCreate }) {
  return (
    <div className="space-y-6">
      <section className="card-raised p-6 sm:p-8">
        <p className="text-sm font-semibold text-ink-soft">Hành trình của một nhóm</p>
        <JourneyTrack journey={{ ...EMPTY_JOURNEY, steps: EMPTY_JOURNEY.steps.map((s) => ({ ...s, done: false })), currentIndex: 0 }} className="mt-5" />
      </section>

      <div className="grid gap-4 md:grid-cols-2">
        <button
          type="button"
          onClick={onCreate}
          className="group flex flex-col rounded-3xl bg-brand-500 p-7 text-left text-white transition hover:bg-brand-600"
        >
          <span className="icon-tile h-12 w-12 bg-white/20">
            <Plus size={24} />
          </span>
          <span className="mt-6 font-display text-2xl font-bold">Tạo nhóm mới</span>
          <span className="mt-2 text-[15px] leading-7 text-white/85">Bạn làm trưởng nhóm, tự mời thành viên và chọn đề tài cho nhóm.</span>
          <span className="mt-6 flex items-center gap-1.5 text-sm font-bold">
            Bắt đầu <ArrowRight size={16} className="transition-transform group-hover:translate-x-1" />
          </span>
        </button>

        <Link to="/forum" className="group card-raised flex flex-col p-7 transition hover:shadow-pop">
          <span className="icon-tile h-12 w-12 bg-sky-100 text-sky-700 dark:bg-sky-500/15 dark:text-sky-300">
            <Megaphone size={22} />
          </span>
          <span className="mt-6 font-display text-2xl font-bold text-ink">Tìm nhóm có sẵn</span>
          <span className="mt-2 text-[15px] leading-7 text-ink-soft">
            Ứng tuyển vào nhóm đang tuyển trên diễn đàn, hoặc đăng bài giới thiệu để trưởng nhóm mời bạn.
          </span>
          <span className="mt-6 flex items-center gap-1.5 text-sm font-bold text-ink">
            Đến diễn đàn <ArrowRight size={16} className="transition-transform group-hover:translate-x-1" />
          </span>
        </Link>
      </div>

      <Link to="/discover" className="flex items-center gap-3 rounded-3xl border border-dashed border border-line-strong px-6 py-4 text-sm text-ink-soft hover:bg-surface">
        <BookOpen size={18} className="shrink-0 text-ink-faint" />
        <span className="flex-1">Chưa chắc chọn hướng nào? Xem trước kho đề tài của học kỳ để tìm nhóm có định hướng phù hợp.</span>
        <ArrowRight size={16} />
      </Link>
    </div>
  );
}

export default function MyGroupsPage() {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const page = useMyGroupsPage();
  // Tạo xong thì mở trang nhóm vừa tạo; không lấy được mã nhóm thì tải lại danh sách.
  const create = useCreateGroup({ onCreated: (groupId) => (groupId ? navigate(`/my-group/${groupId}`) : page.reload()) });
  // Nhóm đã đóng vẫn tính: backend không cho tạo nhóm thứ hai trong cùng học kỳ.
  const hasGroup = page.groups.length > 0;
  const isLeader = page.groups.some((g) => g.isLeader);
  const { openForm } = create;

  // Mở hộp thoại tạo nhóm khi đến từ nút "Tạo nhóm" ở trang khác, rồi xóa tham số để F5 không mở lại.
  const wantsCreate = params.get("create") === "1";
  useEffect(() => {
    if (!wantsCreate || page.loading) return;
    if (!hasGroup) openForm();
    setParams({}, { replace: true });
  }, [wantsCreate, page.loading, hasGroup, openForm, setParams]);

  return (
    <div className="mx-auto max-w-6xl">
      <PageHeader
        eyebrow="Nhóm"
        title="Nhóm của tôi"
        description={
          page.loading
            ? "Đang tải nhóm của bạn..."
            : hasGroup
              ? "Theo dõi lộ trình của nhóm và làm bước tiếp theo."
              : "Mỗi học kỳ bạn ở trong một nhóm. Chọn một cách để bắt đầu."
        }
        // Một nút HDSD cho cả trang; trưởng nhóm xem thêm phần duyệt đơn của cột phải.
        guide={isLeader ? [GUIDES.groupJourney, GUIDES.reviewRequests] : GUIDES.groupJourney}
        actions={
          !page.loading &&
          !hasGroup && (
            <button type="button" onClick={create.openForm} className="btn-primary px-5 py-2.5 text-sm">
              <Plus size={16} /> Tạo nhóm
            </button>
          )
        }
      />

      {page.loading ? (
        <GroupSkeleton />
      ) : page.groups.length === 0 ? (
        <NoGroup onCreate={create.openForm} />
      ) : (
        <div className={`grid gap-6 ${isLeader ? "lg:grid-cols-[minmax(0,1fr)_22rem]" : ""}`}>
          <div className="min-w-0 space-y-6">
            {page.groups.map((group) => (
              <GroupCard
                key={group.id}
                group={group}
                roleLabel={page.getRoleLabel(group)}
                onView={() => page.handleViewGroup(group.id)}
                onLeave={() => page.handleLeaveGroup(group.id)}
              />
            ))}
          </div>
          {isLeader && (
            <aside className="min-w-0 lg:sticky lg:top-24 lg:self-start">
              <GroupRequests page={page} />
            </aside>
          )}
        </div>
      )}

      <CreateGroupModal create={create} />
    </div>
  );
}
