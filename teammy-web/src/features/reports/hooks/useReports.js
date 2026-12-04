import { useMemo, useState } from "react";
import dayjs from "dayjs";
import { useQuery } from "@tanstack/react-query";
import { reportApi } from "@/features/reports/api/reportApi";
import { reportQueries } from "@/features/reports/api/reportQueries";
import { useMajors } from "@/features/catalog/hooks/useMajors";
import { useSemesters } from "@/features/semesters/hooks/useSemesters";
import { useQueryError } from "@/shared/hooks/useQueryError";
import { downloadBlob } from "@/shared/utils/fileUtils";
import { notify } from "@/shared/feedback/feedbackStore";
import logger from "@/shared/utils/logger";

/**
 * Trang báo cáo (admin): chọn chuyên ngành, học kỳ (ưu tiên học kỳ đang hoạt động), khoảng ngày;
 * xem các chỉ số và xuất Excel. filters.startDate/endDate: "YYYY-MM-DD" hoặc null.
 */
export const useReports = () => {
  const [chosen, setChosen] = useState({ majorId: null, semesterId: null, startDate: null, endDate: null });
  const [exporting, setExporting] = useState(false);

  const { majors } = useMajors({ onError: (error) => logger.error("Không tải được chuyên ngành.", error) });
  const { semesters: allSemesters } = useSemesters({ onError: (error) => logger.error("Không tải được học kỳ.", error) });
  // Chỉ học kỳ đang hoạt động (không có thì hiện tất cả).
  const semesters = useMemo(() => {
    const active = allSemesters.filter((s) => s.isActive);
    return active.length > 0 ? active : allSemesters;
  }, [allSemesters]);

  // Chưa chọn thì mặc định chuyên ngành và học kỳ đầu tiên.
  const filters = {
    ...chosen,
    majorId: chosen.majorId ?? (majors[0] ? majors[0].majorId || majors[0].id : null),
    semesterId: chosen.semesterId ?? (semesters[0] ? semesters[0].semesterId || semesters[0].id : null),
  };

  const optionsQuery = useQuery(reportQueries.options({ semesterId: filters.semesterId, majorId: filters.majorId }));
  useQueryError(optionsQuery.error, (error) => logger.error("Không tải được danh sách báo cáo.", error));
  const reportFilter = optionsQuery.data?.filter || null;
  const reportMetrics = optionsQuery.data?.metrics || [];

  const exportReport = async () => {
    if (!filters.semesterId || !filters.majorId) {
      notify.info("Vui lòng chọn học kỳ và chuyên ngành trước.");
      return;
    }
    setExporting(true);
    try {
      const file = await reportApi.exportFile({
        semesterId: filters.semesterId,
        majorId: filters.majorId,
        startDate: filters.startDate ? dayjs(filters.startDate).format("YYYY-MM-DD") : null,
        endDate: filters.endDate ? dayjs(filters.endDate).format("YYYY-MM-DD") : null,
      });
      downloadBlob(file, "teammy-report.xlsx");
    } catch (error) {
      logger.error(error);
      notify.error("Xuất báo cáo thất bại.");
    } finally {
      setExporting(false);
    }
  };

  const selectedSemester = semesters.find((s) => s.semesterId === filters.semesterId);

  return {
    majors,
    semesters,
    filters,
    setFilter: (name, value) => setChosen((prev) => ({ ...prev, [name]: value })),
    /** { semester, major } đang xem. */
    reportFilter,
    /** [{ metric, count, description }] */
    reportMetrics,
    desiredGroupSize: {
      min: selectedSemester?.policy?.desiredGroupSizeMin,
      max: selectedSemester?.policy?.desiredGroupSizeMax,
    },
    exporting,
    exportReport,
  };
};
