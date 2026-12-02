import { useCallback, useEffect, useMemo, useState } from "react";
import { useTranslation } from "@/shared/hooks/useTranslation";
import { topicApi } from "@/features/topics/api/topicApi";
import { semesterApi } from "@/features/semesters/api/semesterApi";
import { majorApi } from "@/features/catalog/api/majorApi";

const CLOSED_DETAIL = { open: false, topic: null, loading: false };

/** Lấy mảng từ nhiều dạng phản hồi (mảng, { data }, { items }). */
const toArray = (payload) =>
  Array.isArray(payload?.data) ? payload.data : Array.isArray(payload) ? payload : payload?.items || [];

const formatSemesterValue = (value) => {
  if (!value) return "";
  if (typeof value === "string") return value;
  if (typeof value === "object") {
    const season = value.season || value.term || value.name || value.semesterName;
    const year = value.year || value.academicYear;
    if (season && year) return `${season} ${year}`;
    return season || year || value.semesterCode || value.code || value.semesterId || "";
  }
  return String(value);
};

/** "open" | "closed" | "block" theo trạng thái thô từ API. */
const statusKey = (status) => {
  const normalized = String(status || "").trim().toLowerCase().replace(/[\s_-]+/g, "");
  if (normalized.includes("block")) return "block";
  if (normalized.includes("close")) return "closed";
  if (normalized.includes("open")) return "open";
  return normalized || "open";
};

const mapTopic = (topic) => ({
  ...topic,
  topicId: topic.topicId || topic.id,
  title: topic.title || topic.topicName || "Untitled",
  description: topic.description || "",
  domain: topic.majorName || topic.major?.name || "General",
  majorId: topic.majorId || topic.major?.id || topic.major?.majorId,
  majorName: topic.majorName || topic.major?.name || "",
  semesterId: topic.semesterId || topic.semester?.id || topic.semester?.semesterId || topic.semester?.semester_id || "",
  semesterLabel:
    topic.semesterLabel ||
    topic.semester?.name ||
    topic.semester?.semesterName ||
    topic.semester?.code ||
    topic.semester?.semesterCode ||
    "",
  semester: topic.semester || topic.semesterLabel || topic.semesterName,
  status: topic.status || "open",
  tags: [topic.status || "open"],
  mentor: (topic.mentors?.[0] && (topic.mentors[0].mentorName || topic.mentors[0].name)) || topic.createdByName || "",
  mentors: topic.mentors || [],
  createdAt: topic.createdAt,
  attachedFiles: topic.attachedFiles || [],
  referenceDocs: topic.referenceDocs || [],
  registrationFile: topic.registrationFile || null,
  topicSkills: topic.skills || [],
  groups: topic.groups || [],
});

const uniqueById = (items) => [...new Map(items.map((item) => [String(item.id), item])).values()];

/**
 * Đề tài của mentor: danh sách đề tài mình phụ trách, lọc theo học kỳ/chuyên ngành/trạng thái
 * ("all" | "open" | "closed" | "block"), tìm theo tên, mô tả, chuyên ngành, mentor, kỹ năng; xem chi tiết.
 * Danh sách lựa chọn bộ lọc lấy từ API; nếu API lỗi thì suy ra từ chính các đề tài.
 */
export const useMentorTopics = () => {
  const { t } = useTranslation();
  const [topics, setTopics] = useState([]);
  const [loading, setLoading] = useState(false);
  const [filters, setFilters] = useState({ search: "", semesterId: "all", majorId: "all", status: "all" });
  const [semesterOptions, setSemesterOptions] = useState([]);
  const [majorOptions, setMajorOptions] = useState([]);
  const [filtersLoading, setFiltersLoading] = useState(false);
  const [detail, setDetail] = useState(CLOSED_DETAIL);

  const formatSemesterLabel = useCallback((value) => formatSemesterValue(value) || t("updating") || "Updating", [t]);

  useEffect(() => {
    setLoading(true);
    topicApi
      .listOwnedOpen()
      .then((res) => setTopics(Array.isArray(res?.data) ? res.data : []))
      .catch(() => setTopics([]))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    (async () => {
      setFiltersLoading(true);
      try {
        const [semesterRes, majorRes] = await Promise.all([semesterApi.list(), majorApi.list()]);
        setSemesterOptions(
          toArray(semesterRes?.data ?? semesterRes)
            .map((item) => ({ id: item.id || item.semesterId || item._id, label: formatSemesterLabel(item) }))
            .filter((item) => item.id && item.label),
        );
        setMajorOptions(
          toArray(majorRes?.data ?? majorRes)
            .map((item) => ({ id: item.id || item.majorId || item._id, label: item.name || item.title || item.majorName || "" }))
            .filter((item) => item.id && item.label),
        );
      } catch {
        setSemesterOptions([]);
        setMajorOptions([]);
      } finally {
        setFiltersLoading(false);
      }
    })();
  }, [formatSemesterLabel]);

  const mappedTopics = useMemo(() => topics.map(mapTopic), [topics]);

  const derivedSemesterOptions = uniqueById(
    mappedTopics
      .map((topic) => ({ id: topic.semesterId, label: formatSemesterLabel(topic.semesterLabel || topic.semester) }))
      .filter((item) => item.id),
  );
  const derivedMajorOptions = uniqueById(
    mappedTopics.map((topic) => ({ id: topic.majorId, label: topic.majorName || topic.domain })).filter((item) => item.id && item.label),
  );

  const filteredTopics = useMemo(() => {
    const query = filters.search.trim().toLowerCase();
    return mappedTopics.filter((topic) => {
      if (filters.semesterId !== "all" && String(topic.semesterId) !== String(filters.semesterId)) return false;
      if (filters.majorId !== "all" && String(topic.majorId) !== String(filters.majorId)) return false;
      if (filters.status !== "all" && statusKey(topic.status) !== filters.status) return false;
      if (!query) return true;
      const skills = Array.isArray(topic.topicSkills) ? topic.topicSkills.join(" ") : "";
      return [topic.title, topic.description, topic.domain, topic.mentor, skills].some((text) =>
        String(text || "").toLowerCase().includes(query),
      );
    });
  }, [mappedTopics, filters]);

  const openDetail = async (topic) => {
    if (!topic?.topicId) return;
    setDetail({ open: true, topic, loading: true });
    try {
      const fullTopic = (await topicApi.getById(topic.topicId)).data;
      setDetail({
        open: true,
        loading: false,
        topic: fullTopic
          ? { ...topic, ...fullTopic, registrationFile: fullTopic.registrationFile || topic.registrationFile, topicSkills: fullTopic.skills || topic.topicSkills }
          : topic,
      });
    } catch {
      setDetail({ open: true, topic, loading: false });
    }
  };

  return {
    loading,
    topics: filteredTopics,
    filters,
    setFilter: (name, value) => setFilters((prev) => ({ ...prev, [name]: value })),
    filtersLoading,
    semesterOptions: semesterOptions.length > 0 ? semesterOptions : derivedSemesterOptions,
    majorOptions: majorOptions.length > 0 ? majorOptions : derivedMajorOptions,
    detail,
    openDetail,
    closeDetail: () => setDetail(CLOSED_DETAIL),
  };
};
