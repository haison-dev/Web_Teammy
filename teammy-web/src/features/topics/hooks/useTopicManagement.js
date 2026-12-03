import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { topicApi } from "@/features/topics/api/topicApi";
import { topicKeys, topicQueries } from "@/features/topics/api/topicQueries";
import { groupQueries } from "@/features/groups/api/groupQueries";
import { useQueryError } from "@/shared/hooks/useQueryError";
import { notify, confirm } from "@/shared/feedback/feedbackStore";

export const ALL_STATUS = "All Status";

/** Chuyển đề tài sang hàng hiển thị, gắn nhóm đã nhận đề tài (nếu có). */
const toTopicRow = (topic, idx, groupList) => {
  const assignedGroup = groupList.find((g) => g.topic?.topicId === topic.topicId);
  return {
    key: topic.topicId || idx,
    topicName: topic.title || "",
    description: topic.description || "",
    mentorName: (topic.mentors?.length ? topic.mentors.map((m) => m.mentorName).join(", ") : "") || topic.createdByName || "",
    majorName: topic.majorName || "",
    createdAt: topic.createdAt ? topic.createdAt.slice(0, 10) : "",
    status: (topic.status || "open").toLowerCase(),
    groupName: assignedGroup?.name || topic.pendingGroupName || "",
    // Đề tài đã có nhóm hoặc đã đóng thì không xóa được.
    hasGroup: !!assignedGroup || String(topic.status || "").toLowerCase() === "closed",
    raw: topic,
  };
};

/**
 * Quản lý đề tài (moderator): danh sách kèm nhóm đã nhận, lọc trạng thái, tìm theo tên/mentor/chuyên ngành,
 * xem chi tiết, thêm/sửa (dùng useTopicForm), xóa đề tài chưa có nhóm, chuyển tới trang import.
 */
export const useTopicManagement = () => {
  const navigate = useNavigate();
  const [filters, setFilters] = useState({ status: ALL_STATUS, search: "" });
  const queryClient = useQueryClient();
  const [isDetailOpen, setIsDetailOpen] = useState(false);
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [currentTopic, setCurrentTopic] = useState(null);
  const [currentTopicId, setCurrentTopicId] = useState(null);

  // Đề tài và danh sách nhóm (để biết nhóm đã nhận đề tài) tải song song, dùng chung bộ đệm với trang khác.
  const topicsQuery = useQuery(topicQueries.list());
  const groupsQuery = useQuery(groupQueries.list());
  useQueryError(topicsQuery.error || groupsQuery.error, () => notify.error("Không thể tải chủ đề"));
  const loading = topicsQuery.isLoading || groupsQuery.isLoading;
  const topics = useMemo(
    () => (topicsQuery.data ?? []).map((topic, idx) => toTopicRow(topic, idx, groupsQuery.data ?? [])),
    [topicsQuery.data, groupsQuery.data],
  );
  const fetchTopics = () => queryClient.invalidateQueries({ queryKey: topicKeys.all() });

  const filteredTopics = useMemo(() => {
    const s = filters.search.toLowerCase().trim();
    return topics.filter(
      (item) =>
        (item.topicName.toLowerCase().includes(s) || item.mentorName.toLowerCase().includes(s) || item.majorName.toLowerCase().includes(s)) &&
        (filters.status === ALL_STATUS || (item.status || "available") === filters.status),
    );
  }, [topics, filters]);

  const remove = async (record) => {
    if (record.hasGroup) {
      notify.info(
        "Không thể xóa chủ đề",
        `Chủ đề đã được gán cho nhóm "${record.groupName}" nên không thể xóa.`,
      );
      return;
    }
    const ok = await confirm({
      title: "Xác nhận xóa",
      content: `${"Bạn có chắc chắn muốn xóa"} "${record.topicName}"?`,
      okText: "Xóa",
      cancelText: "Hủy",
      danger: true,
    });
    if (!ok) return;
    try {
      await topicApi.remove(record.key);
      notify.success("Xóa chủ đề thành công");
      fetchTopics();
    } catch {
      notify.error("Không thể xóa chủ đề");
    }
  };

  return {
    loading,
    topics: filteredTopics,
    filters,
    setFilter: (name, value) => setFilters((prev) => ({ ...prev, [name]: value })),
    refetch: fetchTopics,
    currentTopic,
    currentTopicId,
    isDetailOpen,
    openDetail: (record) => {
      setCurrentTopic(record.raw);
      setCurrentTopicId(record.key);
      setIsDetailOpen(true);
    },
    closeDetail: () => setIsDetailOpen(false),
    isCreateOpen,
    openCreate: () => setIsCreateOpen(true),
    closeCreate: () => setIsCreateOpen(false),
    isEditOpen,
    openEdit: (record) => {
      setCurrentTopic(record.raw);
      setIsEditOpen(true);
    },
    closeEdit: () => setIsEditOpen(false),
    remove,
    goToImport: () => navigate("/moderator/import-topics"),
  };
};
