import { useEffect, useState } from "react";
import dayjs from "dayjs";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { workspaceQueries } from "@/features/workspace/api/workspaceQueries";
import { getErrorMessage } from "@/shared/api/apiError";
import { useDragScroll } from "@/shared/hooks/useDragScroll";
import { getMilestoneDisplayStatus, getMilestoneOverdueInfo, getMilestoneProgress } from "./useMilestones";

const TIMELINE_PAGE_SIZE = 4;
const DAY_WIDTH = 44; // px mỗi ngày; ba tháng rộng hơn màn hình nên có thể kéo ngang
const BAR_STATES = ["completed", "in_progress", "planned", "overdue"];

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

/** Dòng Gantt: mỗi cột mốc một thanh, kèm thanh của từng công việc bên dưới (nếu bật). */
const buildRows = ({ milestones, showItems, openTasks }) => {
  const rows = [];
  const push = (row) => rows.push({ ...row, index: rows.length + 1 });
  milestones.forEach(({ item, bar, items }) => {
    const id = item.milestoneId || item.id;
    const name = item.name || item.title;
    const status = getMilestoneOverdueInfo(item).isOverdue ? "overdue" : getMilestoneDisplayStatus(item);
    const progress = getMilestoneProgress(item);
    const percent = Math.round(progress.percent);
    push({
      key: `m-${id}`,
      isMilestone: true,
      name,
      bar,
      state: BAR_STATES.includes(status) ? status : "planned",
      percent,
      onOpen: () => openTasks(item),
      tooltip: `${name}\n${bar.range}\n${progress.done}/${progress.total} công việc · ${percent}%`,
    });
    if (!showItems) return;
    items.forEach(({ item: child, bar: childBar, state }) =>
      push({
        key: `i-${id}-${child.backlogItemId}`,
        isMilestone: false,
        name: child.title,
        bar: childBar,
        state,
        people: (child.assignees || []).map((a) => ({ id: a.userId, name: a.displayName, avatarUrl: a.avatarUrl })),
        tooltip: `${child.title}\n${childBar.range}${child.assignees?.length ? `\n${child.assignees.map((a) => a.displayName).join(", ")}` : ""}`,
      }),
    );
  });
  return rows;
};

/**
 * Lịch cột mốc theo tháng: lọc theo khoảng ngày, tìm theo tên/mô tả, sắp xếp theo hạn,
 * phân trang 4 mục; kéo chuột để cuộn ngang; xem danh sách công việc của một milestone (lọc, tìm, phân trang).
 * filterFrom/filterTo dạng "YYYY-MM-DD" hoặc null.
 */
export const useTimeline = ({ groupId }) => {
  const queryClient = useQueryClient();
  const [month, setMonth] = useState(() => dayjs().startOf("month"));
  const [sortOrder, setSortOrder] = useState("oldest");
  const [filterFrom, setFilterFrom] = useState(null);
  const [filterTo, setFilterTo] = useState(null);
  const [searchText, setSearchText] = useState("");
  const [showItems, setShowItems] = useState(true);
  const [page, setPage] = useState(1);
  const [tasksModal, setTasksModal] = useState({ open: false, title: "", tasks: [], loading: false });
  const { ref: scrollRef, element: scroller } = useDragScroll();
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

  const today = dayjs();
  // Vùng nhìn gồm tháng trước, tháng đang chọn và tháng sau để kéo ngang xem thanh dài hơn một tháng.
  const windowStart = month.subtract(1, "month").startOf("month");
  const windowEnd = month.add(1, "month").endOf("month");
  const totalDays = windowEnd.diff(windowStart, "day") + 1;
  const startDate = windowStart.format("YYYY-MM-DD");
  const endDate = windowEnd.format("YYYY-MM-DD");
  const queryStart = filterFrom && filterFrom > startDate ? filterFrom : startDate;
  const queryEnd = filterTo && filterTo < endDate ? filterTo : endDate;
  const hasVisibleRange = queryStart <= queryEnd;
  const query = workspaceQueries.timeline(groupId, queryStart, queryEnd);
  const timelineQuery = useQuery({ ...query, enabled: query.enabled && hasVisibleRange });
  // Chỉ "đang tải" khi chưa có dữ liệu, để làn kéo ngang không bị dựng lại mỗi lần tải nền.
  const loading = hasVisibleRange && timelineQuery.isLoading;
  const error = hasVisibleRange && timelineQuery.error ? getErrorMessage(timelineQuery.error) || "Hành động thất bại" : "";
  const days = Array.from({ length: totalDays }, (_, index) => {
    const date = windowStart.add(index, "day");
    return {
      number: date.date(),
      monthKey: date.format("YYYY-MM"),
      monthLabel: `Tháng ${date.format("M/YYYY")}`,
      date: date.format("YYYY-MM-DD"),
      label: date.format("DD/MM/YYYY"),
      weekday: date.day() === 0 ? "CN" : `T${date.day() + 1}`,
      weekend: date.day() === 0 || date.day() === 6,
      isToday: date.isSame(today, "day"),
    };
  });

  /** Các tháng trong vùng nhìn: cột bắt đầu (tính từ 1) và số ngày, để vẽ dải tên tháng. */
  const months = days.reduce((list, day, index) => {
    const last = list[list.length - 1];
    if (last?.key === day.monthKey) last.span += 1;
    else list.push({ key: day.monthKey, label: day.monthLabel, from: index + 1, span: 1 });
    return list;
  }, []);

  /** Thanh Gantt trong vùng nhìn: cột bắt đầu/kết thúc (tính từ 1), null nếu không giao với vùng. */
  const toBar = (startValue, endValue) => {
    const start = startValue ? dayjs(startValue) : null;
    if (!start?.isValid()) return null;
    const rawEnd = endValue ? dayjs(endValue) : start;
    const end = rawEnd.isValid() && !rawEnd.isBefore(start, "day") ? rawEnd : start;
    if (end.isBefore(windowStart, "day") || start.isAfter(windowEnd, "day")) return null;
    const cutLeft = start.isBefore(windowStart, "day");
    const cutRight = end.isAfter(windowEnd, "day");
    const from = cutLeft ? 1 : start.startOf("day").diff(windowStart, "day") + 1;
    const to = cutRight ? totalDays : end.startOf("day").diff(windowStart, "day") + 1;
    return { from, to, span: to - from + 1, cutLeft, cutRight, range: `${start.format("DD/MM/YYYY")} – ${end.format("DD/MM/YYYY")}` };
  };

  const itemState = (item, due) => {
    const status = String(item.status || "").toLowerCase();
    if (["completed", "done"].includes(status)) return "completed";
    if (due?.isValid() && due.isBefore(today, "day")) return "overdue";
    return status === "in_progress" ? "in_progress" : "planned";
  };

  const milestones = (hasVisibleRange && !error ? timelineQuery.data ?? [] : [])
    .filter((item) => !searchText || includesText(item.name || item.title, searchText) || includesText(item.description, searchText))
    .map((item) => {
      const targetDate = item.targetDate || item.target_date;
      const due = targetDate ? dayjs(targetDate) : null;
      const items = (item.items ?? [])
        .map((child) => {
          const childDue = child.dueDate ? dayjs(child.dueDate) : null;
          return { item: child, state: itemState(child, childDue), bar: toBar(child.startDate, childDue ?? due) };
        })
        .filter(({ bar }) => bar);
      return { item, due, bar: toBar(item.startDate, due), items };
    })
    .filter(({ bar }) => bar)
    .sort((a, b) => {
      if (!a.due) return !b.due ? 0 : 1;
      if (!b.due) return -1;
      return sortOrder === "newest" ? b.due.valueOf() - a.due.valueOf() : a.due.valueOf() - b.due.valueOf();
    });

  const selectMonth = (date) => {
    setMonth(date.startOf("month"));
    setPage(1);
  };

  // Mỗi khi vùng nhìn đổi (đổi tháng) thì đưa ngày đầu tháng đang chọn về mép trái.
  const focusIndex = month.diff(windowStart, "day");
  useEffect(() => {
    if (scroller) scroller.scrollLeft = focusIndex * DAY_WIDTH;
  }, [scroller, focusIndex]);

  /** Hôm nay nằm trong vùng nhìn thì cuộn mượt tới đó, không thì chuyển sang tháng hiện tại. */
  const goToToday = () => {
    const todayIndex = days.findIndex((day) => day.isToday);
    if (scroller && todayIndex >= 0) {
      scroller.scrollTo({ left: todayIndex * DAY_WIDTH - scroller.clientWidth / 2 + DAY_WIDTH / 2, behavior: "smooth" });
    } else {
      selectMonth(today);
    }
  };

  useEffect(() => setPage(1), [sortOrder, milestones.length, filterFrom, filterTo, searchText]);
  useEffect(() => setTaskPage(1), [filterFrom, filterTo, taskSearchText]);

  /** Mở danh sách công việc của milestone: lấy từ dữ liệu timeline, rồi API milestone, rồi lọc backlog. */
  const openTasks = async (item) => {
    const milestoneId = item?.milestoneId || item?.id || item?._id;
    if (!milestoneId) return;
    const name = item?.name || item?.title || "";
    setTaskPage(1);
    setTasksModal({ open: true, title: name || "Cột mốc", tasks: [], loading: true });
    let tasks = getMilestoneTasks(item);
    // Lấy qua bộ đệm cột mốc/backlog của nhóm (dùng chung với các tab khác).
    if (!tasks.length && groupId) {
      try {
        const match = (await queryClient.fetchQuery(workspaceQueries.milestones(groupId))).find(
          (m) => String(m.milestoneId || m.id) === String(milestoneId),
        );
        tasks = getMilestoneTasks(match);
      } catch {
        tasks = [];
      }
    }
    if (!tasks.length && groupId) {
      try {
        tasks = (await queryClient.fetchQuery(workspaceQueries.backlog(groupId))).filter((b) => belongsToMilestone(b, milestoneId, name));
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
    calendar: {
      label: `Tháng ${month.format("M/YYYY")}`,
      days,
      months,
      dayWidth: DAY_WIDTH,
      scrollRef,
      changeMonth: (offset) => selectMonth(month.add(offset, "month")),
      goToToday,
    },
    rows: buildRows({ milestones: milestones.slice((page - 1) * TIMELINE_PAGE_SIZE, page * TIMELINE_PAGE_SIZE), showItems, openTasks }),
    total: milestones.length,
    page,
    setPage,
    pageSize: TIMELINE_PAGE_SIZE,
    sortOrder,
    setSortOrder,
    filterFrom,
    setFilterFrom: (date) => {
      setFilterFrom(date);
      if (date) selectMonth(dayjs(date));
    },
    filterTo,
    setFilterTo: (date) => {
      setFilterTo(date);
      if (date && !filterFrom) selectMonth(dayjs(date));
    },
    showItems,
    setShowItems,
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
