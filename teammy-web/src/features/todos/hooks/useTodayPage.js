import { useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { todoKeys, todoQueries } from "@/features/todos/api/todoQueries";
import { groupKeys, groupQueries } from "@/features/groups/api/groupQueries";
import { invitationApi } from "@/features/invitations/api/invitationApi";
import { useInvitationStore } from "@/features/invitations/store/invitationStore";
import { useAuthStore } from "@/features/auth/store/authStore";
import { getGroupJourney } from "@/features/groups/utils/groupJourney";
import { notify } from "@/shared/feedback/feedbackStore";
import { notifyError } from "@/shared/utils/notifyError";

const EMPTY = [];

// Nhóm việc theo mức ưu tiên backend trả về, giữ nguyên thứ tự trong từng nhóm.
const SECTIONS = [
  { key: "high", title: "Cần làm ngay" },
  { key: "normal", title: "Tiếp theo" },
  { key: "low", title: "Để bạn biết" },
];

/** Rút gọn một nhóm của /groups/my thành dữ liệu thẻ "Nhóm của bạn". */
const toGroupSummary = (g) => {
  const members = g.currentMembers ?? g.members?.length ?? 0;
  const hasTopic = Boolean(g.topic?.topicId);
  const hasMentor = Boolean(g.mentor);
  return {
    id: g.id,
    name: g.name,
    status: String(g.status || "").toLowerCase(),
    isLeader: String(g.role || "").toLowerCase() === "leader",
    members,
    maxMembers: g.maxMembers || 0,
    topicTitle: g.topic?.title || "",
    mentorName: g.mentor?.displayName || "",
    people: [g.leader, ...(g.members || [])].filter(Boolean),
    journey: getGroupJourney({ status: g.status, members, maxMembers: g.maxMembers, hasTopic, hasMentor }),
  };
};

/**
 * Trang "Việc cần làm" (sinh viên): danh sách việc từ GET /todos chia theo mức ưu tiên, thẻ nhóm hiện tại,
 * chấp nhận / từ chối lời mời vào nhóm ngay trên trang.
 */
export const useTodayPage = () => {
  const userInfo = useAuthStore((s) => s.userInfo);
  const removeInvitation = useInvitationStore((s) => s.removeInvitation);
  const [busyId, setBusyId] = useState(null);

  const queryClient = useQueryClient();
  const todosQuery = useQuery(todoQueries.list());
  const groupsQuery = useQuery(groupQueries.mine());
  const myGroups = groupsQuery.data ?? EMPTY;
  // Nhận/từ chối lời mời đổi cả việc cần làm lẫn nhóm của mình (và membership dùng ở trang khác).
  const reload = () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: todoKeys.all() }),
      queryClient.invalidateQueries({ queryKey: groupKeys.lists() }),
    ]);

  const todos = todosQuery.data ?? EMPTY;
  const sections = useMemo(
    () => SECTIONS.map((s) => ({ ...s, items: todos.filter((t) => (t.priority || "normal") === s.key) })).filter((s) => s.items.length > 0),
    [todos],
  );

  const group = useMemo(() => {
    // role là trạng thái thành viên (leader | member | pending...); chỉ lấy nhóm mình thật sự đang ở.
    const list = myGroups.filter(
      (g) => ["leader", "member"].includes(String(g.role || "").toLowerCase()) && String(g.status || "").toLowerCase() !== "closed",
    );
    return list.length ? toGroupSummary(list[0]) : null;
  }, [myGroups]);

  const respondInvitation = async (todo, accept) => {
    if (!todo.refId || busyId) return;
    setBusyId(todo.refId);
    try {
      await (accept ? invitationApi.accept(todo.refId) : invitationApi.decline(todo.refId));
      removeInvitation(todo.refId);
      notify.success(accept ? `Bạn đã vào nhóm ${todo.groupName || ""}`.trim() : "Đã từ chối lời mời");
      await reload();
    } catch (error) {
      notifyError(error, accept ? "Không chấp nhận được lời mời." : "Không từ chối được lời mời.");
    } finally {
      setBusyId(null);
    }
  };

  const highCount = todos.filter((t) => t.priority === "high").length;

  return {
    firstName: (userInfo?.displayName || "").trim().split(/\s+/).pop() || "bạn",
    loading: todosQuery.isLoading,
    failed: Boolean(todosQuery.error),
    total: todos.length,
    highCount,
    sections,
    group,
    groupLoading: groupsQuery.isLoading,
    busyId,
    acceptInvitation: (todo) => respondInvitation(todo, true),
    declineInvitation: (todo) => respondInvitation(todo, false),
    reload,
  };
};
