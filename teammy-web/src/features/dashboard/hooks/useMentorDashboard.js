import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { groupApi } from "@/features/groups/api/groupApi";
import { feedbackApi } from "@/features/feedback/api/feedbackApi";
import { boardApi } from "@/features/workspace/api/boardApi";
import { projectReportApi } from "@/features/workspace/api/projectReportApi";
import logger from "@/shared/utils/logger";

/** Đếm tổng số phản hồi từ nhiều dạng phân trang khác nhau. */
const extractFeedbackCount = (payload) => {
  if (!payload) return 0;
  const total =
    payload?.totalItems || payload?.total || payload?.totalCount || payload?.page?.totalElements || payload?.meta?.total || 0;
  if (Number(total)) return Number(total);
  if (Array.isArray(payload?.data)) return payload.data.length;
  if (Array.isArray(payload?.items)) return payload.items.length;
  if (Array.isArray(payload)) return payload.length;
  return 0;
};

const formatDate = (value) => (value ? new Date(value).toLocaleDateString("vi-VN") : "N/A");

/**
 * Dashboard mentor: các nhóm đang hướng dẫn kèm tiến độ, hoạt động gần nhất (task cập nhật mới nhất)
 * và tổng số phản hồi đã gửi.
 * mentoringGroups: [{ id, name, topic, members, progress, lastUpdate, recentActivity }].
 */
export const useMentorDashboard = () => {
  const navigate = useNavigate();
  const [mentoringGroups, setMentoringGroups] = useState([]);
  const [loading, setLoading] = useState(false);
  const [stats, setStats] = useState({ totalGroups: 0, avgProgress: 0, feedbackCount: 0 });

  useEffect(() => {
    (async () => {
      setLoading(true);
      try {
        const groups = (await groupApi.listMine())?.data;
        let totalFeedbackCount = 0;

        const rows = await Promise.all(
          (Array.isArray(groups) ? groups : []).map(async (g) => {
            const base = {
              id: g.id,
              name: g.name || "Nhóm không tên",
              topic: g.topic?.title || "Chưa có topic",
              members: g.currentMembers || 0,
            };
            try {
              const [reportRes, boardRes, feedbackRes] = await Promise.all([
                projectReportApi.getProject(g.id),
                boardApi.get(g.id),
                feedbackApi.list(g.id, { page: 1, pageSize: 1 }),
              ]);
              const tasks = boardRes?.data?.columns?.flatMap((col) => col.tasks || []).filter(Boolean) || [];
              const recent = tasks
                .slice()
                .sort((a, b) => new Date(b.updatedAt || b.createdAt || 0) - new Date(a.updatedAt || a.createdAt || 0))[0];
              totalFeedbackCount += extractFeedbackCount(feedbackRes?.data ?? feedbackRes);
              return {
                ...base,
                progress: reportRes?.data?.project?.completionPercent ?? 0,
                lastUpdate: formatDate(recent?.updatedAt || g.updatedAt),
                recentActivity: recent?.title || "Chưa có hoạt động",
              };
            } catch {
              return { ...base, progress: 0, lastUpdate: formatDate(g.updatedAt), recentActivity: "Chưa có hoạt động" };
            }
          }),
        );

        setMentoringGroups(rows);
        const totalGroups = rows.length;
        setStats({
          totalGroups,
          avgProgress: totalGroups > 0 ? Math.round(rows.reduce((sum, g) => sum + g.progress, 0) / totalGroups) : 0,
          feedbackCount: totalFeedbackCount,
        });
      } catch (error) {
        logger.error(error);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  return {
    loading,
    mentoringGroups,
    stats,
    openGroup: (groupId) => navigate(`/mentor/my-groups/${groupId}`),
    goToMyGroups: () => navigate("/mentor/my-groups"),
  };
};
