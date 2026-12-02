import { useCallback, useState } from "react";
import dayjs from "dayjs";
import { semesterApi } from "@/features/semesters/api/semesterApi";
import { useSemesters } from "@/features/semesters/hooks/useSemesters";
import { notify } from "@/shared/feedback/feedbackStore";
import { getErrorMessage } from "@/shared/api/apiError";
import { useFormState, isValidationError } from "@/shared/hooks/useFormState";

export const SEASONS = ["Fall", "Spring", "Summer"];
export const ALL_SEASONS = "All Seasons";

/** Ngày dạng chuỗi "YYYY-MM-DD" cho <input type="date">. */
const toDateInput = (value) => (value ? dayjs(value).format("YYYY-MM-DD") : "");
const toPayloadDate = (value) => (value ? dayjs(value).format("YYYY-MM-DD") : null);

const POLICY_DATE_FIELDS = [
  "teamSelfSelectStart",
  "teamSelfSelectEnd",
  "teamSuggestStart",
  "topicSelfSelectStart",
  "topicSelfSelectEnd",
  "topicSuggestStart",
];

// Lỗi backend về chính sách được gắn vào ô tương ứng dựa trên tên trường trong thông báo.
const POLICY_ERROR_FIELDS = {
  teamSelfSelectStart: /teamselfselectstart|team self-select start/i,
  teamSelfSelectEnd: /teamselfselectend|team self-select end/i,
  teamSuggestStart: /teamsuggeststart|team suggest start/i,
  topicSelfSelectStart: /topicselfselectstart|topic self-select start/i,
  topicSelfSelectEnd: /topicselfselectend|topic self-select end/i,
  topicSuggestStart: /topicsuggeststart|topic suggest start/i,
  desiredGroupSizeMin: /desiredgroupsizemin|desired group size min/i,
  desiredGroupSizeMax: /desiredgroupsizemax|desired group size max/i,
};

/** Trạng thái và giai đoạn của học kỳ, dùng cho phần chi tiết. */
export const PHASE_LABELS = { 1: "Phase 1", 2: "Phase 2", 3: "Phase 3" };

/**
 * Trang quản lý học kỳ (admin): danh sách, lọc theo mùa và tìm kiếm, xem chi tiết,
 * thêm/sửa học kỳ, chỉnh chính sách (thời gian tự chọn nhóm/đề tài, cỡ nhóm mong muốn).
 * Form học kỳ: { season, year, startDate, endDate } (ngày dạng "YYYY-MM-DD").
 */
export const useManageSemesters = () => {
  const { semesters, isLoading: loading, refetch: fetchSemesters } = useSemesters({
    onError: () => notify.error("Lỗi", "Không thể tải danh sách học kỳ"),
  });
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isPolicyModalOpen, setIsPolicyModalOpen] = useState(false);
  const [isDetailModalOpen, setIsDetailModalOpen] = useState(false);
  const [selectedSemester, setSelectedSemester] = useState(null);
  const [modalMode, setModalMode] = useState("create");
  const [filters, setFilters] = useState({ search: "", season: ALL_SEASONS });
  const [detailLoading, setDetailLoading] = useState(false);
  const [savingSemester, setSavingSemester] = useState(false);
  const [savingPolicy, setSavingPolicy] = useState(false);

  const currentSemesterId = modalMode === "edit" ? selectedSemester?.semesterId : undefined;

  const form = useFormState({
    initialValues: { season: undefined, year: "", startDate: "", endDate: "" },
    rules: {
      season: [{ required: true, message: "Vui lòng chọn mùa" }],
      year: [
        { required: true, message: "Vui lòng nhập năm" },
        {
          validator: (value, values) => {
            if (!value || !values.season) return undefined;
            const yearNum = Number(value);
            const seasonNorm = String(values.season).toLowerCase();
            const isDuplicate = semesters.some(
              (s) =>
                String(s.season || "").toLowerCase() === seasonNorm &&
                Number(s.year) === yearNum &&
                (!currentSemesterId || s.semesterId !== currentSemesterId),
            );
            return isDuplicate
              ? `Học kỳ ${values.season} ${yearNum} đã tồn tại`
              : undefined;
          },
        },
      ],
      startDate: [
        { required: true, message: "Vui lòng chọn ngày bắt đầu" },
        {
          validator: (value, values) => {
            if (!value) return undefined;
            const year = Number(values.year);
            if (year && dayjs(value).year() !== year) return `Ngày bắt đầu phải trong năm ${year}`;
            if (dayjs(value).isBefore(dayjs(), "day")) return "Ngày bắt đầu không được ở quá khứ";
            return undefined;
          },
        },
      ],
      endDate: [
        { required: true, message: "Vui lòng chọn ngày kết thúc" },
        {
          validator: (value, values) => {
            if (!value) return undefined;
            const year = Number(values.year);
            if (year && dayjs(value).year() !== year) return `Ngày kết thúc phải trong năm ${year}`;
            if (values.startDate && dayjs(value).isBefore(dayjs(values.startDate), "day")) {
              return "Ngày kết thúc không thể trước ngày bắt đầu";
            }
            return undefined;
          },
        },
      ],
    },
  });

  // Mốc thời gian chính sách phải trước ngày bắt đầu học kỳ; ngày kết thúc không trước ngày bắt đầu.
  const beforeSemesterStart = {
    validator: (value) =>
      value && selectedSemester?.startDate && dayjs(value).isAfter(dayjs(selectedSemester.startDate), "day")
        ? "Ngày phải trước ngày bắt đầu học kỳ"
        : undefined,
  };
  const notBefore = (startField) => ({
    validator: (value, values) =>
      value && values[startField] && dayjs(value).isBefore(dayjs(values[startField]), "day")
        ? "Ngày kết thúc không thể trước ngày bắt đầu"
        : undefined,
  });
  const policyForm = useFormState({
    initialValues: {},
    rules: {
      teamSelfSelectStart: [{ required: true, message: "Please select start date" }, beforeSemesterStart],
      teamSelfSelectEnd: [{ required: true, message: "Please select end date" }, notBefore("teamSelfSelectStart")],
      teamSuggestStart: [{ required: true, message: "Please select date" }, beforeSemesterStart],
      topicSelfSelectStart: [{ required: true, message: "Please select start date" }, beforeSemesterStart],
      topicSelfSelectEnd: [{ required: true, message: "Please select end date" }, notBefore("topicSelfSelectStart")],
      topicSuggestStart: [{ required: true, message: "Please select date" }, beforeSemesterStart],
      desiredGroupSizeMin: [{ required: true, message: "Please enter min size" }, { type: "number" }],
      desiredGroupSizeMax: [{ required: true, message: "Please enter max size" }, { type: "number" }],
    },
  });

  const openCreate = () => {
    setModalMode("create");
    setSelectedSemester(null);
    form.resetFields({ season: undefined, year: "", startDate: "", endDate: "" });
    setIsModalOpen(true);
  };

  const openEdit = (record) => {
    setModalMode("edit");
    setSelectedSemester(record);
    form.resetFields({
      season: record.season,
      year: record.year,
      startDate: toDateInput(record.startDate),
      endDate: toDateInput(record.endDate),
    });
    setIsModalOpen(true);
  };

  const openDetail = async (record) => {
    setIsDetailModalOpen(true);
    setDetailLoading(true);
    try {
      const res = await semesterApi.getById(record.semesterId);
      setSelectedSemester(res?.data ?? record);
    } catch {
      setSelectedSemester(record);
    } finally {
      setDetailLoading(false);
    }
  };

  const closeDetail = useCallback(() => {
    setIsDetailModalOpen(false);
    setSelectedSemester(null);
  }, []);

  const openPolicy = async (record) => {
    setSelectedSemester(record);
    try {
      const data = (await semesterApi.getById(record.semesterId))?.data || record;
      setSelectedSemester(data);
      const policy = data.policy || {};
      policyForm.resetFields({
        ...Object.fromEntries(POLICY_DATE_FIELDS.map((field) => [field, toDateInput(policy[field])])),
        desiredGroupSizeMin: policy.desiredGroupSizeMin ?? "",
        desiredGroupSizeMax: policy.desiredGroupSizeMax ?? "",
      });
      setIsPolicyModalOpen(true);
    } catch {
      notify.error("Lỗi", "Không thể tải chính sách");
    }
  };

  const submitSemester = async () => {
    let values;
    try {
      values = await form.validateFields();
    } catch (error) {
      if (isValidationError(error)) return;
      throw error;
    }
    setSavingSemester(true);
    try {
      const payload = {
        season: values.season,
        year: Number(values.year),
        startDate: toPayloadDate(values.startDate),
        endDate: toPayloadDate(values.endDate),
      };
      if (modalMode === "create") {
        await semesterApi.create(payload);
        notify.success("Thành công", "Tạo học kỳ thành công");
      } else {
        await semesterApi.update(selectedSemester.semesterId, payload);
        notify.success("Thành công", "Cập nhật học kỳ thành công");
      }
      setIsModalOpen(false);
      fetchSemesters();
      form.resetFields();
    } catch {
      notify.error("Lỗi", "Không thể lưu học kỳ");
    } finally {
      setSavingSemester(false);
    }
  };

  const submitPolicy = async () => {
    let values;
    try {
      values = await policyForm.validateFields();
    } catch (error) {
      if (isValidationError(error)) return;
      throw error;
    }
    setSavingPolicy(true);
    try {
      await semesterApi.updatePolicy(selectedSemester.semesterId, {
        ...Object.fromEntries(POLICY_DATE_FIELDS.map((field) => [field, toPayloadDate(values[field])])),
        desiredGroupSizeMin: Number(values.desiredGroupSizeMin),
        desiredGroupSizeMax: Number(values.desiredGroupSizeMax),
      });
      notify.success("Thành công", "Cập nhật chính sách thành công");
      setIsPolicyModalOpen(false);
      policyForm.resetFields();
      fetchSemesters();
    } catch (error) {
      const message = getErrorMessage(error, "An error occurred");
      const field =
        Object.entries(POLICY_ERROR_FIELDS).find(([, pattern]) => pattern.test(message))?.[0] || "teamSelfSelectStart";
      policyForm.setErrors({ [field]: message });
    } finally {
      setSavingPolicy(false);
    }
  };

  const filteredSemesters = semesters.filter((semester) => {
    const seasonMatch = filters.season === ALL_SEASONS || semester.season === filters.season;
    const searchText = filters.search.toLowerCase();
    return (
      seasonMatch &&
      (semester.season?.toLowerCase().includes(searchText) || semester.year?.toString().includes(searchText))
    );
  });

  return {
    loading,
    semesters: filteredSemesters,
    filters,
    setSearch: (search) => setFilters((prev) => ({ ...prev, search })),
    setSeasonFilter: (season) => setFilters((prev) => ({ ...prev, season })),
    selectedSemester,
    // Thêm/sửa học kỳ
    modalMode,
    isModalOpen,
    form,
    savingSemester,
    openCreate,
    openEdit,
    closeModal: () => setIsModalOpen(false),
    submitSemester,
    // Chi tiết
    isDetailModalOpen,
    detailLoading,
    openDetail,
    closeDetail,
    // Chính sách
    isPolicyModalOpen,
    policyForm,
    savingPolicy,
    openPolicy,
    closePolicy: () => setIsPolicyModalOpen(false),
    submitPolicy,
  };
};
