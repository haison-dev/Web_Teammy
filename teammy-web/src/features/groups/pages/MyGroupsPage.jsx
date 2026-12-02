import { Link, useNavigate } from "react-router-dom";
import { BookOpen, Megaphone, Plus, Users } from "lucide-react";
import { useMyGroupsPage } from "@/features/groups/hooks/useMyGroupsPage";
import { useCreateGroup } from "@/features/groups/hooks/useCreateGroup";
import CreateGroupModal from "@/features/groups/components/CreateGroupModal";
import GroupCard from "@/features/groups/components/GroupCard";
import GroupRequests from "@/features/groups/components/GroupRequests";

// Trang Nhóm của tôi: danh sách nhóm (thẻ), cột phải cho trưởng nhóm (đơn ứng tuyển, lời mời), tạo nhóm khi chưa có nhóm.
// Logic: useMyGroupsPage, useCreateGroup.

function GroupSkeleton() {
  return (
    <div className="space-y-4 rounded-3xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900" aria-busy="true">
      <div className="flex gap-4">
        <span className="h-14 w-14 animate-pulse rounded-2xl bg-slate-200 dark:bg-slate-800" />
        <div className="flex-1 space-y-2 pt-1">
          <span className="block h-4 w-48 animate-pulse rounded-full bg-slate-200 dark:bg-slate-800" />
          <span className="block h-3 w-32 animate-pulse rounded-full bg-slate-200 dark:bg-slate-800" />
        </div>
      </div>
      <span className="block h-16 animate-pulse rounded-2xl bg-slate-100 dark:bg-slate-800" />
    </div>
  );
}

/** Chưa có nhóm: ba lối đi tiếp. */
function NoGroup({ onCreate }) {
  const options = [
    {
      icon: <Plus size={20} />,
      title: "Tạo nhóm mới",
      text: "Bạn làm trưởng nhóm, tự tuyển thành viên và chọn đề tài.",
      action: (
        <button type="button" onClick={onCreate} className="btn-primary px-4 py-2 text-sm">
          Tạo nhóm
        </button>
      ),
      tone: "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300",
    },
    {
      icon: <Megaphone size={20} />,
      title: "Tìm nhóm trên diễn đàn",
      text: "Ứng tuyển vào nhóm đang tuyển, hoặc đăng bài giới thiệu để nhóm mời bạn.",
      action: (
        <Link to="/forum" className="btn-outline px-4 py-2 text-sm">
          Đến diễn đàn
        </Link>
      ),
      tone: "bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300",
    },
    {
      icon: <BookOpen size={20} />,
      title: "Xem trước đề tài",
      text: "Tham khảo các đề tài của học kỳ để chọn nhóm có định hướng phù hợp.",
      action: (
        <Link to="/discover" className="btn-outline px-4 py-2 text-sm">
          Xem đề tài
        </Link>
      ),
      tone: "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300",
    },
  ];

  return (
    <div className="grid gap-4 md:grid-cols-3">
      {options.map((o) => (
        <div key={o.title} className="flex flex-col rounded-3xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
          <span className={`flex h-11 w-11 items-center justify-center rounded-2xl ${o.tone}`}>{o.icon}</span>
          <h2 className="mt-4 font-semibold text-slate-900 dark:text-slate-100">{o.title}</h2>
          <p className="mt-1.5 flex-1 text-sm leading-6 text-slate-600 dark:text-slate-400">{o.text}</p>
          <div className="mt-5">{o.action}</div>
        </div>
      ))}
    </div>
  );
}

export default function MyGroupsPage() {
  const navigate = useNavigate();
  const page = useMyGroupsPage();
  // Tạo xong thì mở trang nhóm vừa tạo; không lấy được mã nhóm thì tải lại danh sách.
  const create = useCreateGroup({ onCreated: (groupId) => (groupId ? navigate(`/my-group/${groupId}`) : page.reload()) });
  const hasGroup = page.groups.some((g) => g.status !== "closed");
  const isLeader = page.groups.some((g) => g.isLeader);

  return (
    <>
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="flex items-center gap-3 font-display text-2xl font-extrabold text-slate-900 dark:text-slate-100">
            <span className="icon-tile h-10 w-10 bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300">
              <Users size={20} />
            </span>
            Nhóm của tôi
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            {page.loading
              ? "Đang tải nhóm của bạn..."
              : hasGroup
                ? "Theo dõi thành viên, đề tài và tiến độ của nhóm."
                : "Bạn chưa có nhóm. Chọn một cách để bắt đầu."}
          </p>
        </div>
        {!page.loading && !hasGroup && (
          <button
            type="button"
            onClick={create.openForm}
            className="btn-primary flex items-center gap-2 px-5 py-2.5 text-sm"
          >
            <Plus size={16} />
            Tạo nhóm
          </button>
        )}
      </div>

      {page.loading ? (
        <GroupSkeleton />
      ) : page.groups.length === 0 ? (
        <NoGroup onCreate={create.openForm} />
      ) : (
        <div className={`grid gap-6 ${isLeader ? "xl:grid-cols-[minmax(0,1fr)_24rem]" : ""}`}>
          <div className="min-w-0 space-y-4">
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
            <aside className="min-w-0">
              <div className="xl:sticky xl:top-32">
                <GroupRequests page={page} />
              </div>
            </aside>
          )}
        </div>
      )}

      <CreateGroupModal create={create} />
    </>
  );
}
