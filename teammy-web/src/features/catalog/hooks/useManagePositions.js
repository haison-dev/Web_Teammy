import { useMemo, useState } from "react";
import { keepPreviousData, useQuery, useQueryClient } from "@tanstack/react-query";
import { positionApi } from "@/features/catalog/api/positionApi";
import { catalogKeys, catalogQueries } from "@/features/catalog/api/catalogQueries";
import { useMajors } from "@/features/catalog/hooks/useMajors";
import { useQueryError } from "@/shared/hooks/useQueryError";
import { moveNewItemsFirst } from "@/shared/utils/collection";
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
  const queryClient = useQueryClient();
  const [saving, setSaving] = useState(false);
  const [search, setSearch] = useState("");
  // null = chưa chọn: dùng chuyên ngành mặc định.
  const [chosenMajorId, setChosenMajorId] = useState(null);
  const [knownBeforeImport, setKnownBeforeImport] = useState(null);

  const majorsState = useMajors({ onError: () => notify.error("Không thể tải chuyên ngành") });
  const majorList = useMemo(() => putDefaultMajorFirst(majorsState.majors), [majorsState.majors]);
  const defaultMajor = findDefaultMajor(majorsState.majors);
  const majorId = chosenMajorId ?? defaultMajor?.majorId ?? defaultMajor?.id ?? "";
  const filters = { search, majorId };

  // Chờ có chuyên ngành mặc định rồi mới tải để không tải hai lần.
  const queryParams = useMemo(() => (majorId ? { majorId } : {}), [majorId]);
  const positionsQuery = useQuery({
    ...catalogQueries.positions(queryParams),
    enabled: !majorsState.isLoading,
    placeholderData: keepPreviousData,
  });
  useQueryError(positionsQuery.error, () => notify.error("Không tải được danh sách vị trí"));
  const loading = positionsQuery.isFetching;
  const positionList = useMemo(() => {
    const list = positionsQuery.data ?? [];
    return knownBeforeImport ? moveNewItemsFirst(list, knownBeforeImport, getPositionId) : list;
  }, [positionsQuery.data, knownBeforeImport]);
  const setPositionList = (updater) => queryClient.setQueryData(catalogKeys.positions(queryParams), (prev = []) => updater(prev));
  const refreshPositions = () => queryClient.invalidateQueries({ queryKey: catalogKeys.allPositions() });
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingPosition, setEditingPosition] = useState(null);
  const required = [{ required: true, message: "Bắt buộc" }];
  const form = useFormState({ initialValues: { name: "", majorId: undefined }, rules: { majorId: required, name: required } });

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

  /** Đổi chuyên ngành lọc; danh sách tự tải theo chuyên ngành đó. */
  const setMajorFilter = (nextMajorId) => setChosenMajorId(nextMajorId ?? "");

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
        notify.success("Backlog đã cập nhật");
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
        notify.success("Tạo lúc");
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
      else notify.error("Lưu thất bại");
    } finally {
      setSaving(false);
    }
  };

  const remove = async (position) => {
    const ok = await confirm({
      title: "Xác nhận xóa"?.replace("{name}", position.positionName) || `Delete ${position.positionName}?`,
      content: "Hành động này không thể hoàn tác. Bạn có muốn tiếp tục?",
      okText: "Xóa",
      cancelText: "Hủy",
      danger: true,
    });
    if (!ok) return;
    try {
      await positionApi.remove(position.positionId);
      notify.success("Đã xóa thành công");
      await refreshPositions();
    } catch {
      notify.error("Xóa thất bại");
    }
  };

  const template = useFileDownload(positionApi.downloadTemplate, "TeammyPositionsTemplate.xlsx");
  const excelImport = useExcelImport({
    importFile: positionApi.importFile,
    failedMessage: "Nhập thất bại",
    onImported: async () => {
      setKnownBeforeImport(new Set(positionList.map(getPositionId)));
      await refreshPositions();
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
