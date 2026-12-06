import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { postQueries } from "@/features/posts/api/postQueries";
import { useMajors } from "@/features/catalog/hooks/useMajors";
import { useQueryError } from "@/shared/hooks/useQueryError";
import { notify } from "@/shared/feedback/feedbackStore";

const TYPE_BY_TAB = { groups: "group_hiring", individuals: "individual" };

// Số kỹ năng hiện ở mục "Kỹ năng được nhắc nhiều".
const TRENDING_LIMIT = 5;

const normalizeSkills = (q) =>
  q
    .split(/[,\s]+/)
    .map((s) => s.trim())
    .filter(Boolean)
    .join(",");

/** Chuỗi để tìm kiếm phía client cho một bài đăng. */
const buildSearchText = (item) =>
  [
    item?.title,
    item?.description,
    item?.groupName,
    item?.group?.name,
    item?.userDisplayName,
    item?.group?.leader?.displayName,
    item?.leader?.displayName,
    item?.owner?.displayName,
    item?.major?.majorName,
    item?.majorName,
    item?.topic?.name,
    item?.topicName,
    item?.skills ? String(item.skills) : "",
    item?.positionNeeded ?? item?.position_needed ?? "",
  ]
    .filter(Boolean)
    .map((s) => String(s).toLowerCase())
    .join(" ");

/** Chuyên ngành của bài: bài tuyển lấy theo nhóm, bài cá nhân lấy theo người đăng. */
const getPostMajorId = (item) =>
  item?.majorId || item?.major?.majorId || item?.group?.majorId || item?.group?.major?.majorId || item?.user?.majorId || "";

/** Tách danh sách kỹ năng của bài (mảng, CSV hoặc chuỗi JSON) thành mảng chữ thường. */
const postSkills = (item) => {
  // API trả kỹ năng bài tuyển ở trường "skills" (mảng token); các tên cũ giữ lại cho dữ liệu đã lưu đệm.
  const raw = item?.type === "group_hiring" ? item?.skills ?? item?.required_skills ?? item?.requiredSkills : item?.skills;
  if (Array.isArray(raw)) return raw.map((s) => String(s).trim().toLowerCase()).filter(Boolean);
  const str = String(raw || "").trim();
  if (str.startsWith("[")) {
    try {
      return JSON.parse(str).map((s) => String(s).trim().toLowerCase()).filter(Boolean);
    } catch {
      // Không phải JSON thì xử lý như CSV.
    }
  }
  return str.split(",").map((s) => s.trim().toLowerCase()).filter(Boolean);
};

const isOpenPost = (item) => {
  const status = String(item?.status || "").toLowerCase();
  return status !== "closed" && status !== "expired";
};

export function useForumPosts() {
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(6);
  const [activeTab, setActiveTab] = useState("groups");
  const [query, setQuery] = useState("");
  const [majorFilter, setMajorFilter] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const { majors } = useMajors({ enabled: true });

  // Không có từ khóa: tải toàn bộ rồi lọc phía client. Có từ khóa: tìm theo kỹ năng trên server.
  const searchText = debouncedQuery.trim();
  const allPostsQuery = useQuery(postQueries.list());
  useQueryError(allPostsQuery.error, () => notify.error("Lỗi", "Không tải được danh sách bài đăng", { duration: 3000 }));
  const allPostsData = useMemo(() => allPostsQuery.data ?? [], [allPostsQuery.data]);
  const searchParams = useMemo(() => ({ skills: normalizeSkills(searchText), majorId: majorFilter || undefined }), [searchText, majorFilter]);
  const searchQuery = useQuery({ ...postQueries.search(activeTab, searchParams), enabled: Boolean(searchText) });
  const useServerSearch = Boolean(searchText) && searchQuery.isSuccess;
  const postsData = useMemo(
    () => (searchText ? (searchQuery.data ?? []) : allPostsData.filter((x) => x?.type === TYPE_BY_TAB[activeTab])),
    [searchText, searchQuery.data, allPostsData, activeTab],
  );
  const isLoadingPosts = searchText ? searchQuery.isFetching : allPostsQuery.isLoading;

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedQuery(query), 200);
    return () => clearTimeout(timer);
  }, [query]);

  useEffect(() => {
    setPage(1);
  }, [debouncedQuery, activeTab, majorFilter]);

  const filtered = useMemo(() => {
    const q = debouncedQuery.trim().toLowerCase();
    return postsData.filter((item) => {
      if (!isOpenPost(item)) return false;
      if (majorFilter && getPostMajorId(item) !== majorFilter) return false;
      return useServerSearch || !q || buildSearchText(item).includes(q);
    });
  }, [postsData, debouncedQuery, useServerSearch, majorFilter]);

  // Bài đang mở của tab hiện tại (chưa lọc chuyên ngành, chưa tìm kiếm): dùng cho bộ đếm và kỹ năng nổi bật.
  const tabPosts = useMemo(
    () => allPostsData.filter((x) => x?.type === TYPE_BY_TAB[activeTab] && isOpenPost(x)),
    [allPostsData, activeTab],
  );

  /** Số bài theo chuyên ngành: { [majorId]: số bài }, all = tổng. */
  const majorCounts = useMemo(
    () =>
      tabPosts.reduce(
        (acc, item) => {
          const id = getPostMajorId(item);
          if (id) acc[id] = (acc[id] || 0) + 1;
          acc.all += 1;
          return acc;
        },
        { all: 0 },
      ),
    [tabPosts],
  );

  /** Top kỹ năng được nhắc nhiều nhất (theo chuyên ngành đang lọc): [{ skill, count }]. */
  const trendingSkills = useMemo(() => {
    const counts = new Map();
    tabPosts
      .filter((item) => !majorFilter || getPostMajorId(item) === majorFilter)
      .forEach((item) => postSkills(item).forEach((skill) => counts.set(skill, (counts.get(skill) || 0) + 1)));
    return [...counts.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, TRENDING_LIMIT)
      .map(([skill, count]) => ({ skill, count }));
  }, [tabPosts, majorFilter]);

  const openCounts = useMemo(
    () =>
      allPostsData.reduce(
        (acc, item) => {
          if (String(item?.status || "").toLowerCase() !== "open") return acc;
          if (item?.type === "group_hiring") acc.groups += 1;
          if (item?.type === "individual") acc.individuals += 1;
          return acc;
        },
        { groups: 0, individuals: 0 },
      ),
    [allPostsData],
  );

  return {
    isLoadingPosts, activeTab, setActiveTab, query, setQuery, majors, majorFilter, setMajorFilter,
    majorCounts, trendingSkills, posts: filtered.slice((page - 1) * pageSize, page * pageSize),
    total: filtered.length, page, setPage, pageSize, setPageSize, openCounts,
  };
}
