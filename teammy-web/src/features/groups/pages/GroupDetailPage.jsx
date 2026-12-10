import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useAuthStore } from "@/features/auth/store/authStore";
import GroupDeliverablesPanel from "@/features/deliverables/components/GroupDeliverablesPanel";
import RequestsPanel from "@/features/requests/components/RequestsPanel";
import { useGroupDetailPage } from "@/features/groups/hooks/useGroupDetailPage";
import GroupHeader from "@/features/groups/components/detail/GroupHeader";
import GroupChecklist from "@/features/groups/components/detail/GroupChecklist";
import { MembersTab, MentorInvitationsTab, OverviewTab } from "@/features/groups/components/detail/GroupTabs";
import { CloseGroupModal, EditGroupModal, InviteMemberModal } from "@/features/groups/components/detail/GroupModals";

// Trang chi tiết nhóm (/my-group/:id), cũng là trang mở ra ngay sau khi tạo nhóm.
// Đầu trang + lộ trình (trưởng nhóm, nhóm chưa kích hoạt) + tab Tổng quan / Thành viên / Lời mời mentor.
// ?invite=1 mở sẵn hộp thoại mời thành viên (từ trang Việc cần làm). Logic: useGroupDetailPage.

const TAB_LABELS = { overview: "Tổng quan", members: "Thành viên", invitations: "Lời mời mentor", requests: "Yêu cầu", deliverables: "Sản phẩm" };

function DetailSkeleton() {
  return (
    <div className="space-y-6" aria-busy="true">
      <div className="flex items-center gap-5">
        <span className="h-16 w-16 animate-pulse rounded-3xl bg-sunken" />
        <span className="h-8 w-64 animate-pulse rounded-full bg-sunken" />
      </div>
      <div className="h-64 animate-pulse rounded-3xl bg-sunken" />
    </div>
  );
}

export default function GroupDetailPage() {
  const page = useGroupDetailPage();
  const userInfo = useAuthStore((state) => state.userInfo);
  const [params, setParams] = useSearchParams();
  const [inviteOpen, setInviteOpen] = useState(false);
  const { group } = page;

  const members = page.detail.groupMembers;
  const memberCount = members.length || 1;
  const status = String(group?.status || "").toLowerCase();
  const canInvite = Boolean(group?.canEdit && !page.isReadOnly && memberCount < group.maxMembers && !page.isInviteLockedBySemesterStart);

  const wantsInvite = params.get("invite") === "1";
  useEffect(() => {
    if (!wantsInvite || !group) return;
    if (canInvite) setInviteOpen(true);
    setParams({}, { replace: true });
  }, [wantsInvite, group, canInvite, setParams]);

  if (!group) return page.loading ? <DetailSkeleton /> : <p className="py-20 text-center text-ink-faint">Không tìm thấy nhóm.</p>;

  const showChecklist = group.canEdit && !page.isReadOnly && status !== "active";
  // Chỉ các tab đã có giao diện; tab đã lưu từ trước mà không có ở đây thì về Tổng quan.
  const tabs = page.tabs.filter((t) => TAB_LABELS[t]);
  const activeTab = tabs.includes(page.activeTab) ? page.activeTab : "overview";

  return (
    <div className="mx-auto space-y-8">
      <GroupHeader page={page} memberCount={memberCount} canInvite={canInvite} onInvite={() => setInviteOpen(true)} />

      {showChecklist && <GroupChecklist page={page} memberCount={memberCount} onInvite={() => setInviteOpen(true)} />}

      <div>
        <div role="tablist" className="mb-5 flex gap-6 overflow-x-auto border-b border-line">
          {tabs.map((tab) => {
            const active = tab === activeTab;
            const count = tab === "members" ? members.length : tab === "invitations" ? page.pendingInvitations.length : 0;
            return (
              <button
                key={tab}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => page.setActiveTab(tab)}
                className={`-mb-px flex items-center gap-2 whitespace-nowrap border-b-2 pb-3 text-[15px] font-semibold transition-colors ${
                  active ? "border-brand-500 text-ink" : "border-transparent text-ink-faint hover:text-ink"
                }`}
              >
                {TAB_LABELS[tab]}
                {count > 0 && (
                  <span className={`rounded-full px-2 text-xs font-bold leading-5 ${active ? "bg-brand-500 text-white" : "bg-sunken text-ink-soft"}`}>{count}</span>
                )}
              </button>
            );
          })}
        </div>

        {activeTab === "overview" && <OverviewTab page={page} members={members} />}
        {activeTab === "members" && <MembersTab page={page} members={members} currentEmail={(userInfo?.email || "").toLowerCase()} />}
        {activeTab === "invitations" && <MentorInvitationsTab page={page} />}
        {activeTab === "deliverables" && <GroupDeliverablesPanel key={group.id} groupId={group.id} />}
        {activeTab === "requests" && (
          <RequestsPanel key={group.id} groupId={group.id} groupDetail={group} canSubmit={!page.isReadOnly} />
        )}
      </div>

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
