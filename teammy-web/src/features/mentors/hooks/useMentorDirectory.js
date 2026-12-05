import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { mentorQueries } from "@/features/mentors/api/mentorQueries";
import { groupQueries } from "@/features/groups/api/groupQueries";
import { useMajors } from "@/features/catalog/hooks/useMajors";

const NO_MENTORS = [];
const isOpenTopic = (topic) => String(topic?.status || "").toLowerCase() === "open";

/**
 * Trang Mentor của sinh viên: danh sách mentor của học kỳ (lọc theo chuyên ngành, chỉ người còn nhận nhóm, tìm theo tên / lĩnh vực / bộ môn / đề tài),
 * xem nhanh hồ sơ và nhắn tin kèm lời mở đầu soạn sẵn theo nhóm và đề tài.
 * Giới hạn số nhóm mỗi mentor do backend trả về (maxGroups).
 */
export const useMentorDirectory = () => {
  const navigate = useNavigate();
  const { majors } = useMajors();
  const [query, setQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [majorId, setMajorId] = useState("");
  const [availableOnly, setAvailableOnly] = useState(false);
  const [previewMentor, setPreviewMentor] = useState(null);

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedQuery(query.trim()), 250);
    return () => clearTimeout(timer);
  }, [query]);

  // Nhóm của mình để soạn lời mở đầu ("em là trưởng nhóm X"). Không lấy được thì lời mở đầu không nhắc tới nhóm.
  const membership = useQuery(groupQueries.membership()).data;
  const myGroupDetail = useQuery(groupQueries.detail(membership?.groupId)).data;
  const myGroup = myGroupDetail
    ? { name: myGroupDetail.name || myGroupDetail.title || "", isLeader: membership?.status === "leader" }
    : null;

  const params = useMemo(
    () => ({ q: debouncedQuery || undefined, majorId: majorId || undefined, availableOnly: availableOnly || undefined }),
    [debouncedQuery, majorId, availableOnly],
  );
  const { data, isLoading, error, refetch } = useQuery({ ...mentorQueries.directory(params), placeholderData: keepPreviousData });
  const mentors = data?.mentors ?? NO_MENTORS;

  // Chỉ đặt lịch hẹn được với mentor đang hướng dẫn nhóm của mình.
  const myMentorIds = useMemo(() => new Set((myGroupDetail?.mentors ?? []).map((m) => m.userId)), [myGroupDetail]);
  const canBook = (mentor) => myMentorIds.has(mentor.mentorId);
  const bookMentor = (mentor) => navigate(`/mentors/${mentor.mentorId}/schedule`);

  const buildDraft = (mentor) => {
    const topic = mentor.topics?.find(isOpenTopic) || mentor.topics?.[0];
    const intro = myGroup?.name
      ? `Em chào thầy/cô ${mentor.displayName}, em là ${myGroup.isLeader ? "trưởng nhóm" : "thành viên nhóm"} ${myGroup.name}.`
      : `Em chào thầy/cô ${mentor.displayName}.`;
    const ask = topic
      ? ` ${myGroup?.name ? "Nhóm em" : "Em"} quan tâm đến đề tài "${topic.title}" và muốn được trao đổi thêm với thầy/cô ạ.`
      : ` ${myGroup?.name ? "Nhóm em" : "Em"} muốn được thầy/cô tư vấn hướng đề tài cho đồ án ạ.`;
    return intro + ask;
  };

  // Mở trang Tin nhắn với mentor, ô nhập điền sẵn lời mở đầu để sinh viên sửa trước khi gửi.
  const messageMentor = (mentor) => {
    navigate(`/messages/${mentor.mentorId}`, { state: { draft: buildDraft(mentor) } });
  };

  const resetFilters = () => {
    setQuery("");
    setMajorId("");
    setAvailableOnly(false);
  };

  return {
    majors,
    mentors,
    loading: isLoading,
    error,
    reload: refetch,
    query,
    setQuery,
    majorId,
    setMajorId,
    availableOnly,
    setAvailableOnly,
    filtering: Boolean(query || majorId || availableOnly),
    resetFilters,
    availableCount: mentors.filter((m) => m.isAvailable).length,
    previewMentor,
    openPreview: setPreviewMentor,
    closePreview: () => setPreviewMentor(null),
    messageMentor,
    canBook,
    bookMentor,
  };
};
