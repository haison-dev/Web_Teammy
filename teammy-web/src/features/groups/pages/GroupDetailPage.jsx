import { useState } from "react";
import { useAuthStore } from "@/features/auth/store/authStore";
import { useGroupDetailPage } from "@/features/groups/hooks/useGroupDetailPage";
import GroupHeader from "@/features/groups/components/detail/GroupHeader";
import GroupChecklist from "@/features/groups/components/detail/GroupChecklist";
import { MembersTab, MentorInvitationsTab, OverviewTab } from "@/features/groups/components/detail/GroupTabs";
import { CloseGroupModal, EditGroupModal, InviteMemberModal } from "@/features/groups/components/detail/GroupModals";

// Trang chi tiết nhóm (/my-group/:id), cũng là trang mở ra ngay sau khi tạo nhóm.
// Đầu trang + các bước tiếp theo (trưởng nhóm, nhóm chưa kích hoạt) + tab Tổng quan / Thành viên / Lời mời mentor.
// Bảng công việc nằm ở trang Không gian làm việc riêng. Logic: useGroupDetailPage.

const TAB_LABELS = { overview: "Tổng quan", members: "Thành viên", invitations: "Lời mời mentor" };

function DetailSkeleton() {
  return (
    <div className="space-y-4" aria-busy="true">
      <div className="h-40 animate-pulse rounded-3xl bg-slate-200 dark:bg-slate-800" />
      <div className="h-64 animate-pulse rounded-3xl bg-slate-100 dark:bg-slate-900" />
    </div>
  );
}

export default function GroupDetailPage() {
  const page = useGroupDetailPage();
  const userInfo = useAuthStore((state) => state.userInfo);
  const [inviteOpen, setInviteOpen] = useState(false);
  const { group } = page;

  if (!group) return page.loading ? <DetailSkeleton /> : <p className="py-20 text-center text-slate-500">Không tìm thấy nhóm.</p>;

  const members = page.detail.groupMembers;
  const memberCount = members.length || 1;
  const status = String(group.status).toLowerCase();
  const canInvite = group.canEdit && !page.isReadOnly && memberCount < group.maxMembers && !page.isInviteLockedBySemesterStart;
  const showChecklist = group.canEdit && !page.isReadOnly && status !== "active";
  // Chỉ các tab đã có giao diện; tab đã lưu từ trước mà không có ở đây thì về Tổng quan.
  const tabs = page.tabs.filter((t) => TAB_LABELS[t]);
  const activeTab = tabs.includes(page.activeTab) ? page.activeTab : "overview";

  return (
    <div className="space-y-6">
      <GroupHeader page={page} memberCount={memberCount} canInvite={canInvite} onInvite={() => setInviteOpen(true)} />

      {showChecklist && <GroupChecklist page={page} memberCount={memberCount} onInvite={() => setInviteOpen(true)} />}

      {/* Tab */}
      <div className="flex gap-1 border-b border-slate-200 dark:border-slate-800">
        {tabs.map((tab) => {
          const active = tab === activeTab;
          const count = tab === "members" ? members.length : tab === "invitations" ? page.pendingInvitations.length : 0;
          return (
            <button
              key={tab}
              type="button"
              onClick={() => page.setActiveTab(tab)}
              className={`relative px-4 pb-3 text-[15px] font-semibold transition-colors ${
                active ? "text-slate-900 dark:text-white" : "text-slate-400 hover:text-slate-700 dark:text-slate-500 dark:hover:text-slate-300"
              }`}
            >
              {TAB_LABELS[tab]}
              {count > 0 && <span className="ml-1.5 text-sm font-normal text-slate-400">{count}</span>}
              {active && <span className="absolute inset-x-2 -bottom-px h-0.5 bg-slate-900 dark:bg-white" />}
            </button>
          );
        })}
      </div>

      {activeTab === "overview" && <OverviewTab page={page} members={members} />}
      {activeTab === "members" && <MembersTab page={page} members={members} currentEmail={(userInfo?.email || "").toLowerCase()} />}
      {activeTab === "invitations" && <MentorInvitationsTab page={page} />}

      <InviteMemberModal
        open={inviteOpen}
        groupId={group.id}
        onClose={() => setInviteOpen(false)}
        onInvited={() => page.detail.fetchGroupDetail({ force: true })}
      />
      <EditGroupModal edit={page.edit} />
      <CloseGroupModal page={page} />
    </div>
  );
}
