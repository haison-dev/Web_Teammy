import { useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { groupQueries } from "@/features/groups/api/groupQueries";
import { useKanbanBoard } from "@/features/workspace/hooks/useKanbanBoard";
import ReadOnlyWorkspace from "@/features/workspace/components/ReadOnlyWorkspace";
import TimelineTab from "@/features/workspace/components/TimelineTab";
import MemberPerformancePanel from "@/features/workspace/components/MemberPerformancePanel";
import ActivityTab from "@/features/workspace/components/ActivityTab";
import GroupMembersPanel from "@/features/groups/components/GroupMembersPanel";
import GroupDeliverablesPanel from "@/features/deliverables/components/GroupDeliverablesPanel";
import RequestsPanel from "@/features/requests/components/RequestsPanel";
import PageHeader from "@/shared/components/ui/PageHeader";
import { getErrorMessage } from "@/shared/api/apiError";
import { GUIDES } from "@/shared/constants/guides";

const TABS = [
  ["workspace", "Công việc"], ["timeline", "Dòng thời gian"], ["performance", "Đánh giá"],
  ["requests", "Yêu cầu"], ["deliverables", "Sản phẩm"], ["members", "Thành viên"], ["activity", "Nhật ký"],
];

function GroupWorkspace({ groupId, group }) {
  // ?tab=members: việc cần làm của moderator dẫn thẳng tới tab cần xử lý.
  const [params] = useSearchParams();
  const [tab, setTab] = useState(() => (TABS.some(([key]) => key === params.get("tab")) ? params.get("tab") : "workspace"));
  const [workspaceTab, setWorkspaceTab] = useState("kanban");
  const board = useKanbanBoard(tab === "workspace" ? groupId : null, { groupStatus: group.status, includeClosed: true });

  return (
    <>
      <div className="flex flex-wrap gap-2" role="tablist" aria-label="Giám sát nhóm">
        {TABS.map(([key, label]) => (
          <button key={key} type="button" role="tab" aria-selected={tab === key}
            className={tab === key ? "btn-primary" : "btn-outline"} onClick={() => setTab(key)}>{label}</button>
        ))}
      </div>
      {tab === "workspace" && <ReadOnlyWorkspace group={group} groupId={groupId} board={board}
        tab={workspaceTab} onTabChange={setWorkspaceTab} includeClosed />}
      {tab === "timeline" && <TimelineTab page={{ groupId }} />}
      {tab === "performance" && <MemberPerformancePanel groupId={groupId} />}
      {tab === "requests" && <RequestsPanel groupId={groupId} groupDetail={group} />}
      {tab === "deliverables" && <GroupDeliverablesPanel groupId={groupId} />}
      {tab === "members" && <GroupMembersPanel groupId={groupId} group={group} />}
      {tab === "activity" &&<ActivityTab page={{ groupId }} />}
    </>
  );
}

export default function ModeratorGroupWorkspacePage() {
  const { id } = useParams();
  const group = useQuery(groupQueries.detail(id));

  return (
    <div className="space-y-5">
      <PageHeader title={group.data?.name ?? "Không gian làm việc"} description="Chế độ chỉ đọc"
        guide={GUIDES.workspace} actions={<Link className="btn-outline" to="/moderator/group">Danh sách nhóm</Link>} />
      {group.isPending && <p role="status" className="text-sm text-ink-soft">Đang tải nhóm…</p>}
      {group.error && <p role="alert" className="text-sm text-rose-700 dark:text-rose-300">{getErrorMessage(group.error, "Không tải được nhóm.")}</p>}
      {group.data?.id && <GroupWorkspace key={id} group={group.data} groupId={id} />}
    </div>
  );
}
