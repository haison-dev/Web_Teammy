import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "@/shared/hooks/useTranslation";
import { majorApi } from "@/features/catalog/api/majorApi";
import { skillApi } from "@/features/catalog/api/skillApi";
import { moveNewItemsFirst, toList } from "@/shared/utils/collection";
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
  const { t } = useTranslation();
  const [skillList, setSkillList] = useState([]);
  const [majorList, setMajorList] = useState([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [filters, setFilters] = useState({ search: "", major: "", role: "" });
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

  const required = { required: true, message: t("required") || "Required" };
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
                  ? t("tokenExists") || "Token already exists"
                  : undefined;
              },
            },
          ],
      role: [required],
      major: [required],
    },
  });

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

  const fetchSkills = async (params) => {
    setLoading(true);
    try {
      setSkillList(toList((await skillApi.list(params)).data));
    } catch {
      notify.error(t("failedLoadSkills") || "Failed to load skills");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    (async () => {
      await fetchMajors();
      await fetchSkills();
    })();
    // Chỉ tải lần đầu.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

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

  const currentQuery = () => ({ major: filters.major || undefined, role: filters.role || undefined });

  const setSearch = (search) => setFilters((prev) => ({ ...prev, search }));
  const setRoleFilter = (role) => {
    setFilters((prev) => ({ ...prev, role }));
    fetchSkills({ major: filters.major || undefined, role: role || undefined });
  };
  const setMajorFilter = (major) => {
    setFilters((prev) => ({ ...prev, major }));
    fetchSkills({ major: major || undefined, role: filters.role || undefined });
  };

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
        notify.success(t("updated") || "Updated successfully");
        setSkillList((prev) => prev.map((s) => (s.token === editingSkill.token ? updated : s)));
      } else {
        const createBody = { token: values.token, ...body };
        const payload = (await skillApi.create(createBody)).data;
        const created = (Array.isArray(payload) ? payload[0] : payload) || createBody;
        notify.success(t("created") || "Created successfully");
        setSkillList((prev) => [created, ...prev]);
      }
      setIsModalOpen(false);
    } catch (error) {
      if (!isValidationError(error)) notify.error(t("saveFailedSkill") || "Failed to save skill");
    } finally {
      setSaving(false);
    }
  };

  const remove = async (skill) => {
    const ok = await confirm({
      title: t("confirmDelete")?.replace("{name}", skill.token) || `Delete ${skill.token}?`,
      content: t("confirmDeleteContent") || "This action cannot be undone. Do you want to continue?",
      okText: t("delete") || "Delete",
      cancelText: t("cancel") || "Cancel",
      danger: true,
    });
    if (!ok) return;
    try {
      await skillApi.remove(skill.token);
      notify.success(t("deleted") || "Deleted successfully");
      await fetchSkills(currentQuery());
    } catch {
      notify.error(t("deleteFailed") || "Failed to delete skill");
    }
  };

  const template = useFileDownload(skillApi.downloadTemplate, "TeammySkillsTemplate.xlsx");
  const excelImport = useExcelImport({
    importFile: skillApi.importFile,
    failedMessage: t("importFailed") || "Failed to import skills",
    onImported: async () => {
      const knownIds = new Set(skillList.map(getSkillId));
      await fetchSkills(currentQuery());
      // Đưa các dòng mới import lên đầu để dễ kiểm tra.
      setSkillList((current) => moveNewItemsFirst(current, knownIds, getSkillId));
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
