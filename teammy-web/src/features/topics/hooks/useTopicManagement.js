import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "@/shared/hooks/useTranslation";
import { topicApi } from "@/features/topics/api/topicApi";
import { groupApi } from "@/features/groups/api/groupApi";
import { toList } from "@/shared/utils/collection";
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
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [filters, setFilters] = useState({ status: ALL_STATUS, search: "" });
  const [topics, setTopics] = useState([]);
  const [loading, setLoading] = useState(false);
  const [isDetailOpen, setIsDetailOpen] = useState(false);
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [currentTopic, setCurrentTopic] = useState(null);
  const [currentTopicId, setCurrentTopicId] = useState(null);

  const fetchTopics = async () => {
    setLoading(true);
    try {
      const list = toList((await topicApi.list()).data);
      const groupRes = await groupApi.list();
      const groupList = Array.isArray(groupRes?.data) ? groupRes.data : [];
      setTopics(list.map((topic, idx) => toTopicRow(topic, idx, groupList)));
    } catch {
      notify.error(t("failedLoadTopics") || "Failed to load topics");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchTopics();
    // Chỉ tải lần đầu.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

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
        t("cannotDeleteTopic") || "Cannot Delete Topic",
        t("topicAlreadyAssigned") || `This topic has been assigned to group "${record.groupName}" and cannot be deleted.`,
      );
      return;
    }
    const ok = await confirm({
      title: t("confirmDelete") || "Delete Topic",
      content: `${t("confirmDeleteTopic") || "Are you sure you want to delete"} "${record.topicName}"?`,
      okText: t("delete") || "Delete",
      cancelText: t("cancel") || "Cancel",
      danger: true,
    });
    if (!ok) return;
    try {
      await topicApi.remove(record.key);
      notify.success(t("topicDeleted") || "Topic deleted successfully");
      fetchTopics();
    } catch {
      notify.error(t("failedDeleteTopic") || "Failed to delete topic");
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
