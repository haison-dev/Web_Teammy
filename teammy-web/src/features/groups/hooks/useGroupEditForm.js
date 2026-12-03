import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { notify } from "@/shared/feedback/feedbackStore";
import { normalizeSkills } from "@/features/groups/utils/groupUtils";
import { catalogQueries } from "@/features/catalog/api/catalogQueries";
import { groupApi } from "@/features/groups/api/groupApi";
import { getErrorMessage } from "@/shared/api/apiError";


export const useGroupEditForm = ({ group, groupMembers, userInfo, setGroup }) => {
  const [editOpen, setEditOpen] = useState(false);
  const [editSubmitting, setEditSubmitting] = useState(false);
  const [editForm, setEditForm] = useState({
    name: "",
    description: "",
    maxMembers: 5,
    skills: [],
  });
  const [editErrors, setEditErrors] = useState({});
  const canChangeMaxMembers = group?.status === "recruiting";

  const validateEditForm = () => {
    const errors = {};
    if (!editForm.name.trim()) {
      errors.name = "Tên nhóm";
    }
    // Remove maxMembers validation - let API handle validation
    setEditErrors(errors);
    return Object.keys(errors).length === 0;
  };

  // Điền form lúc mở (không điền lại khi dữ liệu nhóm tải lại nền, tránh mất nội dung đang gõ).
  useEffect(() => {
    if (!editOpen || !group) return;
    setEditForm({
      name: group.title || "",
      description: group.description || "",
      maxMembers: group.maxMembers || (groupMembers?.length ?? 0) || 5,
      skills: normalizeSkills(group.skills),
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editOpen, Boolean(group)]);

  // Kỹ năng theo chuyên ngành, tải khi mở form (lưu đệm danh mục).
  const majorName = userInfo?.majorName || group?.field;
  const skillsQuery = useQuery({
    ...catalogQueries.skills(majorName ? { pageSize: 100, major: majorName } : { pageSize: 100 }),
    enabled: editOpen && Boolean(group),
  });
  const availableSkills = skillsQuery.data ?? [];
  const skillsLoading = skillsQuery.isLoading && editOpen;

  const handleEditChange = (field, value) => {
    setEditForm((prev) => ({ ...prev, [field]: value }));
  };

  const handleSubmitEdit = async (e) => {
    e?.preventDefault();
    if (!group || !validateEditForm()) return;

    try {
      setEditSubmitting(true);

      const payload = {
        name: editForm.name.trim(),
        description: editForm.description.trim(),
        ...(canChangeMaxMembers ? { maxMembers: Number(editForm.maxMembers) } : {}),
      };



      if (editForm.skills && editForm.skills.length > 0) {
        payload.skills = editForm.skills;
      }

      await groupApi.update(group.id, payload);

      notify.success("Cập nhật thành công");

      setGroup((prev) =>
        prev
          ? {
              ...prev,
              title: payload.name,
              description: payload.description,
              maxMembers: payload.maxMembers ?? prev.maxMembers,
              skills: payload.skills ?? prev.skills,
            }
          : prev
      );

      setEditOpen(false);
    } catch (error) {
      // Extract error message from API response
      // Handle both object response (getErrorMessage(error)) and string response
      const errorMessage = 
        getErrorMessage(error) || 
        "Lỗi";
      notify.info(errorMessage);
    } finally {
      setEditSubmitting(false);
    }
  };

  return {
    editOpen,
    setEditOpen,
    editForm,
    editErrors,
    editSubmitting,
    canChangeMaxMembers,
    availableSkills,
    skillsLoading,
    handleEditChange,
    handleSubmitEdit,
  };
};



