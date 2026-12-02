import { useEffect, useState } from "react";
import dayjs from "dayjs";
import { majorApi } from "@/features/catalog/api/majorApi";
import { semesterApi } from "@/features/semesters/api/semesterApi";
import { reportApi } from "@/features/reports/api/reportApi";
import { downloadBlob } from "@/shared/utils/fileUtils";
import { notify } from "@/shared/feedback/feedbackStore";
import logger from "@/shared/utils/logger";

/**
 * Trang báo cáo (admin): chọn chuyên ngành, học kỳ (ưu tiên học kỳ đang hoạt động), khoảng ngày;
 * xem các chỉ số và xuất Excel. filters.startDate/endDate: "YYYY-MM-DD" hoặc null.
 */
export const useReports = () => {
  const [majors, setMajors] = useState([]);
  const [semesters, setSemesters] = useState([]);
  const [filters, setFilters] = useState({ majorId: null, semesterId: null, startDate: null, endDate: null });
  const [reportFilter, setReportFilter] = useState(null);
  const [reportMetrics, setReportMetrics] = useState([]);
  const [exporting, setExporting] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        const majorList = (await majorApi.list())?.data || [];
        setMajors(majorList);
        const semesterList = (await semesterApi.list())?.data || [];
        const active = semesterList.filter((s) => s.isActive);
        const visible = active.length > 0 ? active : semesterList;
        setSemesters(visible);
        // Chọn sẵn chuyên ngành và học kỳ đầu tiên.
        setFilters((prev) => ({
          ...prev,
          majorId: prev.majorId ?? (majorList[0] ? majorList[0].majorId || majorList[0].id : null),
          semesterId: prev.semesterId ?? (visible[0] ? visible[0].semesterId || visible[0].id : null),
        }));
      } catch (error) {
        logger.error("Failed to fetch majors/semesters", error);
      }
    })();
  }, []);

  useEffect(() => {
    if (!filters.semesterId || !filters.majorId) return;
    reportApi
      .getOptions({ semesterId: filters.semesterId, majorId: filters.majorId })
      .then((res) => {
        const payload = res.data || {};
        setReportFilter(payload.filter || null);
        setReportMetrics(payload.metrics || []);
      })
      .catch((error) => logger.error("Failed to fetch report options", error));
  }, [filters.semesterId, filters.majorId]);

  const exportReport = async () => {
    if (!filters.semesterId || !filters.majorId) {
      notify.info("Please select semester and major first");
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
      notify.error("Export report failed");
    } finally {
      setExporting(false);
    }
  };

  const selectedSemester = semesters.find((s) => s.semesterId === filters.semesterId);

  return {
    majors,
    semesters,
    filters,
    setFilter: (name, value) => setFilters((prev) => ({ ...prev, [name]: value })),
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
