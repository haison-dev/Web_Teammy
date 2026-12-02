import { useEffect, useState } from "react";
import dayjs from "dayjs";
import { useTranslation } from "@/shared/hooks/useTranslation";
import { groupApi } from "@/features/groups/api/groupApi";
import { skillApi } from "@/features/catalog/api/skillApi";
import { userApi } from "@/features/users/api/userApi";
import { recruitmentPostApi } from "@/features/posts/api/recruitmentPostApi";
import { notify } from "@/shared/feedback/feedbackStore";
import { notifyError } from "@/shared/utils/notifyError";
import { useFormState } from "@/shared/hooks/useFormState";

export const MIN_REQUIRED_SKILLS = 3;

const splitList = (value) =>
  Array.isArray(value)
    ? value
    : typeof value === "string"
      ? value.split(",").map((s) => s.trim()).filter(Boolean)
      : [];

const EMPTY = { groupId: "", title: "", description: "", position_needed: [], expiresAt: "", required_skills: [] };

/**
 * Form tạo hoặc sửa bài tuyển thành viên của nhóm. Có `post` thì là sửa.
 * Trường: title, description, position_needed (mảng tên vị trí), expiresAt ("YYYY-MM-DD", phải sau hôm nay),
 * required_skills (mảng token, tối thiểu 3). Kỹ năng và vị trí gợi ý lấy theo chuyên ngành của nhóm.
 */
export const useRecruitmentPostForm = ({ open, post, defaultGroupId, majorName: majorNameProp, onClose, onSaved }) => {
  const { t } = useTranslation();
  const isEdit = Boolean(post);
  const [groupName, setGroupName] = useState("");
  const [majorName, setMajorName] = useState(majorNameProp || "");
  const [majorId, setMajorId] = useState("");
  const [availableSkills, setAvailableSkills] = useState([]);
  const [availablePositions, setAvailablePositions] = useState([]);
  const [skillFilter, setSkillFilter] = useState("all");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const form = useFormState({
    initialValues: { ...EMPTY, groupId: defaultGroupId || "" },
    rules: {
      title: [{ required: true, message: t("pleaseEnterTitle") || "Please enter title" }],
      description: [{ required: true, message: t("pleaseEnterDescription") || "Please enter description" }],
      position_needed: [{ required: true, message: t("pleaseEnterPosition") || "Please select the position needed" }],
      expiresAt: [
        { required: true, message: t("pleaseSelectDeadline") || "Please select deadline" },
        {
          validator: (value) =>
            value && !dayjs(value).isAfter(dayjs().endOf("day")) ? t("deadlineMustBeFuture") || "Expires date must be after now!" : undefined,
        },
      ],
      required_skills: [
        {
          validator: (value) =>
            !value || value.length < MIN_REQUIRED_SKILLS ? t("pleaseSelectAtLeast3Skills") || "Please select at least 3 skills" : undefined,
        },
      ],
    },
  });

  // Tạo mới: lấy tên nhóm và chuyên ngành của nhóm.
  useEffect(() => {
    if (!open || isEdit || !defaultGroupId) return undefined;
    let mounted = true;
    form.setFieldsValue({ groupId: defaultGroupId });
    groupApi
      .getById(defaultGroupId)
      .then((res) => {
        if (!mounted) return;
        setGroupName(res?.data?.title || res?.data?.name || "");
        setMajorName(res?.data?.major?.majorName || res?.data?.majorName || "");
        setMajorId(res?.data?.major?.majorId || res?.data?.majorId || "");
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, isEdit, defaultGroupId]);

  // Sửa: điền dữ liệu bài đăng.
  useEffect(() => {
    if (!open || !post) return;
    const deadline = dayjs(post.expires_at || post.applicationDeadline || post.expiresAt || post.deadline || post.expiredAt);
    form.resetFields({
      ...EMPTY,
      title: post.title || "",
      description: post.description || "",
      position_needed: splitList(post.position_needed || post.positionNeeded || ""),
      expiresAt: deadline.isValid() ? deadline.format("YYYY-MM-DD") : "",
      required_skills: splitList(post.required_skills || post.requiredSkills || post.skills || post.skillsRequired || ""),
    });
    setMajorName(majorNameProp || "");
    setMajorId(post.major?.majorId || post.majorId || post.group?.major?.majorId || "");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, post]);

  useEffect(() => {
    if (!open || !majorName) {
      setAvailableSkills([]);
      return;
    }
    skillApi
      .list({ major: majorName })
      .then((res) => res?.data && setAvailableSkills(res.data))
      .catch(() => setAvailableSkills([]));
  }, [majorName, open]);

  useEffect(() => {
    if (!open || !majorId) {
      setAvailablePositions([]);
      return;
    }
    userApi
      .listPositions(majorId)
      .then((res) => res?.data && setAvailablePositions(res.data))
      .catch(() => setAvailablePositions([]));
  }, [majorId, open]);

  const selectedSkills = form.values.required_skills || [];
  const addSkill = (token) => {
    if (!selectedSkills.includes(token)) form.setFieldValue("required_skills", [...selectedSkills, token]);
  };
  const removeSkill = (token) => form.setFieldValue("required_skills", selectedSkills.filter((s) => s !== token));

  // Khi tạo mới, kỹ năng đã chọn không hiện lại trong danh sách gợi ý.
  const suggestedSkills = availableSkills.filter((skill) => {
    if (!isEdit && selectedSkills.some((s) => s.toLowerCase() === skill.token.toLowerCase())) return false;
    return skillFilter === "all" || skill.role === skillFilter;
  });

  const submit = async () => {
    setIsSubmitting(true);
    try {
      const values = await form.validateFields();
      const body = {
        title: values.title,
        description: values.description,
        position_needed: Array.isArray(values.position_needed) ? values.position_needed.join(", ") : values.position_needed,
        required_skills: values.required_skills,
      };
      const expires = dayjs(values.expiresAt).toISOString();
      if (isEdit) {
        await recruitmentPostApi.update(post.id, { ...body, expires_at: expires });
        notify.success(t("updateRecruitPostSuccess") || "Recruitment post updated");
      } else {
        await recruitmentPostApi.create({ ...body, groupId: values.groupId, expiresAt: expires });
        notify.success(t("createRecruitPostSuccess") || "Recruitment post created");
      }
      form.resetFields({ ...EMPTY, groupId: defaultGroupId || "" });
      onClose?.();
      onSaved?.();
    } catch (error) {
      notifyError(error);
    } finally {
      setIsSubmitting(false);
    }
  };

  return {
    mode: isEdit ? "edit" : "create",
    form,
    groupName,
    majorName,
    availablePositions,
    suggestedSkills,
    selectedSkills,
    addSkill,
    removeSkill,
    skillFilter,
    setSkillFilter,
    isSubmitting,
    submit,
  };
};
