import { useMemo, useState } from "react";
import { majorApi } from "@/features/catalog/api/majorApi";
import { moveNewItemsFirst } from "@/shared/utils/collection";
import { getErrorMessage } from "@/shared/api/apiError";
import { notify, confirm } from "@/shared/feedback/feedbackStore";
import { useFormState, isValidationError } from "@/shared/hooks/useFormState";
import { useExcelImport } from "@/shared/hooks/useExcelImport";
import { useFileDownload } from "@/shared/hooks/useFileDownload";
import { useMajors } from "@/features/catalog/hooks/useMajors";

const getMajorId = (major) => String(major?.majorId ?? major?.id);

/**
 * Trang quản lý chuyên ngành (admin): danh sách, tìm kiếm, thêm/sửa trong modal, xóa, import Excel, tải tệp mẫu.
 * Hàng hiển thị: { key, majorId, majorName, raw }.
 */
export const useManageMajors = () => {
  const [saving, setSaving] = useState(false);
  const [search, setSearch] = useState("");
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingMajor, setEditingMajor] = useState(null);
  const form = useFormState({
    initialValues: { name: "" },
    rules: { name: [{ required: true, message: "Bắt buộc" }] },
  });

  const { majors: majorList, setMajors: setMajorList, isLoading: loading, refetch: fetchMajors } = useMajors({
    onError: () => notify.error("Không thể tải chuyên ngành"),
  });

  const rows = useMemo(
    () =>
      (majorList || []).map((m, idx) => ({
        key: m.majorId ?? m.id ?? idx,
        majorId: m.majorId ?? m.id,
        majorName: m.majorName ?? m.name ?? "",
        raw: m,
      })),
    [majorList],
  );

  const filteredMajors = useMemo(() => {
    const searchText = search.trim().toLowerCase();
    if (!searchText) return rows;
    return rows.filter((m) => String(m.majorName).toLowerCase().includes(searchText));
  }, [rows, search]);

  const openAddModal = () => {
    setEditingMajor(null);
    form.resetFields();
    setIsModalOpen(true);
  };

  const openEditModal = (major) => {
    setEditingMajor(major);
    form.resetFields({ name: major.majorName || "" });
    setIsModalOpen(true);
  };

  const save = async () => {
    try {
      const values = await form.validateFields();
      setSaving(true);
      if (editingMajor) {
        const res = await majorApi.update(editingMajor.majorId, { name: values.name });
        const payload = res.data;
        const updated = (Array.isArray(payload) ? payload[0] : payload) || { ...editingMajor, majorName: values.name };
        notify.success("Backlog đã cập nhật");
        setMajorList((prev) =>
          prev.map((m) =>
            (m.majorId ?? m.id) === (editingMajor.majorId ?? editingMajor.id)
              ? { ...m, ...updated, majorName: updated.majorName ?? updated.name }
              : m,
          ),
        );
      } else {
        const res = await majorApi.create({ name: values.name });
        const payload = res.data;
        const created = (Array.isArray(payload) ? payload[0] : payload) || { majorId: Date.now(), majorName: values.name };
        notify.success("Tạo lúc");
        setMajorList((prev) => [{ ...created, majorName: created.majorName ?? created.name ?? values.name }, ...prev]);
      }
      setIsModalOpen(false);
    } catch (error) {
      if (isValidationError(error)) return;
      // Lỗi từ backend (ví dụ trùng tên) hiện ngay tại ô nhập.
      const apiMessage = getErrorMessage(error);
      if (apiMessage) form.setErrors({ name: apiMessage });
      else notify.error("Lưu thất bại");
    } finally {
      setSaving(false);
    }
  };

  const remove = async (major) => {
    const ok = await confirm({
      title: "Xác nhận xóa"?.replace("{name}", major.majorName) || `Delete ${major.majorName}?`,
      content: "Hành động này không thể hoàn tác. Bạn có muốn tiếp tục?",
      okText: "Xóa",
      cancelText: "Hủy",
      danger: true,
    });
    if (!ok) return;
    try {
      await majorApi.remove(major.majorId);
      notify.success("Đã xóa thành công");
      await fetchMajors();
    } catch {
      notify.error("Xóa thất bại");
    }
  };

  const template = useFileDownload(majorApi.downloadTemplate, "TeammyMajorsTemplate.xlsx");

  const excelImport = useExcelImport({
    importFile: majorApi.importFile,
    failedMessage: "Nhập thất bại",
    onImported: async () => {
      const knownIds = new Set(majorList.map(getMajorId));
      await fetchMajors();
      // Đưa các dòng mới import lên đầu để dễ kiểm tra.
      setMajorList((current) => moveNewItemsFirst(current, knownIds, getMajorId));
    },
  });

  return {
    loading,
    majors: filteredMajors,
    search,
    setSearch,
    isModalOpen,
    editingMajor,
    form,
    saving,
    openAddModal,
    openEditModal,
    closeModal: () => setIsModalOpen(false),
    save,
    remove,
    templateLoading: template.isDownloading,
    downloadTemplate: template.download,
    importing: excelImport.isImporting,
    importInputProps: excelImport.inputProps,
  };
};
