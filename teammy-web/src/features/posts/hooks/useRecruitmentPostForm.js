import { useEffect, useMemo, useState } from "react";
import dayjs from "dayjs";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { groupKeys, groupQueries } from "@/features/groups/api/groupQueries";
import { catalogQueries } from "@/features/catalog/api/catalogQueries";
import { userQueries } from "@/features/users/api/userQueries";
import { recruitmentPostApi } from "@/features/posts/api/recruitmentPostApi";
import { postKeys } from "@/features/posts/api/postQueries";
import { matchingKeys, matchingQueries } from "@/features/matching/api/matchingQueries";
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

// Mức mặc định khi thêm một kỹ năng vào yêu cầu: làm được khi có hướng dẫn, trọng số vừa, không bắt buộc.
const DEFAULT_SPEC = { minLevel: 2, weight: 2, required: false };

const EMPTY = { groupId: "", title: "", description: "", position_needed: [], expiresAt: "", required_skills: [] };

/**
 * Form tạo hoặc sửa bài tuyển thành viên của nhóm. Có `post` thì là sửa.
 * Trường: title, description, position_needed (mảng tên vị trí), expiresAt ("YYYY-MM-DD", phải sau hôm nay),
 * required_skills (mảng token, tối thiểu 3). Kỹ năng và vị trí gợi ý lấy theo chuyên ngành của nhóm.
 */
export const useRecruitmentPostForm = ({ open, post, defaultGroupId, majorName: majorNameProp, onClose, onSaved }) => {
  const isEdit = Boolean(post);
  const [groupName, setGroupName] = useState("");
  const [majorName, setMajorName] = useState(majorNameProp || "");
  const [majorId, setMajorId] = useState("");
  const queryClient = useQueryClient();
  const [skillFilter, setSkillFilter] = useState("all");
  const [isSubmitting, setIsSubmitting] = useState(false);
  // Cấp tối thiểu, trọng số và mức bắt buộc theo mã kỹ năng.
  const [skillSpecs, setSkillSpecs] = useState({});

  const form = useFormState({
    initialValues: { ...EMPTY, groupId: defaultGroupId || "" },
    rules: {
      title: [{ required: true, message: "Vui lòng nhập tiêu đề" }],
      description: [{ required: true, message: "Vui lòng nhập mô tả" }],
      position_needed: [{ required: true, message: "Vui lòng nhập vị trí cần tuyển" }],
      expiresAt: [
        { required: true, message: "Vui lòng chọn hạn chót" },
        {
          validator: (value) =>
            value && !dayjs(value).isAfter(dayjs().endOf("day")) ? "Ngày hết hạn phải lớn hơn ngày hiện tại!" : undefined,
        },
      ],
      required_skills: [
        {
          validator: (value) =>
            !value || value.length < MIN_REQUIRED_SKILLS ? "Vui lòng chọn ít nhất 3 kỹ năng" : undefined,
        },
      ],
    },
  });

  // Tạo mới: lấy tên nhóm và chuyên ngành của nhóm (bộ đệm chi tiết nhóm).
  const creating = open && !isEdit && Boolean(defaultGroupId);
  const groupData = useQuery({ ...groupQueries.detail(defaultGroupId), enabled: creating }).data;
  useEffect(() => {
    if (creating) form.setFieldsValue({ groupId: defaultGroupId });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [creating, defaultGroupId]);
  useEffect(() => {
    if (!creating || !groupData) return;
    setGroupName(groupData.title || groupData.name || "");
    setMajorName(groupData.major?.majorName || groupData.majorName || "");
    setMajorId(groupData.major?.majorId || groupData.majorId || "");
  }, [creating, groupData]);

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

  // Sửa bài: điền cấu hình yêu cầu đã lưu của bài.
  const requirements = useQuery({ ...matchingQueries.postRequirements(post?.id), enabled: open && isEdit });
  useEffect(() => {
    if (!open) return;
    if (!isEdit) {
      setSkillSpecs({});
      return;
    }
    if (!requirements.data) return;
    setSkillSpecs(Object.fromEntries(requirements.data.map((r) => [r.token, { minLevel: r.minLevel, weight: r.weight, required: r.required }])));
  }, [open, isEdit, requirements.data]);

  // Kỹ năng và vị trí theo chuyên ngành của nhóm (lưu đệm danh mục).
  const skillsQuery = useQuery({ ...catalogQueries.skills({ major: majorName }), enabled: open && Boolean(majorName) });
  const availableSkills = useMemo(() => (open && majorName ? (skillsQuery.data ?? []) : []), [open, majorName, skillsQuery.data]);
  const positionsQuery = useQuery({ ...userQueries.positions(majorId), enabled: open && Boolean(majorId) });
  const availablePositions = useMemo(() => (open && majorId ? (positionsQuery.data ?? []) : []), [open, majorId, positionsQuery.data]);

  const selectedSkills = form.values.required_skills || [];
  const addSkill = (token) => {
    if (!selectedSkills.includes(token)) form.setFieldValue("required_skills", [...selectedSkills, token]);
  };
  const removeSkill = (token) => {
    form.setFieldValue("required_skills", selectedSkills.filter((s) => s !== token));
    setSkillSpecs((prev) => {
      const next = { ...prev };
      delete next[token];
      return next;
    });
  };
  const specOf = (token) => skillSpecs[token] ?? DEFAULT_SPEC;
  const setSkillSpec = (token, patch) => setSkillSpecs((prev) => ({ ...prev, [token]: { ...(prev[token] ?? DEFAULT_SPEC), ...patch } }));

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
        // Gửi cả khi để mặc định để backend lưu đúng mức người đăng đã thấy trên form.
        required_skill_specs: Object.fromEntries(values.required_skills.map((token) => [token, specOf(token)])),
      };
      const expires = dayjs(values.expiresAt).toISOString();
      if (isEdit) {
        await recruitmentPostApi.update(post.id, { ...body, expires_at: expires });
        notify.success("Đã cập nhật bài đăng tuyển thành viên");
      } else {
        await recruitmentPostApi.create({ ...body, groupId: values.groupId, expiresAt: expires });
        notify.success("Đã tạo bài đăng tuyển thành viên");
      }
      form.resetFields({ ...EMPTY, groupId: defaultGroupId || "" });
      // Diễn đàn và trạng thái tuyển của nhóm đổi.
      queryClient.invalidateQueries({ queryKey: postKeys.all() });
      queryClient.invalidateQueries({ queryKey: matchingKeys.posts() });
      if (post?.id) queryClient.invalidateQueries({ queryKey: matchingKeys.postRequirements(post.id) });
      if (values.groupId || post?.groupId) queryClient.invalidateQueries({ queryKey: groupKeys.detail(values.groupId || post.groupId) });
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
    specOf,
    setSkillSpec,
    skillFilter,
    setSkillFilter,
    isSubmitting,
    submit,
  };
};
