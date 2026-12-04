import { useEffect, useMemo, useState } from "react";
import { useLocation, useParams } from "react-router-dom";
import { PointerSensor, useSensor, useSensors } from "@dnd-kit/core";
import { useQuery } from "@tanstack/react-query";
import { groupQueries } from "@/features/groups/api/groupQueries";
import { useGroupDetail } from "@/features/groups/hooks/useGroupDetail";
import { isGroupClosedStatus } from "@/features/groups/utils/groupStatusUtils";
import { useAuthStore } from "@/features/auth/store/authStore";
import { useKanbanBoard } from "@/features/workspace/hooks/useKanbanBoard";
import { useTaskListView } from "@/features/workspace/hooks/useTaskListView";
import { useColumnForm } from "@/features/workspace/hooks/useColumnForm";
import { normalizeTitle } from "@/features/workspace/utils/taskListUtils";

const LAST_GROUP_KEY = "last_group_id";
const LAST_TAB_KEY = "workspace_tab";

/** Các tab của workspace; tab lạ trong URL hoặc localStorage thì về Tổng quan. */
export const WORKSPACE_TABS = ["overview", "backlog", "milestones", "board", "list", "timeline", "report", "performance", "activity"];

const readLastTab = () => {
  try {
    return localStorage.getItem(LAST_TAB_KEY) || "";
  } catch {
    return "";
  }
};

const readLastGroup = () => {
  try {
    return localStorage.getItem(LAST_GROUP_KEY) || "";
  } catch {
    return "";
  }
};
const saveLastGroup = (groupId) => {
  try {
    localStorage.setItem(LAST_GROUP_KEY, groupId);
  } catch {
    // Không lưu được thì lần sau chọn lại nhóm mặc định.
  }
};

/**
 * Trang workspace của sinh viên: chọn nhóm (từ URL ?groupId=, route, nhóm mở gần nhất, hoặc nhóm đầu tiên của tôi),
 * bảng kanban (useKanbanBoard), dạng danh sách (useTaskListView), thêm cột, tạo nhanh task ở cột đầu.
 * sensors truyền cho DndContext của @dnd-kit (kéo thả sau khi di chuyển 8px).
 */
export const useWorkspacePage = () => {
  const { id: routeGroupId } = useParams();
  const location = useLocation();
  const searchParams = new URLSearchParams(location.search);
  const [groupId, setGroupId] = useState(searchParams.get("groupId") || routeGroupId || readLastGroup());
  const [boardView, setBoardView] = useState(searchParams.get("view") === "list" ? "list" : "kanban");
  // Tab mở đầu: ?tab= trong URL, ?view=list, tab mở lần trước; lần đầu vào là Tổng quan để biết bắt đầu từ đâu.
  const [activeTab, setActiveTabState] = useState(() => {
    const initial = searchParams.get("tab") || (searchParams.get("view") === "list" ? "list" : "") || readLastTab();
    return WORKSPACE_TABS.includes(initial) ? initial : "overview";
  });
  const setActiveTab = (tab) => {
    setActiveTabState(tab);
    try {
      localStorage.setItem(LAST_TAB_KEY, tab);
    } catch {
      // Không lưu được thì lần sau mở Tổng quan.
    }
  };
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 8 } }));

  const userInfo = useAuthStore((state) => state.userInfo);
  // Thông tin nhóm để biết vai trò (trưởng nhóm hay thành viên) và trạng thái (đã đóng thì chỉ xem).
  const { group } = useGroupDetail({ groupId, userInfo });
  const isReadOnly = isGroupClosedStatus(group?.status);
  const isLeader = Boolean(group?.canEdit);

  const board = useKanbanBoard(groupId, { groupStatus: group?.status });
  const listView = useTaskListView({ groupId, enabled: boardView === "list", board });
  const columnForm = useColumnForm({
    createColumn: board.createColumn,
    columnCount: Object.keys(board.columnMeta || {}).length,
    existingNames: Object.values(board.columnMeta || {}).map((meta) => meta?.title),
  });

  // Chưa có nhóm: lấy nhóm đầu tiên của tôi (bộ đệm dùng chung với trang Nhóm của tôi).
  const firstMine = useQuery({ ...groupQueries.mine(), enabled: !groupId }).data?.[0];
  useEffect(() => {
    if (groupId) {
      saveLastGroup(groupId);
      return;
    }
    const fallback = firstMine?.id || firstMine?._id || "";
    if (!fallback) return;
    setGroupId(fallback);
    saveLastGroup(fallback);
  }, [groupId, firstMine]);

  const sortedColumns = useMemo(
    () => Object.entries(board.columnMeta || {}).sort((a, b) => (a[1]?.position || 0) - (b[1]?.position || 0)),
    [board.columnMeta],
  );
  const firstColumnId = sortedColumns[0]?.[0] || Object.keys(board.columnMeta || {})[0] || null;

  const recentActivity = useMemo(
    () =>
      Object.values(board.filteredColumns || {})
        .flat()
        .sort((a, b) => new Date(b.updatedAt || b.createdAt || 0) - new Date(a.updatedAt || a.createdAt || 0))
        .slice(0, 4),
    [board.filteredColumns],
  );

  /** Task phẳng kèm tên cột, dùng cho các tab tổng quan/timeline. */
  const flattenedTasks = useMemo(
    () =>
      Object.entries(board.filteredColumns || {}).flatMap(([colId, list]) =>
        (list || []).map((task) => ({ ...task, columnId: colId, columnTitle: board.columnMeta?.[colId]?.title || colId })),
      ),
    [board.filteredColumns, board.columnMeta],
  );

  const quickCreateTask = () => {
    if (!firstColumnId) return;
    board.createTask({
      columnId: firstColumnId,
      title: "Công việc mới",
      description: "",
      priority: "medium",
      status: normalizeTitle(board.columnMeta?.[firstColumnId]?.title || "todo"),
      dueDate: null,
    });
  };

  /** Đổi giữa kanban và danh sách; ghi lại vào URL (?view=list) để giữ khi tải lại trang. */
  const switchView = (view) => {
    setBoardView(view);
    try {
      const url = new URL(window.location.href);
      url.searchParams.set("view", view);
      window.history.replaceState({}, "", url.toString());
    } catch {
      // Không ghi được URL thì chỉ mất việc ghi nhớ chế độ xem.
    }
  };

  const resetFilters = () => {
    board.setSearch("");
    board.setFilterPriority("All");
    board.setFilterStatus("All");
  };

  const mentor =
    board.groupMembers?.find(
      (member) => (member.role || "").toLowerCase().includes("mentor") || (member.position || "").toLowerCase().includes("mentor"),
    ) || null;

  return {
    groupId,
    group,
    groupStatus: group?.status || "",
    /** Nhóm đã đóng: không sửa được gì. */
    isReadOnly,
    isLeader,
    /** Chỉ trưởng nhóm được thêm, đổi tên, dời, xóa cột và quản lý cột mốc (backend trả 403 nếu không phải). */
    canManageStructure: isLeader && !isReadOnly,
    /** Thành viên được tạo và sửa công việc, backlog. */
    canEditWork: !isReadOnly,
    currentUserId: userInfo?.userId,
    // Quay lại trang nhóm đang mở không gian làm việc.
    groupPath: groupId ? `/my-group/${groupId}` : "/my-group",
    activeTab,
    setActiveTab,
    boardView,
    switchView,
    sensors,
    board,
    listView,
    columnForm,
    sortedColumns,
    firstColumnId,
    flattenedTasks,
    recentActivity,
    mentor,
    hasData: Boolean(board.filteredColumns && Object.keys(board.filteredColumns).length > 0),
    quickCreateTask,
    resetFilters,
  };
};
