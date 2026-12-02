import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "@/shared/hooks/useTranslation";
import { majorApi } from "@/features/catalog/api/majorApi";
import { positionApi } from "@/features/catalog/api/positionApi";
import { moveNewItemsFirst, toList } from "@/shared/utils/collection";
import { getErrorMessage } from "@/shared/api/apiError";
import { notify, confirm } from "@/shared/feedback/feedbackStore";
import { useFormState, isValidationError } from "@/shared/hooks/useFormState";
import { useExcelImport } from "@/shared/hooks/useExcelImport";
import { useFileDownload } from "@/shared/hooks/useFileDownload";
import { findDefaultMajor, putDefaultMajorFirst } from "@/features/catalog/utils/majorUtils";

const getPositionId = (position) => String(position?.positionId ?? position?.id);

/**
 * Trang quản lý vị trí (admin): lọc theo chuyên ngành (mặc định chuyên ngành mặc định), tìm kiếm,
 * thêm/sửa trong modal, xóa, import Excel, tải tệp mẫu.
 * Hàng hiển thị: { key, positionId, positionName, majorId, majorName, raw }.
 */
export const useManagePositions = () => {
  const { t } = useTranslation();
  const [positionList, setPositionList] = useState([]);
  const [majorList, setMajorList] = useState([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [filters, setFilters] = useState({ search: "", majorId: "" });
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingPosition, setEditingPosition] = useState(null);
  const required = [{ required: true, message: t("required") || "Required" }];
  const form = useFormState({ initialValues: { name: "", majorId: undefined }, rules: { majorId: required, name: required } });

  const fetchMajors = async () => {
    try {
      const list = toList((await majorApi.list()).data);
      setMajorList(putDefaultMajorFirst(list));
      return list;
    } catch {
      notify.error(t("failedLoadMajors") || "Failed to load majors");
    }
    return [];
  };

  const fetchPositions = async (majorId) => {
    setLoading(true);
    try {
      const res = await positionApi.list(majorId ? { majorId } : undefined);
      setPositionList(toList(res.data));
    } catch {
      notify.error(t("failedLoadPositions") || "Failed to load positions");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    (async () => {
      const majors = await fetchMajors();
      const defaultMajor = findDefaultMajor(majors);
      const defaultMajorId = defaultMajor?.majorId ?? defaultMajor?.id ?? "";
      setFilters((prev) => ({ ...prev, majorId: defaultMajorId }));
      await fetchPositions(defaultMajorId);
    })();
    // Chỉ tải lần đầu.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const majorNameById = useMemo(() => {
    const map = new Map();
    majorList.forEach((m) => {
      const id = m.majorId ?? m.id;
      if (id != null) map.set(String(id), m.majorName ?? m.name ?? "");
    });
    return map;
  }, [majorList]);

  const rows = useMemo(
    () =>
      positionList.map((p, idx) => {
        const majorId = p.majorId ?? p.major?.majorId ?? null;
        return {
          key: p.positionId ?? p.id ?? idx,
          positionId: p.positionId ?? p.id,
          positionName: p.positionName ?? p.name ?? "",
          majorId,
          majorName: p.majorName ?? p.major?.majorName ?? (majorId != null ? majorNameById.get(String(majorId)) : "") ?? "",
          raw: p,
        };
      }),
    [positionList, majorNameById],
  );

  const filteredPositions = useMemo(() => {
    const searchText = filters.search.trim().toLowerCase();
    return rows.filter(
      (p) =>
        (!filters.majorId || String(p.majorId) === String(filters.majorId)) &&
        (!searchText || String(p.positionName).toLowerCase().includes(searchText)),
    );
  }, [rows, filters.majorId, filters.search]);

  const setSearch = (search) => setFilters((prev) => ({ ...prev, search }));

  /** Đổi chuyên ngành lọc và tải lại danh sách theo chuyên ngành đó. */
  const setMajorFilter = (majorId) => {
    setFilters((prev) => ({ ...prev, majorId }));
    fetchPositions(majorId);
  };

  const openAddModal = () => {
    setEditingPosition(null);
    form.resetFields({ name: "", majorId: undefined });
    setIsModalOpen(true);
  };

  const openEditModal = (position) => {
    setEditingPosition(position);
    form.resetFields({ name: position.positionName || "", majorId: position.majorId ?? undefined });
    setIsModalOpen(true);
  };

  const save = async () => {
    try {
      const values = await form.validateFields();
      setSaving(true);
      const body = { positionName: values.name, majorId: values.majorId };
      if (editingPosition) {
        const res = await positionApi.update(editingPosition.positionId, body);
        const payload = res.data;
        const updated = (Array.isArray(payload) ? payload[0] : payload) || { ...editingPosition, ...body };
        notify.success(t("updated") || "Updated successfully");
        setPositionList((prev) =>
          prev.map((p) =>
            (p.positionId ?? p.id) === (editingPosition.positionId ?? editingPosition.id)
              ? { ...p, ...updated, positionName: updated.positionName ?? updated.name, majorId: updated.majorId ?? p.majorId }
              : p,
          ),
        );
      } else {
        const res = await positionApi.create(body);
        const payload = res.data;
        const created = (Array.isArray(payload) ? payload[0] : payload) || { positionId: Date.now(), ...body };
        notify.success(t("created") || "Created successfully");
        setPositionList((prev) => [
          {
            ...created,
            positionName: created.positionName ?? created.name ?? values.name,
            majorId: created.majorId ?? values.majorId,
          },
          ...prev,
        ]);
      }
      setIsModalOpen(false);
    } catch (error) {
      if (isValidationError(error)) return;
      const apiMessage = getErrorMessage(error);
      if (apiMessage) form.setErrors({ name: apiMessage });
      else notify.error(t("saveFailed") || "Failed to save position");
    } finally {
      setSaving(false);
    }
  };

  const remove = async (position) => {
    const ok = await confirm({
      title: t("confirmDelete")?.replace("{name}", position.positionName) || `Delete ${position.positionName}?`,
      content: t("confirmDeleteContent") || "This action cannot be undone. Do you want to continue?",
      okText: t("delete") || "Delete",
      cancelText: t("cancel") || "Cancel",
      danger: true,
    });
    if (!ok) return;
    try {
      await positionApi.remove(position.positionId);
      notify.success(t("deleted") || "Deleted successfully");
      await fetchPositions(filters.majorId);
    } catch {
      notify.error(t("deleteFailed") || "Failed to delete position");
    }
  };

  const template = useFileDownload(positionApi.downloadTemplate, "TeammyPositionsTemplate.xlsx");
  const excelImport = useExcelImport({
    importFile: positionApi.importFile,
    failedMessage: t("importFailed") || "Failed to import positions",
    onImported: async () => {
      const knownIds = new Set(positionList.map(getPositionId));
      await fetchPositions(filters.majorId);
      // Đưa các dòng mới import lên đầu để dễ kiểm tra.
      setPositionList((current) => moveNewItemsFirst(current, knownIds, getPositionId));
    },
  });

  return {
    loading,
    positions: filteredPositions,
    majors: majorList,
    filters,
    setSearch,
    setMajorFilter,
    isModalOpen,
    editingPosition,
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
