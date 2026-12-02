import { useEffect, useMemo, useState } from "react";
import dayjs from "dayjs";
import { useTranslation } from "@/shared/hooks/useTranslation";
import { milestoneApi } from "@/features/workspace/api/milestoneApi";
import { backlogApi } from "@/features/workspace/api/backlogApi";
import { toList } from "@/shared/utils/collection";
import { getErrorMessage } from "@/shared/api/apiError";

const TIMELINE_PAGE_SIZE = 4;

const getMilestoneTasks = (item) => [item?.items, item?.backlogItems, item?.tasks, item?.backlog_items].find(Array.isArray) || [];
const normalizeId = (value) => (value ? String(value).trim().toLowerCase() : "");
const includesText = (source, query) => String(source || "").toLowerCase().includes(String(query || "").toLowerCase());

/** Mục backlog thuộc milestone (so theo id, nếu không có id thì theo tên). */
const belongsToMilestone = (item, milestoneId, milestoneName) => {
  const itemId = item.milestoneId || item.milestone_id || item.milestone?.id || item.milestone?.milestoneId || item.milestone?.milestone_id || "";
  const itemName = item.milestoneName || item.milestone?.name || "";
  if (normalizeId(itemId) && normalizeId(milestoneId)) return normalizeId(itemId) === normalizeId(milestoneId);
  return Boolean(itemName && milestoneName && normalizeId(itemName) === normalizeId(milestoneName));
};

/**
 * Dòng thời gian milestone: lọc theo khoảng ngày (mặc định ±365 ngày), tìm theo tên/mô tả, sắp xếp mới/cũ,
 * phân trang 4 mục; xem danh sách công việc của một milestone (lọc, tìm, phân trang).
 * filterFrom/filterTo dạng "YYYY-MM-DD" hoặc null.
 */
export const useTimeline = ({ groupId }) => {
  const { t } = useTranslation();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [sortOrder, setSortOrder] = useState("newest");
  const [filterFrom, setFilterFrom] = useState(null);
  const [filterTo, setFilterTo] = useState(null);
  const [searchText, setSearchText] = useState("");
  const [page, setPage] = useState(1);
  const [tasksModal, setTasksModal] = useState({ open: false, title: "", tasks: [], loading: false });
  const [taskSearchText, setTaskSearchText] = useState("");
  const [taskPage, setTaskPage] = useState(1);
  const [taskPageSize, setTaskPageSize] = useState(5);

  const isWithinRange = (value) => {
    const date = value ? dayjs(value) : null;
    if (!date?.isValid()) return false;
    if (filterFrom && date.isBefore(dayjs(filterFrom).startOf("day"))) return false;
    if (filterTo && date.isAfter(dayjs(filterTo).endOf("day"))) return false;
    return true;
  };
  const hasRange = Boolean(filterFrom || filterTo);

  useEffect(() => {
    if (!groupId) return;
    setLoading(true);
    setError("");
    milestoneApi
      .getTimeline(
        groupId,
        (filterFrom ? dayjs(filterFrom) : dayjs().subtract(365, "day")).format("YYYY-MM-DD"),
        (filterTo ? dayjs(filterTo) : dayjs().add(365, "day")).format("YYYY-MM-DD"),
      )
      .then((res) => setItems(res.data?.milestones ?? toList(res.data)))
      .catch((err) => {
        setItems([]);
        setError(getErrorMessage(err) || t("actionFailed") || "Action failed");
      })
      .finally(() => setLoading(false));
  }, [groupId, filterFrom, filterTo, t]);

  const sortedItems = useMemo(() => {
    const filtered = items.filter(
      (item) =>
        (!hasRange || isWithinRange(item?.targetDate || item?.target_date)) &&
        (!searchText || includesText(item?.name || item?.title, searchText) || includesText(item?.description, searchText)),
    );
    const sorted = filtered.sort((a, b) => {
      const aDate = a?.targetDate || a?.target_date;
      const bDate = b?.targetDate || b?.target_date;
      if (!aDate && !bDate) return 0;
      if (!aDate) return 1;
      if (!bDate) return -1;
      return dayjs(aDate).valueOf() - dayjs(bDate).valueOf();
    });
    return sortOrder === "newest" ? sorted.reverse() : sorted;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [items, sortOrder, filterFrom, filterTo, searchText]);

  useEffect(() => setPage(1), [sortOrder, items.length, filterFrom, filterTo, searchText]);
  useEffect(() => setTaskPage(1), [filterFrom, filterTo, taskSearchText]);

  /** Mở danh sách công việc của milestone: lấy từ dữ liệu timeline, rồi API milestone, rồi lọc backlog. */
  const openTasks = async (item) => {
    const milestoneId = item?.milestoneId || item?.id || item?._id;
    if (!milestoneId) return;
    const name = item?.name || item?.title || "";
    setTaskPage(1);
    setTasksModal({ open: true, title: name || t("milestone") || "Milestone", tasks: [], loading: true });
    let tasks = getMilestoneTasks(item);
    if (!tasks.length && groupId) {
      try {
        const match = toList((await milestoneApi.list(groupId)).data).find((m) => String(m.milestoneId || m.id) === String(milestoneId));
        tasks = getMilestoneTasks(match);
      } catch {
        tasks = [];
      }
    }
    if (!tasks.length && groupId) {
      try {
        tasks = toList((await backlogApi.list(groupId)).data).filter((b) => belongsToMilestone(b, milestoneId, name));
      } catch {
        tasks = [];
      }
    }
    setTasksModal((prev) => ({ ...prev, tasks, loading: false }));
  };

  const filteredTasks = tasksModal.tasks.filter(
    (task) =>
      (!hasRange || isWithinRange(task.dueDate || task.deadline || task.endDate)) &&
      (!taskSearchText || includesText(task.title || task.name, taskSearchText) || includesText(task.columnName || task.status, taskSearchText)),
  );

  return {
    loading,
    error,
    milestones: sortedItems.slice((page - 1) * TIMELINE_PAGE_SIZE, page * TIMELINE_PAGE_SIZE),
    total: sortedItems.length,
    page,
    setPage,
    pageSize: TIMELINE_PAGE_SIZE,
    sortOrder,
    setSortOrder,
    filterFrom,
    setFilterFrom,
    filterTo,
    setFilterTo,
    searchText,
    setSearchText,
    tasksModal: {
      ...tasksModal,
      tasks: filteredTasks.slice((taskPage - 1) * taskPageSize, taskPage * taskPageSize),
      total: filteredTasks.length,
      page: taskPage,
      setPage: setTaskPage,
      pageSize: taskPageSize,
      setPageSize: setTaskPageSize,
      searchText: taskSearchText,
      setSearchText: setTaskSearchText,
    },
    openTasks,
    closeTasks: () => setTasksModal((prev) => ({ ...prev, open: false })),
  };
};
