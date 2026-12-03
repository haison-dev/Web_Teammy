import { useQuery } from "@tanstack/react-query";
import { topicQueries } from "@/features/topics/api/topicQueries";
import { useQueryError } from "@/shared/hooks/useQueryError";
import { notify } from "@/shared/feedback/feedbackStore";
import { formatSeason } from "@/features/topics/utils/topicUtils";

/**
 * Chi tiết đề tài cho moderator: tải lại từ API khi mở, lỗi thì dùng dữ liệu đang có.
 * summary: { title, mentor, major, createdAt, description, source, semesterLabel, groupLabel, isOpen }.
 */
export const useTopicDetail = ({ open, topicId, topicDetails }) => {
  const enabled = Boolean(open && topicId);
  const query = useQuery({ ...topicQueries.detail(topicId), enabled });
  useQueryError(query.error, () => notify.error("Không thể tải chi tiết chủ đề"));
  // Chưa tải xong hoặc lỗi thì dùng dữ liệu đang có.
  const detailData = (enabled && query.data) || topicDetails;
  const loading = enabled && query.isLoading;

  const d = detailData;
  const summary = d
    ? {
        title: d.topicName || d.title || "-",
        mentor: d.mentors?.length ? d.mentors.map((m) => m.mentorName || m.name || m.mentorEmail).join(", ") : d.mentorName || "-",
        major: d.majorName || d.major || "-",
        createdAt: d.createdAt || d.date || null,
        description: d.description || d.desc || "-",
        source: d.source || "-",
        semesterLabel: d.semesterSeason && d.semesterYear ? `${formatSeason(d.semesterSeason)} ${d.semesterYear}` : null,
        groupLabel: d.groups?.length ? d.groups.map((g) => g.groupName || g.name || g.groupId).join(", ") : "-",
        isOpen: String(d.status || "open").toLowerCase() === "open",
      }
    : null;

  return { loading, detailData, summary };
};
