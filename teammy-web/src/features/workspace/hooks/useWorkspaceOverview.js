import { useMemo, useState } from "react";
import dayjs from "dayjs";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { workspaceKeys, workspaceQueries } from "@/features/workspace/api/workspaceQueries";
import { useWorkspaceRealtime } from "@/features/workspace/hooks/useWorkspaceRealtime";

const DONE_TITLE = /done|hoàn thành|xong|complete/i;

/** Cột "đã xong": cờ isDone của cột, hoặc tên cột mang nghĩa hoàn thành. */
export const isDoneColumn = (meta) => Boolean(meta?.isDone) || DONE_TITLE.test(meta?.title || "");

export function useWorkspaceReadSummary(board) {
  return useMemo(() => {
    const today = dayjs().startOf("day");
    const tasks = Object.entries(board.columns ?? {}).flatMap(([columnId, items]) =>
      items.map((task) => ({ ...task, done: isDoneColumn(board.columnMeta?.[columnId]) })),
    );
    const done = tasks.filter((task) => task.done).length;
    const dated = tasks.filter((task) => !task.done && task.dueDate && dayjs(task.dueDate).isValid());
    dated.sort((a, b) => dayjs(a.dueDate).valueOf() - dayjs(b.dueDate).valueOf());
    return {
      total: tasks.length,
      done,
      progress: tasks.length ? Math.round((done / tasks.length) * 100) : 0,
      overdue: dated.filter((task) => dayjs(task.dueDate).isBefore(today)).length,
      nextTasks: dated.slice(0, 5).map((task) => ({
        task,
        dueLabel: dayjs(task.dueDate).format("DD/MM/YYYY"),
        overdue: dayjs(task.dueDate).isBefore(today),
      })),
    };
  }, [board.columns, board.columnMeta]);
}

const personId = (p) => String(p?.id || p?.userId || p?.memberId || "");

/**
 * Tổng quan workspace cho sinh viên: lộ trình 5 bước (tự đánh dấu theo dữ liệu thật), việc của tôi và số liệu nhanh.
 *
 * Các bước: 1. Liệt kê hạng mục (backlog) → 2. Chia giai đoạn (cột mốc, trưởng nhóm làm) → 3. Đưa việc lên bảng và giao người
 * → 4. Cập nhật tiến độ (có việc hoàn thành) → 5. Theo dõi, báo cáo. Bước hiện tại là bước đầu tiên chưa xong.
 * Mỗi bước có `action` là tab cần mở (hoặc "create" để mở hộp tạo công việc).
 */
export const useWorkspaceOverview = ({ page }) => {
  const { groupId, board, currentUserId, canManageStructure, isReadOnly } = page;
  const [isRoadmapExpanded, setRoadmapExpanded] = useState(false);
  const queryClient = useQueryClient();
  // Dùng chung bộ đệm backlog/cột mốc với các tab Backlog và Cột mốc.
  const enabled = Boolean(groupId) && !isReadOnly;
  const backlogQuery = useQuery({ ...workspaceQueries.backlog(groupId), enabled });
  const milestonesQuery = useQuery({ ...workspaceQueries.milestones(groupId), enabled });
  const backlogItems = backlogQuery.data ?? [];
  const milestones = milestonesQuery.data ?? [];
  // Xong (hoặc lỗi) cả hai lần tải đầu; nhóm chỉ xem thì không tải.
  const loaded = isReadOnly || (!backlogQuery.isLoading && !milestonesQuery.isLoading);

  // Người khác thêm backlog hoặc cột mốc thì lộ trình tự cập nhật.
  useWorkspaceRealtime(
    groupId,
    ["backlog", "milestone"],
    () => {
      queryClient.invalidateQueries({ queryKey: workspaceKeys.backlog(groupId) });
      queryClient.invalidateQueries({ queryKey: workspaceKeys.milestones(groupId) });
    },
    { enabled: !isReadOnly },
  );

  const stats = useMemo(() => {
    const today = dayjs().startOf("day");
    const tasks = Object.entries(board.columns || {}).flatMap(([colId, list]) =>
      (list || []).map((task) => ({ ...task, done: isDoneColumn(board.columnMeta?.[colId]), columnTitle: board.columnMeta?.[colId]?.title || "" })),
    );
    const open = tasks.filter((t) => !t.done);
    const isOverdue = (t) => t.dueDate && dayjs(t.dueDate).isBefore(today);
    const mine = open
      .filter((t) => (t.assignees || []).some((a) => personId(a) === String(currentUserId)))
      .sort((a, b) => (a.dueDate ? dayjs(a.dueDate).valueOf() : Infinity) - (b.dueDate ? dayjs(b.dueDate).valueOf() : Infinity));
    return {
      total: tasks.length,
      done: tasks.length - open.length,
      percent: tasks.length ? Math.round(((tasks.length - open.length) / tasks.length) * 100) : 0,
      overdue: open.filter(isOverdue).length,
      unassigned: open.filter((t) => !(t.assignees || []).length).length,
      assigned: tasks.filter((t) => (t.assignees || []).length).length,
      myTasks: mine,
      isOverdue,
    };
  }, [board.columns, board.columnMeta, currentUserId]);

  const activeBacklog = backlogItems.filter((item) => String(item.status || "").toLowerCase() !== "archived");

  const steps = [
    {
      key: "backlog",
      label: "Liệt kê hạng mục",
      title: "Liệt kê mọi hạng mục cần làm vào Backlog",
      text: "Ghi các chức năng, tài liệu, việc nghiên cứu của đồ án thành từng hạng mục. Chưa cần phân công, chỉ cần đủ ý.",
      done: activeBacklog.length > 0,
      status: activeBacklog.length ? `${activeBacklog.length} hạng mục` : "Chưa có hạng mục nào",
      action: { tab: "backlog", label: "Mở Backlog" },
    },
    {
      key: "milestones",
      label: "Chia giai đoạn",
      title: "Chia đồ án thành các cột mốc",
      text: canManageStructure
        ? "Tạo cột mốc cho từng giai đoạn (phân tích, thiết kế, lập trình, kiểm thử...) có hạn chót, rồi gán hạng mục backlog vào."
        : "Trưởng nhóm tạo cột mốc cho từng giai đoạn. Bạn có thể xem cột mốc để biết hạn chót của nhóm.",
      done: milestones.length > 0,
      status: milestones.length ? `${milestones.length} cột mốc` : canManageStructure ? "Chưa có cột mốc" : "Chờ trưởng nhóm tạo cột mốc",
      action: { tab: "milestones", label: canManageStructure ? "Tạo cột mốc" : "Xem cột mốc" },
    },
    {
      key: "plan",
      label: "Giao việc",
      title: "Đưa việc lên bảng và giao người thực hiện",
      text: "Trong Backlog, bấm \"Đưa vào bảng\" cho hạng mục sắp làm, hoặc tạo công việc mới. Mở công việc để chọn người thực hiện và hạn.",
      done: stats.assigned > 0,
      status: stats.total ? `${stats.assigned}/${stats.total} công việc đã có người làm` : "Bảng chưa có công việc",
      action: stats.total ? { tab: "board", label: "Giao việc trên bảng" } : { tab: "create", label: "Tạo công việc đầu tiên" },
    },
    {
      key: "progress",
      label: "Cập nhật tiến độ",
      title: "Kéo thẻ sang cột kế tiếp khi làm xong",
      text: "Mỗi khi bắt đầu hoặc hoàn thành việc, kéo thẻ sang cột tương ứng. Cả nhóm và mentor thấy ngay (cập nhật theo thời gian thực).",
      done: stats.done > 0,
      status: stats.total ? `${stats.done}/${stats.total} công việc đã xong` : "Chưa có công việc",
      action: { tab: "board", label: "Mở Bảng" },
    },
    {
      key: "report",
      label: "Theo dõi",
      title: "Theo dõi tiến độ và báo cáo",
      text: "Xem dòng thời gian của các cột mốc, báo cáo đóng góp của từng thành viên và nhật ký hoạt động của nhóm.",
      done: false,
      status: stats.overdue ? `${stats.overdue} công việc quá hạn` : "Mở khi cần báo cáo",
      action: { tab: "report", label: "Xem báo cáo" },
    },
  ];
  const firstOpen = steps.findIndex((s) => !s.done);
  const currentIndex = firstOpen === -1 ? steps.length - 1 : firstOpen;

  return {
    loaded,
    isRoadmapExpanded,
    toggleRoadmap: () => setRoadmapExpanded((expanded) => !expanded),
    steps,
    currentIndex,
    currentStep: steps[currentIndex],
    stats,
  };
};
