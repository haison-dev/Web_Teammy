import { useEffect, useState } from "react";
import { useTranslation } from "@/shared/hooks/useTranslation";
import { topicApi } from "@/features/topics/api/topicApi";
import { notify } from "@/shared/feedback/feedbackStore";
import { formatSeason } from "@/features/topics/utils/topicUtils";

/**
 * Chi tiết đề tài cho moderator: tải lại từ API khi mở, lỗi thì dùng dữ liệu đang có.
 * summary: { title, mentor, major, createdAt, description, source, semesterLabel, groupLabel, isOpen }.
 */
export const useTopicDetail = ({ open, topicId, topicDetails }) => {
  const { t } = useTranslation();
  const [detailData, setDetailData] = useState(topicDetails);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!open || !topicId) {
      setDetailData(topicDetails);
      return undefined;
    }
    let mounted = true;
    setLoading(true);
    topicApi
      .getById(topicId)
      .then((res) => mounted && setDetailData(res.data))
      .catch(() => {
        notify.error(t("failedLoadTopicDetails") || "Failed to load topic details");
        if (mounted) setDetailData(topicDetails);
      })
      .finally(() => mounted && setLoading(false));
    return () => {
      mounted = false;
    };
    // Tải lại khi mở hoặc đổi đề tài.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, topicId, topicDetails]);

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
