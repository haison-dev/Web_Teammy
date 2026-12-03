import { useMemo, useState } from "react";
import { keepPreviousData, useQuery, useQueryClient } from "@tanstack/react-query";
import { skillApi } from "@/features/catalog/api/skillApi";
import { catalogKeys, catalogQueries } from "@/features/catalog/api/catalogQueries";
import { useMajors } from "@/features/catalog/hooks/useMajors";
import { useQueryError } from "@/shared/hooks/useQueryError";
import { moveNewItemsFirst } from "@/shared/utils/collection";
import { notify, confirm } from "@/shared/feedback/feedbackStore";
import { useFormState, isValidationError } from "@/shared/hooks/useFormState";
import { useExcelImport } from "@/shared/hooks/useExcelImport";
import { useFileDownload } from "@/shared/hooks/useFileDownload";
import { putDefaultMajorFirst } from "@/features/catalog/utils/majorUtils";

const getSkillId = (skill) => String(skill?.token);

/**
 * Trang quản lý từ điển kỹ năng (admin): lọc theo vai trò và chuyên ngành, tìm theo token,
 * thêm/sửa trong modal (token chỉ nhập khi thêm, không được trùng), xóa, import Excel, tải tệp mẫu.
 * Hàng hiển thị: { key, token, role, major, aliases: string[], raw }.
 * Form: { token, role, major (tên chuyên ngành), aliases: string[] }.
 */
export const useManageSkills = () => {
  const queryClient = useQueryClient();
  const [saving, setSaving] = useState(false);
  const [filters, setFilters] = useState({ search: "", major: "", role: "" });
  // Token đã có trước lần import gần nhất: dòng mới import được đưa lên đầu để dễ kiểm tra.
  const [knownBeforeImport, setKnownBeforeImport] = useState(null);

  const { majors } = useMajors({ onError: () => notify.error("Không thể tải chuyên ngành") });
  const majorList = useMemo(() => putDefaultMajorFirst(majors), [majors]);

  // Lọc theo vai trò/chuyên ngành ở máy chủ; đổi bộ lọc vẫn giữ danh sách cũ trong lúc tải.
  const queryParams = useMemo(() => ({ major: filters.major || undefined, role: filters.role || undefined }), [filters.major, filters.role]);
  const skillsQuery = useQuery({ ...catalogQueries.skills(queryParams), placeholderData: keepPreviousData });
  useQueryError(skillsQuery.error, () => notify.error("Tải kĩ năng thất bại"));
  const loading = skillsQuery.isFetching;
  const skillList = useMemo(() => {
    const list = skillsQuery.data ?? [];
    return knownBeforeImport ? moveNewItemsFirst(list, knownBeforeImport, getSkillId) : list;
  }, [skillsQuery.data, knownBeforeImport]);
  const setSkillList = (updater) => queryClient.setQueryData(catalogKeys.skills(queryParams), (prev = []) => updater(prev));
  const refreshSkills = () => queryClient.invalidateQueries({ queryKey: catalogKeys.allSkills() });
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingSkill, setEditingSkill] = useState(null);

  const rows = useMemo(
    () =>
      skillList.map((s, idx) => ({
        key: s.token ?? idx,
        token: s.token ?? "",
        role: s.role ?? "",
        major: s.major ?? "",
        aliases: Array.isArray(s.aliases) ? s.aliases : [],
        raw: s,
      })),
    [skillList],
  );

  const required = { required: true, message: "Bắt buộc" };
  const form = useFormState({
    initialValues: { token: "", role: "", major: undefined, aliases: [] },
    rules: {
      // Token chỉ kiểm tra khi thêm mới; khi sửa token không đổi.
      token: editingSkill
        ? []
        : [
            required,
            {
              validator: (value) => {
                if (!value) return undefined;
                const next = String(value).trim().toLowerCase();
                return rows.some((s) => String(s.token).trim().toLowerCase() === next)
                  ? "Bí kíp đã tồn tại"
                  : undefined;
              },
            },
          ],
      role: [required],
      major: [required],
    },
  });

  const roleOptions = useMemo(() => {
    const roles = new Set(rows.map((s) => s.role).filter(Boolean));
    return [...roles].sort((a, b) => String(a).localeCompare(String(b)));
  }, [rows]);

  const filteredSkills = useMemo(() => {
    const searchText = filters.search.trim().toLowerCase();
    return rows.filter(
      (s) =>
        (!filters.major || s.major === filters.major) &&
        (!filters.role || s.role === filters.role) &&
        (!searchText || s.token.toLowerCase().includes(searchText)),
    );
  }, [rows, filters.major, filters.role, filters.search]);

  const setSearch = (search) => setFilters((prev) => ({ ...prev, search }));
  const setRoleFilter = (role) => setFilters((prev) => ({ ...prev, role }));
  const setMajorFilter = (major) => setFilters((prev) => ({ ...prev, major }));

  const openAddModal = () => {
    setEditingSkill(null);
    form.resetFields({ token: "", role: "", major: filters.major || undefined, aliases: [] });
    setIsModalOpen(true);
  };

  const openEditModal = (skill) => {
    setEditingSkill(skill);
    form.resetFields({ token: skill.token, role: skill.role, major: skill.major, aliases: skill.aliases });
    setIsModalOpen(true);
  };

  const save = async () => {
    try {
      const values = await form.validateFields();
      setSaving(true);
      const body = { role: values.role, major: values.major, aliases: values.aliases || [] };
      if (editingSkill) {
        const payload = (await skillApi.update(editingSkill.token, body)).data;
        const updated = (Array.isArray(payload) ? payload[0] : payload) || { ...editingSkill, ...body };
        notify.success("Backlog đã cập nhật");
        setSkillList((prev) => prev.map((s) => (s.token === editingSkill.token ? updated : s)));
      } else {
        const createBody = { token: values.token, ...body };
        const payload = (await skillApi.create(createBody)).data;
        const created = (Array.isArray(payload) ? payload[0] : payload) || createBody;
        notify.success("Tạo lúc");
        setSkillList((prev) => [created, ...prev]);
      }
      setIsModalOpen(false);
    } catch (error) {
      if (!isValidationError(error)) notify.error("Lưu kĩ năng thất bại");
    } finally {
      setSaving(false);
    }
  };

  const remove = async (skill) => {
    const ok = await confirm({
      title: "Xác nhận xóa"?.replace("{name}", skill.token) || `Delete ${skill.token}?`,
      content: "Hành động này không thể hoàn tác. Bạn có muốn tiếp tục?",
      okText: "Xóa",
      cancelText: "Hủy",
      danger: true,
    });
    if (!ok) return;
    try {
      await skillApi.remove(skill.token);
      notify.success("Đã xóa thành công");
      await refreshSkills();
    } catch {
      notify.error("Xóa thất bại");
    }
  };

  const template = useFileDownload(skillApi.downloadTemplate, "TeammySkillsTemplate.xlsx");
  const excelImport = useExcelImport({
    importFile: skillApi.importFile,
    failedMessage: "Nhập thất bại",
    onImported: async () => {
      setKnownBeforeImport(new Set(skillList.map(getSkillId)));
      await refreshSkills();
    },
  });

  return {
    loading,
    skills: filteredSkills,
    majors: majorList,
    roleOptions,
    filters,
    setSearch,
    setRoleFilter,
    setMajorFilter,
    isModalOpen,
    editingSkill,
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
